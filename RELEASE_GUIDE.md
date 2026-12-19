# FocusOn — GitHub Release Guide

This guide explains how to build, verify, package, and publish **FocusOn** as a downloadable Chrome extension on **GitHub Releases**.

> FocusOn is distributed directly through GitHub Releases (`https://github.com/RAGHUPALNATI/FocusOn/releases`) for manual installation in Google Chrome—it is **not** published on the Chrome Web Store.

---

## 1. Prerequisites

- **Node.js** (tested with Node 24; LTS 20+ recommended) and **npm**
- **Google Chrome** (for manual smoke testing before tagging a release)
- **Git** with access to `https://github.com/RAGHUPALNATI/FocusOn`

---

## 2. Version Consistency Checklist

Before building a release, confirm the version matches across all three locations:

- `package.json` → `"version"`
- `package-lock.json` → root `"version"` and `packages[""].version` (only update the top-level project fields, never unrelated dependency versions)
- `wxt.config.ts` → `manifest.version`

Verify the built `.output/chrome-mv3/manifest.json` reflects the exact same `"version"` after building.

---

## 3. Build, Test, and Package

Run inside the repository root:

```bash
npm install        # only needed when dependencies change
npm run compile    # strict TypeScript type-check (tsc --noEmit)
npm test           # Node built-in unit tests
npm run build      # production MV3 build -> .output/chrome-mv3/
npm run zip        # distributable ZIP -> .output/focuson-<version>-chrome.zip
```

For version `1.0.0`, `npm run zip` produces:

```text
.output/focuson-1.0.0-chrome.zip
```

*(Note: `.output/` and `*.zip` are ignored by `.gitignore` so built binaries stay out of Git history and are uploaded directly as GitHub Release assets.)*

---

## 4. Verify the Release ZIP

Before attaching the ZIP to a GitHub Release, confirm:

1. **`manifest.json` is at the root of the ZIP** (not nested inside an extra `chrome-mv3/` or project folder).
2. **Only built extension assets are inside** (`manifest.json`, `popup.html`, `blocked.html`, `background.js`, `chunks/`, `content-scripts/`, `assets/`, `icon/`).
3. **No source files, `node_modules/`, `.env`, `.npmrc`, or dev artifacts** are included.
4. **Fresh extraction loads cleanly in Chrome:**
   - Extract the ZIP into a new empty folder (e.g., `focuson-test`).
   - Open `chrome://extensions/` → enable **Developer mode** → click **Load unpacked** → select the extracted folder.
   - Verify the extension name (`FocusOn`), version (`1.0.0`), icon, and zero errors on the extension card.
   - Complete the manual testing checklist in [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md) before marking the release public.

On Windows PowerShell, you can inspect the ZIP entries with:

```powershell
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::OpenRead(".\.output\focuson-1.0.0-chrome.zip").Entries.FullName
```

---

## 5. Screenshots to Capture Manually (Optional but Recommended)

Capture real PNG screenshots from Chrome before or after creating your release and add them under `docs/screenshots/` (or attach them to the README once captured):

1. **Block Sites popup** — clean white/violet popup showing the active site status and a few blocked domains.
2. **Custom Blocked Page** — `"This website is blocked."` page showing the FocusOn logo, domain badge, and **Go back** button.
3. **Focus Mode setup** — configuration form showing custom duration, reminder interval, message, and `Smart YT` badge on YouTube.
4. **Educational YouTube pause** — active Focus Mode countdown showing `Educational` badge and `YouTube check: Educational keyword match`.
5. **Center-screen reminder overlay** — `"Hey! Your time is up."` modal with **Remind Me** and **Okay** buttons over a blurred webpage.

---

## 6. Create and Publish the GitHub Release

1. Ensure all intended changes are committed on `main` and pushed to GitHub.
2. Open: `https://github.com/RAGHUPALNATI/FocusOn/releases`
3. Click **Draft a new release**.
4. **Tag version:** `v1.0.0` (target branch: `main`).
5. **Release title:** `FocusOn v1.0.0`
6. **Attach binary:** Drag and drop `.output/focuson-1.0.0-chrome.zip`.
7. Paste the release notes below (adjust if any manual test finds an issue first).
8. Click **Publish release** only after manual Chrome testing passes.

---

## 7. Release Notes Draft (`v1.0.0`)

```markdown
# FocusOn v1.0.0

First public release of **FocusOn** — a lightweight, privacy-first Chrome extension (Manifest V3) for blocking distracting websites and running per-tab focus timers with gentle recurring reminders.

## Main Features
- **Block Sites:** Block root domains and all subdomains via Chrome `declarativeNetRequest` dynamic rules, with immediate open-tab redirection, a custom blocked page, unblock support from the popup or blocked page, and browser-restart persistence.
- **Focus Mode (Per-Tab Timers):** Set any positive session duration, reminder interval, and personal message for an individual browser tab. Timers pause automatically when switching tabs, losing Chrome window focus, or hiding the page, and resume when you return. Closing the tab deletes the session; reopening the site never auto-restarts a timer.
- **Recurring Reminders:** Center-screen Shadow-DOM overlay with **Okay** (ends session) and **Remind Me** (repeats after the configured interval of active-tab time until dismissed or deactivated). Reloads preserve due reminders.
- **Smart YouTube Handling:** Local keyword-based classifier across title, description, channel name, and category metadata. Educational videos pause recreational tracking; YouTube Shorts and browsing feeds count separately; uncertain videos follow your Settings fallback (`Count time` or `Pause timer`). Recreational YouTube videos auto-pause while the reminder overlay is visible.
- **Privacy-First & Local Only:** Zero backend, zero accounts, zero analytics, and zero external network requests. All data stays in `chrome.storage.local`.

## Important Fixes Included in v1.0.0
- Serialized local expiry timeouts through the background timer queue to prevent read-modify-write race conditions.
- Fixed recurring safety alarm creation so active browsing no longer postpones periodic time flushing indefinitely.
- Applied word-boundary matching to all single alphanumeric YouTube keywords (prevents `"react"` from matching `"reacts"`/`"reaction"`).
- Guarded YouTube `<head>` meta/JSON-LD extraction against stale tags during SPA navigation.
- Added background validation bounds and zero-millisecond rounding guard in `startTimer`.
- Short-circuited `handleYouTubeContentState` for already-expired sessions and unchanged metadata to reduce redundant alarm churn.
- Fixed live popup countdown updates (removed 1-second storage-write polling & `lastTickAt` interval resets, added `chrome.storage.onChanged` sync, `tickerIntervalRef` guard, and `focuson-popup` port focus handling for Windows Chrome).

## Automated Verification
- `npm run compile` — passed (0 errors)
- `npm test` — 29/29 unit tests passed across 5 suites
- `npm run build` — passed (`.output/chrome-mv3/`, 348.65 kB)
- `npm run zip` — passed (`.output/focuson-1.0.0-chrome.zip`, 107.35 kB)

*(Note: Manual verification in a live Chrome browser should be completed before publishing this release.)*

## Known Limitations
- Because timers use wall-clock timestamps (`now - lastTickAt`), OS sleep or abrupt browser exit without focus-loss/tab-close events will count the elapsed gap upon wake/restart.
- YouTube classification uses a local keyword heuristic rather than semantic AI analysis, and relies on visible DOM metadata during SPA transitions.
- Navigating a timed tab directly to internal `chrome://` / `about:` pages leaves the session attached until you switch tabs, close the tab, or stop it from the popup.

## How to Install
1. Download `focuson-1.0.0-chrome.zip` from the **Assets** section below.
2. Extract the ZIP to a permanent folder on your computer.
3. Open `chrome://extensions/` in Google Chrome.
4. Enable **Developer mode** (top-right toggle).
5. Click **Load unpacked** and select the extracted folder (the one containing `manifest.json`).
6. Pin **FocusOn** from Chrome's extensions menu.
```

---

## 8. Preparing Future Releases

1. Fix bugs or implement changes on a branch/commit.
2. Update versions in `package.json`, `package-lock.json` (root + `packages[""]`), and `wxt.config.ts`.
3. Update `DEVELOPMENT_PROGRESS.md` and `README.md` if behaviour or permissions changed.
4. Run `npm run compile`, `npm test`, `npm run build`, and `npm run zip`.
5. Extract and manually smoke-test the new ZIP in Chrome.
6. Create a new GitHub Release (`v1.x.x`) and attach the new `.output/focuson-1.x.x-chrome.zip`.
