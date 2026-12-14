/**
 * 插件自己的 i18n 实现。
 *
 * **为什么不直接用 Decky 的机制**：Decky 对"插件"没有官方 i18n ——
 * 本地 `@decky/ui@4.12.1` 的类型定义里**没有任何** translation/i18n 导出
 * （Loader 自身用的是 react-i18next，但那是它自己界面的，插件用不上）。
 * 社区通行做法就是各插件自己写一份，这里也一样。
 *
 * 语言探测用 `window.LocalizationManager.m_rgLocalesToUse` —— 它是 Steam
 * 客户端暴露的语言列表（如 `["schinese"]`），并且是 `@decky/ui` **官方声明**
 * 在全局类型里的字段（`@decky/ui/dist/globals/stores.d.ts`），
 * 比 `SteamClient.Settings.GetCurrentLanguage()`（返回 Promise，只能异步取）
 * 更适合在渲染路径上同步调用。
 *
 * 规则（用户定的）：**简/繁中文 → 中文，其余一律英文**。
 *
 * 探测不到时**退回英文**，并且**不抛错** —— 最坏情况是界面变英文，
 * 不该因为 Steam 内部结构变了就让整个 QAM 面板空白。
 */
import { MESSAGE_KEYS, format, type MessageKey } from "./keys";
import { zhCN } from "./zh-CN";
import { zhTW } from "./zh-TW";
import { enUS } from "./en-US";

export type { MessageKey };
export { MESSAGE_KEYS, format };

/**
 * 插件内部的"界面语言"三值。
 *
 * **为什么繁体要独立成一个值**（而不是"中文 + 一个 htmlLang"）：
 * 繁体不只是字形不同，**用词本身也不同**（設定 / 風扇 / 電池 / 充電 / 預設）。
 * 若让繁体共用简体表，繁体用户看到的就是简体字 —— 那是功能没做完，
 * 不是"暂时共用"。查表判据与字形判据必须是同一个，才不会两边走偏。
 */
export type Lang = "zh-CN" | "zh-TW" | "en";

/** 判定为"中文"的 Steam 语言标识（小写比较）。 */
const CHINESE_LOCALES = [
  "schinese", // 简体中文
  "tchinese", // 繁体中文
  "zh", // 通用中文
  "zh-cn",
  "zh-hans",
  "zh-tw",
  "zh-hant",
  "zh-hk",
];

/**
 * 判定为**繁体**的 Steam 标识（小写比较）。
 *
 * 它是 `CHINESE_LOCALES` 的**真子集** —— 两张表有意重叠，所以判定顺序
 * 必须"先繁后简"：先在这一组里找，找不到才落回简体。反过来写会把
 * `tchinese` 判成简体。
 */
const TRADITIONAL_LOCALES = ["tchinese", "zh-tw", "zh-hk", "zh-hant"];

/**
 * 从 Steam 的语言标识列表里解析出插件要用的界面语言（三值）。
 *
 * `locales` 形如 `["schinese"]`；空数组 / 取不到 → `"en"`。
 * 只取**第一个**能判定的标识：Steam 给的是"按优先级排序的列表"。
 *
 * **简繁分开**（`zh-CN` / `zh-TW`）：两者不只是字形不同，**用词也不同**
 * （設定 / 風扇 / 電池 / 充電 / 預設），要查不同的文案表。
 * 通用 `zh` 无法判断简繁，跟随简体的主流默认。
 */
export function resolveLanguage(locales: readonly string[] | null | undefined): Lang {
  if (!locales || locales.length === 0) return "en";
  for (const locale of locales) {
    if (typeof locale !== "string") continue;
    const value = locale.trim().toLowerCase();
    if (!CHINESE_LOCALES.includes(value)) continue;
    if (TRADITIONAL_LOCALES.includes(value)) return "zh-TW";
    // 走到这里必然是简体标识（或通用 `zh`）。
    return "zh-CN";
  }
  return "en";
}

/**
 * 根节点 `lang` 属性要用的值。
 *
 * 与 `resolveLanguage()` **同源** —— 三值本身就是合法的 BCP 47 标签，
 * 直接复用即可。以前这里有一份独立的映射表，等于同一个判据写了两遍，
 * 两边迟早会不一致（改一处忘另一处）。保留下这个函数只是为了让调用点
 * 的语义清晰：`lang` 是用来查文案的，`htmlLang` 是用来选字形的。
 *
 * 为什么需要 `lang` 属性：中文字形是"同码位多字形"。`复`(U+590D) 在日标字体里
 * 是窄体写法。字体靠 `locl` 特性按语言选字形 —— 而 CEF 判断语言的依据就是
 * **DOM 上的 `lang`**。Decky 插件挂进 SteamUI 的 React 树，**不继承**商店页面
 * 那个 `lang`，于是字体 fallback 拿到默认语言、吐出日标字形（真机实测：
 * 商店里"回复"正常、插件里的"复"偏窄）。给插件根节点补上 `lang` 才能走对字形。
 *
 * 英文界面下给 `en` —— 对拉丁字母无副作用，同时避免 CEF 在没标记时乱猜。
 */
export function resolveHtmlLang(locales: readonly string[] | null | undefined): Lang {
  return resolveLanguage(locales);
}

/** 同步读 Steam 的界面语言列表；任何异常都退回空列表。 */
export function detectLocales(): string[] {
  try {
    const manager = window.LocalizationManager;
    const locales = manager?.m_rgLocalesToUse;
    if (Array.isArray(locales)) return locales.filter((x) => typeof x === "string");
  } catch {
    // 访问 Steam 全局对象在非 Steam 环境（如离线测试）会抛错，
    // 这里静默退回，交给上面的"英文兜底"。
  }
  return [];
}

const TABLES: Record<Lang, Record<MessageKey, string>> = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  en: enUS,
};

/**
 * 按当前语言取文案。
 *
 * 找不到键时**返回键本身**（而不是空串）—— 空串会让界面出现"什么都没有"
 * 的诡异空白，返回键至少能一眼看出是漏了哪条。
 */
export function translate(
  lang: Lang,
  key: MessageKey,
  values?: Record<string, string | number>,
): string {
  const table = TABLES[lang] ?? enUS;
  const template = table[key];
  if (typeof template !== "string") return key;
  return values ? format(template, values) : template;
}

/**
 * 一次解析出当前语言、取文案函数、以及根节点要用的 HTML `lang`，
 * 供组件在渲染前调用一次。
 *
 * `lang` 与 `htmlLang` 现在是**同一个值**（三值 `zh-CN` / `zh-TW` / `en`
 * 本身就是合法的 BCP 47 标签）。保留两个字段是为了让调用点的意图清楚：
 * `t()` 用 `lang` 查表、根节点用 `htmlLang` 选字形。
 */
export function createTranslator(locales?: readonly string[]) {
  const resolved = locales ?? detectLocales();
  const lang = resolveLanguage(resolved);
  return {
    lang,
    htmlLang: lang,
    t: (key: MessageKey, values?: Record<string, string | number>) =>
      translate(lang, key, values),
  };
}
