#!/usr/bin/env bash
# 把本目录作为 Decky 插件安装到 ~/homebrew/plugins/ 并重启 Decky。
set -euo pipefail

PLUGIN_NAME="F1Pro EC Control"
# 改名前的旧插件目录名。改名后 Decky 会把新旧两份当成**两个不同的插件**：
# QAM 里会同时出现两个条目，而且都会去抢同一套 sysfs 节点（同一个 EC），
# 两个控制线程互相覆盖 PWM。所以安装时必须清掉旧的。
LEGACY_PLUGIN_NAMES=("F1 Pro Battery Control")
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_ROOT="${DECKY_PLUGINS_DIR:-$HOME/homebrew/plugins}"
DEST_DIR="$DEST_ROOT/$PLUGIN_NAME"

# 插件目录应该归**当前登录用户**所有，不是 root。
#
# 原因：下面用 `sudo mkdir` + `sudo cp` 写入，不加处理的话文件属主会变成
# root:root。虽然插件自身以 root 运行（plugin.json 的 flags），但 Decky
# 还要以普通用户身份去**列目录、读资源、做删除/更新**，root 属主会让这些
# 操作受限。
#
# 取属主的三级回退（顺序很重要，越靠前越准）：
#   ① SUDO_USER —— `sudo ./install.sh` 时由 sudo 设置为调用者，最可靠；
#   ② stat $SRC_DIR 的属主 —— 源码目录的属主就是"这个项目属于谁"。
#      直接用 $USER 是不行的：脚本若以 root 身份运行（su / systemd），
#      $USER 也会是 root，chown 就成了空操作，而且**静默失效**；
#   ③ 最后才退回 ${USER:-root}。
if [ -n "${SUDO_USER:-}" ]; then
  TARGET_OWNER="$SUDO_USER"
elif OWNER_FROM_SRC="$(stat -c '%U' "$SRC_DIR" 2>/dev/null)" && [ -n "$OWNER_FROM_SRC" ]; then
  TARGET_OWNER="$OWNER_FROM_SRC"
else
  TARGET_OWNER="${USER:-root}"
fi
TARGET_GROUP="$(id -gn "$TARGET_OWNER" 2>/dev/null || echo "$TARGET_OWNER")"

if [ ! -f "$SRC_DIR/dist/index.js" ]; then
  echo "错误：找不到 dist/index.js。"
  echo "请先在本目录运行 npm install && npm run build，然后再执行本脚本。"
  exit 1
fi

echo "源目录   : $SRC_DIR"
echo "目标目录 : $DEST_DIR"
echo "归属用户 : $TARGET_OWNER:$TARGET_GROUP"
echo

# Prepare and validate outside the Decky scan directory, on the same filesystem.
sudo mkdir -p -- "$DEST_ROOT"
DEST_ROOT="$(cd "$DEST_ROOT" && pwd -P)"
DEST_DIR="$DEST_ROOT/$PLUGIN_NAME"
exec {install_lock}<"$DEST_ROOT"
if ! flock -n "$install_lock"; then
  echo "错误：不能取得安装锁，未修改现有插件。" >&2
  exit 1
fi

work="$(sudo mktemp -d -- "$DEST_ROOT/../.f1pro-ec-control.XXXXXXXX")"
new="$work/new"
previous="$work/previous"
switching=0
restart_attempted=0
committed=0
had_previous=0

rollback() {
  local rc=$? failed=0 name saved
  trap - EXIT
  trap '' INT TERM HUP
  if (( committed )); then return "$rc"; fi
  # If new vanished during the switch, the rename succeeded (even across a signal).
  if (( switching )) && ! sudo test -e "$new"; then
    sudo mv -T -- "$DEST_DIR" "$new" || failed=1
  fi
  for name in "$PLUGIN_NAME" "${LEGACY_PLUGIN_NAMES[@]}"; do
    saved="$previous/$name"
    if sudo test -e "$saved" || sudo test -L "$saved"; then
      if sudo test -e "$DEST_ROOT/$name" || sudo test -L "$DEST_ROOT/$name"; then
        failed=1
      else
        sudo mv -T -- "$saved" "$DEST_ROOT/$name" || failed=1
      fi
    fi
  done
  if (( restart_attempted && ! failed )); then
    if ! sudo systemctl restart plugin_loader || ! sudo systemctl is-active --quiet plugin_loader; then
      echo "已恢复原目录，但 Decky 未能重新启动。" >&2
      failed=1
    fi
  fi
  if (( failed )); then
    echo "错误：回滚未完全完成；保留现场：$work" >&2
  else
    sudo rm -rf -- "$work" || echo "未能清理临时目录：$work" >&2
  fi
  return "$rc"
}
trap rollback EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

if [ "$(sudo stat -c '%d' -- "$work")" != "$(sudo stat -c '%d' -- "$DEST_ROOT")" ]; then
  echo "错误：暂存目录和插件目录不在同一文件系统，未修改现有插件。" >&2
  exit 1
fi

sudo mkdir -- "$new" "$previous"
for name in main.py plugin.json package.json README.md LICENSE; do
  sudo cp -- "$SRC_DIR/$name" "$new/$name"
done
sudo cp -r -- "$SRC_DIR/dist" "$new/dist"

sudo python3 -I - "$new" "$PLUGIN_NAME" <<'PYTHON'
import ast
import json
from pathlib import Path
import sys

root, expected_name = Path(sys.argv[1]), sys.argv[2]
try:
    for name in ("main.py", "plugin.json", "package.json", "README.md", "LICENSE", "dist/index.js"):
        path = root / name
        if not path.is_file() or path.stat().st_size == 0:
            raise ValueError(f"missing or empty file: {name}")
    if any(path.is_symlink() for path in root.rglob("*")):
        raise ValueError("unexpected symlink in staged plugin")
    plugin = json.loads((root / "plugin.json").read_text(encoding="utf-8"))
    package = json.loads((root / "package.json").read_text(encoding="utf-8"))
    if plugin.get("name") != expected_name or "root" not in plugin.get("flags", []):
        raise ValueError("invalid Decky name or root flag")
    if package.get("main") != "dist/index.js":
        raise ValueError("unexpected frontend entry point")
    ast.parse((root / "main.py").read_bytes(), filename="main.py")
except (OSError, ValueError, AttributeError, TypeError, SyntaxError) as exc:
    sys.exit(f"安装文件校验失败：{exc}")
PYTHON
sudo chown -R -- "$TARGET_OWNER:$TARGET_GROUP" "$new"

# Only validated files reach the live tree. Backups are never visible to Decky.
for name in "$PLUGIN_NAME" "${LEGACY_PLUGIN_NAMES[@]}"; do
  path="$DEST_ROOT/$name"
  if sudo test -e "$path" || sudo test -L "$path"; then
    sudo mv -T -- "$path" "$previous/$name"
    had_previous=1
  fi
done
switching=1
sudo mv -T -- "$new" "$DEST_DIR"
restart_attempted=1
sudo systemctl restart plugin_loader
sudo systemctl is-active --quiet plugin_loader
committed=1

if (( had_previous )); then
  echo "旧版备份（位于 Decky 扫描目录之外）：$previous"
else
  sudo rm -rf -- "$work" || echo "未能清理临时目录：$work" >&2
fi
echo "完成。回到游戏模式，在 QAM 的 Decky 中找到「$PLUGIN_NAME」。"
