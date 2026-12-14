/**
 * 繁體中文文案表（中國台灣地區用語）。
 *
 * 与 `zh-CN.ts` / `en-US.ts` 的键必须**逐条一致**（由 `MessageKey` 类型约束）。
 *
 * **为什么单独一份、不复用简体表**：`lang="zh-TW"` 只影响字体选形
 * （`復` 的台標字形与大陆简体不同），**不会**把「恢复」变成「恢復」——
 * 文字本身就是另一套用词（設定 / 風扇 / 電池 / 充電 / 預設…）。
 * 早先版本让繁体共用简体表，繁体用户看到的仍是简体字，属于功能未完成。
 *
 * 用词以**中國台灣地區**为准（Steam 的 `tchinese` 主要面向该地区）；
 * 术语对照：设置→設定、风扇→風扇、电池→電池、充电→充電、恢复→恢復、
 * 默认→預設、诊断→診斷、刷新→重新整理。
 */
import type { MessageKey } from "./keys";

export const zhTW: Record<MessageKey, string> = {
  // ---- 通用 ----
  "common.unknown": "未知",
  "common.notAvailable": "無",
  "common.notExist": "不存在",
  "common.exists": "存在",
  "common.refresh": "重新整理",
  "common.reload": "重新讀取",
  "common.hint": "提示",
  "common.diagnostic": "診斷",

  // ---- 充电模式 ----
  "charge.mode.auto": "正常充電",
  "charge.mode.inhibitAwake": "開機旁路",
  "charge.mode.inhibit": "始終旁路",
  "charge.mode.forceDischarge": "強制放電",
  "charge.mode.desc.auto": "正常向電池充電，並遵循下方設定的充電上限。",
  "charge.mode.desc.inhibitAwake":
    "執行時停止充電、直接由電源供電；裝置睡眠並接電時恢復充電。",
  "charge.mode.desc.inhibit": "執行與睡眠狀態都停止充電，適合長期插電使用。",
  "charge.mode.desc.forceDischarge": "接電狀態下強制放電。",

  // ---- 电池状态 ----
  "battery.section": "電池狀態",
  "battery.status.charging": "充電中",
  "battery.status.discharging": "放電中",
  "battery.status.full": "已充滿",
  "battery.status.notCharging": "未充電",
  "battery.status.supplying": "供電中",
  "battery.summary": "{status} · 上限 {limit}",
  "battery.summary.noLimit": "{status} · 上限 不限制",
  "battery.summary.watts": "{status} · {watts} · 上限 {limit}",
  "battery.currentMode": "目前模式：",
  "battery.noLimit": "不限制",
  "battery.noLimitOption": "不限制（充滿到 {value}%）",
  "battery.chargeModeSection": "充電模式",
  "battery.limitSection": "充電上限",
  "battery.limitLabel": "停止充電電量",
  "battery.checked": "✓ {label}",

  // ---- 风扇 ----
  "fan.section": "風扇",
  "fan.mode.auto": "自動",
  "fan.mode.quiet": "靜音",
  "fan.mode.balanced": "均衡",
  "fan.mode.performance": "效能",
  "fan.mode.custom": "自訂",
  "fan.currentMode": "目前模式：",
  "fan.manual": "（手動 PWM）",
  "fan.ecAuto": "（EC 自動控溫）",
  "fan.editCurve": "編輯風扇曲線 →",
  "fan.unavailableDefault": "未偵測到 oxpec 風扇控制介面",
  "fan.noCurveForMode": "沒有可用的{label}曲線",
  "fan.curveSection": "自訂風扇曲線",
  "fan.node": "節點 {index} · {temp}°C",
  "fan.tempRange": "溫度（{min}–{max}°C）",
  "fan.saveAndApply": "儲存為自訂並套用",
  "fan.presetSection": "曲線預設",
  "fan.applyPreset": "套用{label}曲線",
  "fan.restoreDefault": "還原預設曲線",
  "fan.diag.controller": "控制器：{value}",
  "fan.diag.tempSensor": "溫度感測器：{value}",
  "fan.diag.pwmNode": "PWM 節點：{value}",
  "fan.diag.pwmEnable": "pwm1_enable：{value}",
  "fan.diag.pwmEnableLabel": "（{value}）",
  "fan.diag.controlMethod": "控制方式：{value}",
  "fan.diag.safetyTemp": "安全閾值：{value}°C（達到即全速）",
  "fan.diag.safetyNote": "",
  "fan.back": "← 返回",

  // ---- 设置 ----
  "settings.section": "設定",
  "settings.autoRestore": "Decky 啟動時自動恢復",
  "settings.autoRestoreDesc": "重新套用上次儲存的充電模式、充電上限與風扇模式",

  // ---- 诊断 ----
  "diag.section": "診斷",
  "diag.ac": "外接電源：{value}",
  "diag.acOnline": "線上",
  "diag.acOffline": "離線",
  "diag.acNoNode": "無節點",
  "diag.batteryNodeMissing": "未找到電池節點",
  "diag.thresholdNode": "threshold 節點：{value}",
  "diag.rawNode": "{name}：{value}",
  "diag.reportSeparator": "；",
  "diag.fan": "風扇：{value}",
  "diag.fanUnavailable": "無法使用",
  "diag.fanManual": "手動",
  "diag.fanEcAuto": "EC 自動",
  "diag.fanNotDetected": "未偵測",
  "diag.noAwakeBypass": "核心未提供 inhibit-charge-awake",

  // ---- 错误 / 提示 ----
  "error.readBattery": "讀取電池狀態失敗",
  "error.readFan": "讀取風扇狀態失敗",
  "error.readState": "讀取狀態失敗",
  "error.switchChargeMode": "切換充電模式失敗",
  "error.setChargeLimit": "設定充電上限失敗",
  "error.saveSettings": "儲存設定失敗",
  "error.switchFanMode": "切換風扇模式失敗",
  "error.curveNotIncreasing": "曲線節點的溫度必須嚴格遞增（每個節點都要比前一個更高）",
  "error.saveCurve": "儲存自訂曲線失敗",
  "error.curveSavedSwitchFailed":
    "曲線已儲存，但切換為自訂模式失敗，尚未在風扇上生效",

  // ---- 启动恢复报告（与后端 `_MSG["zh-TW"]` 里同名键保持一致）----
  // `{mode}` 由前端查 fan.mode.* / charge.mode.* 翻译成当前语言后填入。
  "restore.fanEcAuto": "風扇已確認處於 EC 自動控制",
  "restore.fanHandoverUnconfirmed": "風扇交還 EC 後未確認生效",
  "restore.fanModeRestored": "風扇模式已恢復為「{mode}」",
  "restore.fanManualUnconfirmed": "風扇切換為手動控制後未確認生效（目標「{mode}」）",
  "restore.autoOff": "啟動自動恢復已關閉",
  "restore.batteryMissing": "未找到電池節點：{exc}",
  "restore.noThresholdNode": "核心無 charge_control_end_threshold，略過上限恢復",
  "restore.thresholdRestored": "充電上限已恢復為 {value}%",
  "restore.thresholdUnconfirmed": "充電上限恢復後未確認生效（目標 {value}%）",
  "restore.noBehaviourNode": "核心無 charge_behaviour，略過模式恢復",
  "restore.modeUnsupported": "核心不支援「{mode}」，模式未恢復",
  "restore.modeRestored": "充電模式已恢復為「{mode}」",
  "restore.modeUnconfirmed": "充電模式恢復後未確認生效（目標「{mode}」）",
  "restore.nothing": "沒有需要恢復的設定",
  "err.batteryProbe": "未找到支援充電控制的電池節點",
  "err.restoreFailed": "{area}恢復失敗：{detail}",
  "common.chargeMode": "充電模式",
  "common.chargeLimit": "充電上限",
  "common.fanControl": "風扇控制",
};
