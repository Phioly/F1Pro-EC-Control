"""Exercise the real installer with isolated files and stubbed privilege/service calls."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
WRAPPER = r'''
# flock isn't shipped with Git Bash; the fixture runs a single installer.
flock() { return 0; }
sudo() {
    local cmd="$1"; shift
    case "$cmd" in
        cp)
            if [[ "$FAIL_AT" == copy && "$*" == *plugin.json* ]]; then return 73; fi
            command cp "$@" ;;
        mv)
            if [[ "$FAIL_AT" == switch && "$3" == */new ]]; then return 73; fi
            command mv "$@" ;;
        chown) return 0 ;;
        python3)
            local stage="$3"
            if command -v cygpath >/dev/null; then stage="$(cygpath -aw "$stage")"; fi
            command python "$1" "$2" "$stage" "$4" ;;

        mkdir|mktemp|rm|stat|test) command "$cmd" "$@" ;;
        systemctl)
            case "$1" in
                restart)
                    local log="$DECKY_PLUGINS_DIR/../restarts"
                    if [[ "$FAIL_AT" == restart && ! -f "$log" ]]; then
                        printf 'failed\n' >> "$log"; return 1
                    fi
                    printf 'ok\n' >> "$log" ;;
                is-active) return 0 ;;
                *) return 125 ;;
            esac ;;
        *) return 125 ;;
    esac
}
source "$1"
'''


class InstallerTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="f1pro-install-")
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.src = self.root / "src"
        self.plugins = self.root / "plugins"
        self.live = self.plugins / "F1Pro EC Control"
        self.legacy = self.plugins / "F1 Pro Battery Control"
        for directory in (self.src / "dist", self.live, self.legacy):
            directory.mkdir(parents=True)
        for directory in (self.live, self.legacy):
            (directory / "old-version").write_text(directory.name, encoding="utf-8")
        for name in ("install.sh", "main.py", "plugin.json", "package.json", "README.md", "LICENSE"):
            shutil.copyfile(ROOT / name, self.src / name)
        (self.src / "dist/index.js").write_text("// fixture\n", encoding="utf-8")

    def install(self, fail_at=""):
        return subprocess.run(
            ["bash", "-c", WRAPPER, "fixture", (self.src / "install.sh").as_posix()],
            cwd=self.root, env={**os.environ, "DECKY_PLUGINS_DIR": self.plugins.as_posix(), "FAIL_AT": fail_at},
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=25,
        )

    def assert_old_intact(self):
        for directory in (self.live, self.legacy):
            self.assertTrue((directory / "old-version").is_file(), directory)
        self.assertEqual(sorted(x.name for x in self.plugins.iterdir()), sorted((self.live.name, self.legacy.name)))

    def test_missing_manifest_keeps_both_old_dirs(self):
        (self.src / "plugin.json").unlink()
        result = self.install()
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assert_old_intact()
        self.assertFalse((self.root / "restarts").exists())

    def test_invalid_manifest_keeps_both_old_dirs(self):
        (self.src / "plugin.json").write_text("{}", encoding="utf-8")
        result = self.install()
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assert_old_intact()

    def test_failed_copy_keeps_both_old_dirs(self):
        result = self.install("copy")
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assert_old_intact()
        self.assertFalse((self.root / "restarts").exists())

    def test_failed_switch_restores_both_old_dirs(self):
        result = self.install("switch")
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assert_old_intact()

    def test_failed_restart_restores_both_old_dirs_and_restarts_old(self):
        result = self.install("restart")
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assert_old_intact()
        self.assertEqual((self.root / "restarts").read_text().splitlines(), ["failed", "ok"])

    def test_success_keeps_old_dirs_outside_decky_scan(self):
        result = self.install()
        self.assertEqual(result.returncode, 0, (result.stdout, result.stderr))
        self.assertEqual(list(self.plugins.iterdir()), [self.live])
        self.assertEqual((self.live / "dist/index.js").read_bytes(), (self.src / "dist/index.js").read_bytes())
        copies = list(self.root.glob('.f1pro-ec-control.*/previous/*/old-version'))
        self.assertCountEqual([x.read_text(encoding="utf-8") for x in copies], [self.live.name, self.legacy.name])
        self.assertEqual(json.loads((self.live / 'plugin.json').read_text(encoding='utf-8'))['name'], self.live.name)


if __name__ == "__main__":
    unittest.main()
