# YouTube RotBlock

[![CI](https://github.com/fenneh/youtube-rotblock/actions/workflows/ci.yml/badge.svg)](https://github.com/fenneh/youtube-rotblock/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Firefox](https://img.shields.io/badge/Firefox-supported-orange.svg)](https://www.mozilla.org/firefox/)
[![Chrome](https://img.shields.io/badge/Chrome-supported-green.svg)](https://www.google.com/chrome/)
[![Edge](https://img.shields.io/badge/Edge-supported-blue.svg)](https://www.microsoft.com/edge)

A small browser extension that hides junk from your YouTube feed. It strips out Shorts, low-view uploads, short clips, title keywords you never want to see, and the extra shelf clutter YouTube keeps stuffing into the homepage.

## What it does

By default it hides Shorts, anything under 10,000 views, and anything under 2 minutes long. Click the toolbar icon to tweak the thresholds or turn individual filters off (setting a minimum to `0` disables it):

- Minimum view count (handles K/M/B suffixes and space or comma thousands separators)
- Minimum duration in seconds (live streams are left alone)
- Blocked keywords in video titles, one per line, case-insensitive
- Videos per row on the home grid (YouTube default, or force 3 to 6)
- Hide Shorts, plus optional toggles for Breaking News, Latest Posts, Latest Videos From, People Also Search For, Explore More Topics, or all shelves at once

Settings live in `browser.storage.local` and stay on your machine. Hitting Save updates any open YouTube tabs straight away without needing a reload.

## Installing it

It isn't on the Chrome Web Store or AMO yet, so load it straight from a clone (or grab the zip artifact from the latest CI run on `main`):

```bash
git clone https://github.com/fenneh/youtube-rotblock
```

In Firefox (109+), open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on...", and pick `manifest.json`. Temporary add-ons disappear when you close Firefox.

In Chrome or Edge, open `chrome://extensions` (or `edge://extensions`), turn on Developer mode, click "Load unpacked", and point it at the repo folder.

## Caveats

YouTube tweaks its DOM fairly often, so selectors can break whenever they rearrange the page.

It only runs on `www.youtube.com` (not `m.youtube.com`). It's aimed at the homepage, search results, subscriptions, channel grids, and the watch-page sidebar, though the sidebar and channel pages can be a bit hit and miss depending on how YouTube renders them.

When YouTube doesn't expose raw view data on an element, the fallback DOM scraper looks for English labels (`views`, `watching`), and the shelf toggles match English shelf headings. If you use YouTube in another language, those bits won't catch everything.

Sometimes a video flashes on screen for a split second before the mutation observer catches up.

## Dev & links

No build step and no runtime dependencies. Tests run on Node's built-in test runner (`npm test`), and CI lints with ESLint 8.

- [`AGENTS.md`](AGENTS.md) - repo layout, gotchas, and dev commands for coding agents working in here
- [`LICENSE`](LICENSE) - MIT
