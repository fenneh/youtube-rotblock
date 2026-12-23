# AGENTS.md

Guide for coding agents working in the `youtube-rotblock` repository.

## Dev commands

```bash
npm test                                    # runs `node --test` across test/*.test.js
npx eslint youtube-rotblock-*.js            # lint extension scripts (uses ESLint 8 + .eslintrc.json)
```

`package.json` has no dependencies or `devDependencies`. CI (`.github/workflows/ci.yml`) runs on Node 20, installs `eslint@8`, runs `npx eslint youtube-rotblock-*.js`, and runs `node --test`.

On pushes to `main`, CI also packages the extension as a zip artifact:

```bash
zip -r youtube-rotblock.zip manifest.json youtube-rotblock-*.js popup.html popup.css icons/
```

## Repository layout

```text
manifest.json                  # MV3 manifest (Firefox gecko settings + Chromium service_worker)
youtube-rotblock-config.js     # Shared globalThis.DEFAULT_SETTINGS
youtube-rotblock-content.js    # Content script: filtering, grid CSS vars, MutationObserver, message handler
youtube-rotblock-popup.js      # Popup UI logic: load/save browser.storage.local, notify YouTube tabs
youtube-rotblock-background.js # Minimal MV3 background/service worker stub
popup.html                     # Popup form markup (loads config.js then popup.js)
popup.css                      # Popup stylesheet
icons/                         # Extension icons (16, 32, 48, 64, 96, 128)
test/
  content.test.js              # Unit tests for parsers, selectors, filtering, sections, grid, storage
  popup.test.js                # Unit tests for popup load and save handlers
  wiring.test.js               # Tests for init(), MutationObserver debounce, settingsUpdated, yt-navigate-finish
.eslintrc.json                 # ESLint 8 rules (browser, webextensions, es2021)
.github/workflows/ci.yml       # Lint, test, and zip packaging workflow
```

## Key invariants

1. **Plain browser scripts + Node CommonJS testability**:
   - There is no bundler or build step. `youtube-rotblock-config.js` attaches `DEFAULT_SETTINGS` to `globalThis` so both browser execution and Node tests share one definition.
   - `youtube-rotblock-content.js` guards its `require('./youtube-rotblock-config.js')`, browser initialization (`typeof window !== 'undefined'`), and `module.exports` (`typeof module !== 'undefined'`). Do not break this dual-environment loading.
   - Keep script load order intact: `youtube-rotblock-config.js` must load before `youtube-rotblock-content.js` in `manifest.json` and before `youtube-rotblock-popup.js` in `popup.html`.
2. **Cross-browser MV3 compatibility**:
   - Both `youtube-rotblock-content.js` and `youtube-rotblock-popup.js` use `const browser = globalThis.browser || globalThis.chrome;` with promise-based WebExtension APIs.
   - Keep `manifest.json` valid for both Firefox (`background.scripts` + `browser_specific_settings.gecko`, `strict_min_version: "109.0"`) and Chromium (`background.service_worker`).
3. **Explicit config passing (`youtube-rotblock-content.js`)**:
   - `processVideo(item, cfg = config)`, `hideSections(cfg = config)`, `shouldHideSection(section, cfg = config)`, and `refreshYouTubeGrid(cfg = config)` accept `cfg` explicitly.
   - Never pass `processVideo` directly to `.forEach(processVideo)` because `Array.prototype.forEach` passes `(item, index, array)` and overwrites `cfg` with the numeric index. Always wrap it as `item => processVideo(item)`.
4. **Settings sync across files**:
   - Adding or renaming a setting requires updating all three places together: `DEFAULT_SETTINGS` in `youtube-rotblock-config.js`, form controls in `popup.html`, and load/save bindings in `youtube-rotblock-popup.js` (plus tests in `test/popup.test.js`).
5. **Hostname scoping and live updates (`youtube-rotblock-content.js`)**:
   - `init()` returns early unless `location.hostname === 'www.youtube.com'`.
   - The `settingsUpdated` listener must clear `.rotblock-hidden` from existing elements before re-running `processAllVideos()`, and return `true`.
   - `startObserving()` debounces `MutationObserver` callbacks by 100ms to avoid reprocessing on every DOM mutation.
6. **Parsing and filter edge cases**:
   - `parseViewCount()` must handle commas, ASCII spaces, NBSP, narrow NBSP, and case-insensitive `K`/`M`/`B` suffixes.
   - `parseDurationText()` returns `null` for `'LIVE'` and unrecognized strings; `processVideo()` only hides when view count or duration is non-null and strictly below the configured minimum.
   - `shouldHideSection()` hides sections with `offsetHeight <= 50` even when all section toggles are off.
7. **Test isolation (`test/`)**:
   - Tests use only Node's built-in `node:test` and `node:assert/strict` with lightweight hand-rolled mocks (no JSDOM or external packages).
   - `test/wiring.test.js` replaces `globalThis.window`, `globalThis.document`, `globalThis.location`, `globalThis.browser`, and `globalThis.MutationObserver`, and clears `require.cache` to reload `youtube-rotblock-content.js`. Keep tests self-contained.
8. **CI packaging list**:
   - `.github/workflows/ci.yml` zips `manifest.json`, `youtube-rotblock-*.js`, `popup.html`, `popup.css`, and `icons/`. Update the workflow if you add runtime files outside that pattern.

## Style & conventions

- Vanilla JS (ES2021+), 2-space indentation, single quotes, semicolons.
- `.eslintrc.json` uses legacy ESLint 8 config format and enforces `no-unused-vars` (`argsIgnorePattern: "^_"`). Note CI lints `youtube-rotblock-*.js` only.
- Use conventional commit prefixes (`fix:`, `test:`, `refactor:`, `docs:`).
