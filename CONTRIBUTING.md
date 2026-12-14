# Contributing

Thanks for helping improve F1Pro EC Control.

## Local build

```bash
npm ci
npm run typecheck
npm run build
python3 package.py --check
```

`dist/index.js` is checked in — rebuild it (`npm run build`) whenever you change
`src/index.tsx`, otherwise the plugin loads with a blank UI.

## Tests

Both suites run offline, without a handheld and without root:

```bash
npm test                 # frontend display rules
npm run test:backend     # backend / fake sysfs + fake EC
npm run test:all         # both
python tests/test_install.py  # staged installation and rollback (requires Bash)
```

`npm test` extracts real expressions from `src/index.tsx` and evaluates them, so a
display-rule regression and an "expression can no longer be extracted" failure are
both caught. Keep new assertions evaluating real inputs — a bare
"source contains this check" assertion is not meaningful and will silently pass even
when the implementation is broken.

## Translations

UI strings live in `src/i18n/` (frontend) and in `Plugin._MSG` (backend, `main.py`).
There are **three** language tables — `zh-CN` (Simplified), `zh-TW` (Traditional) and
`en` — and all three must stay in sync: the same key set, the same `{placeholder}` names.
`tests/test_display.mjs` and `test_i18n` in `tests/test_backend.py` enforce this, so a
missing or mistyped key fails the build rather than showing a raw key in the UI.

Three rules that are easy to get wrong:

- **No user-facing string may be hardcoded.** Everything goes through `t(...)` (or
  `self._t(...)` / `cls._t_static(...)` in `main.py`). Log messages are the only
  exception and stay in Chinese for the developer console.
- **Traditional Chinese is a separate table, not a flag.** Steam reports `schinese` /
  `tchinese`, not `zh-CN`. Simplified and Traditional differ in **wording**
  (設定 / 風扇 / 電池 / 充電), not just glyphs, so `zh-TW` must never alias the
  Simplified table. The locale lists deliberately overlap, so the resolution order must
  test Traditional **first** — check it the other way round and `tchinese` falls through
  to Simplified.
- **Language resolution is three-valued.** `Lang = "zh-CN" | "zh-TW" | "en"`.
  `resolveHtmlLang()` delegates to `resolveLanguage()` so the table lookup and the glyph
  tag can never drift apart; `lang` and `htmlLang` on the translator are the same value.

`_lang` is a **class attribute** on purpose: `_normalize_fan_curve` is a `@classmethod`
and can only read `cls._lang`. Assigning `self._lang` in `set_locale()` would create an
instance attribute that shadows it, and Chinese users would keep getting English curve
errors. Write `Plugin._lang = ...`.

Every root branch of `Content()` carries `lang={htmlLang}` on its outermost element.
This is **not** decoration: CJK glyphs are shared codepoints with per-language forms, and
the font picks a form via `locl` based on the DOM `lang`. Decky components mount inside
SteamUI and inherit no `lang`, so without it the renderer falls back to Japanese forms —
`复` comes out narrow. `resolveHtmlLang()` returns `zh-CN` / `zh-TW` / `en`, keeping
Simplified and Traditional apart on purpose (their forms differ too). Do not collapse
those two into one tag, and do not drop the attribute from a branch.

When you touch the translation tables, note that **content assertions and wiring
assertions are different things**. `parseTable()` reads the `.ts` files straight off
disk, so it proves the *file* is right — it stays green if `TABLES` maps a `Lang` to the
wrong table. The render-layer checks (`ct.t("settings.section") === "設定"`) go through
`translate()` and are the only ones that see the wiring. Keep both kinds, and never write
an expectation as a function of the value under test (`x === f(x) ? a : b` is always
green — that bug was caught by mutation testing).

## Docs

`README.md` (Chinese) and `README.en.md` (English) must stay in sync: same sections,
same anchors linking to each other, and both must carry the current version and zip name.
`python package.py --check` enforces the version/zip/link trio. For the `](#anchor)`
references themselves, resolve them the way GitHub does — strip backticks and asterisks
but **keep underscores**, lowercase, drop punctuation, and turn spaces into hyphens —
and check every reference in **both** files. Don't do it with an inline `python -c`: the
backticks in the markdown collide with bash quoting, so use a script file or a heredoc.

## Packaging

```bash
python package.py          # validate + build the zip (written to the parent directory)
python package.py --check  # validate only
```

## Scope

Please keep changes focused on the Linux `power_supply` / `oxp_ec` interfaces and the
Decky integration, and avoid adding dependencies that are not needed at runtime.

The project is currently tested against the OneXFly F1 Pro on SteamOS. Do not
generalize device support claims without testing the corresponding kernel /
`power_supply` interface.
