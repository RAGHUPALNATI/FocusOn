<p align="center">
  <img src="./assets/logo.svg" width="72" height="72" alt="FocusOn Logo" />
</p>

<h1 align="center">FocusOn</h1>

<p align="center">
  A lightweight, privacy-first Chrome extension (Manifest V3) to block distracting websites and run independent per-tab focus timers with gentle recurring reminders.
</p>

<p align="center">
  <a href="https://github.com/RAGHUPALNATI/FocusOn/releases">Releases</a> ·
  <a href="#install-focuson-no-coding-required">Install</a> ·
  <a href="#developer-setup">Developer Setup</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="./RELEASE_GUIDE.md">Release Guide</a>
</p>

---

## Overview

**FocusOn** keeps productivity simple. There is no separate dashboard, no account system, no cloud backend, and no tracking. Everything works locally inside a compact white-and-violet toolbar popup with two focused tools:

1. **Block Sites** — Permanently block distracting domains (and all of their subdomains) until you manually unblock them.
2. **Focus Mode** — Start a custom-duration timer for an individual browser tab, with active-tab tracking, recurring center-screen reminders, and smart YouTube handling.

> **Distribution note:** FocusOn is distributed directly through GitHub Releases for manual installation in Google Chrome. It is **not** published on the Chrome Web Store.

---

## Features

### Block Sites
- Block the current website with one click or enter any domain manually.
- Blocks the entire domain and its subdomains (for example, blocking `instagram.com` also blocks `www.instagram.com` and `other.instagram.com`) without matching unrelated domains such as `instagram.com.example.org`.
- Uses Chrome's native `declarativeNetRequest` dynamic rules so blocks apply immediately and persist after restarting Chrome.
- Shows a clean custom blocked page (`This website is blocked.`) with the blocked domain and a safe **Go back to previous page** button.
- Lets you unblock a site directly from the FocusOn popup—even while viewing the blocked page.
- **Priority rule:** Block Sites always overrides Focus Mode. Focus Mode cannot start on a blocked domain, and blocking a site immediately cancels any active timer on that site.

### Focus Mode (Per-Tab Timers)
- Each browser tab has its own independent timer—other tabs never inherit it.
- Enter any positive number of minutes for both session duration and reminder interval (decimals such as `0.5` also work for quick testing), plus your own personal reminder message.
- Tracks **active-tab time only**: timers pause automatically when you switch tabs, move focus away from the Chrome window, or hide the page, and resume when you return.
- Shows a **live countdown** (`05:00 → 04:59 → 04:58...`) and smooth progress bar while the popup is open (including `H:MM:SS` formatting for durations over one hour), with zero storage writes per second.
- The popup can close while your timer keeps running in the background; reopening it immediately displays the exact remaining time.
- Standard Chrome limitation: clicking outside the popup closes it (FocusOn does not force popups to stay open or use a floating window).
- Built with timestamp-based calculations and `chrome.alarms` + `chrome.storage.local` to survive Chrome MV3 service worker suspension.
- Closing a timed tab immediately deletes its session; reopening the same website never restarts the timer automatically.

### Recurring Reminders
- When time expires, FocusOn displays a clean Shadow-DOM-isolated modal in the center of that tab's webpage (`"Hey! Your time is up."`) with your custom message.
- **Okay** dismisses the overlay, ends the session, and stops all future reminders.
- **Remind Me** dismisses the overlay and waits for your configured reminder interval of **active-tab time** before showing the reminder again—repeating indefinitely until you click **Okay** or deactivate the session.
- Both buttons are also available inside the FocusOn toolbar popup while a reminder is due.
- Reloading a tab while a reminder is due re-displays the overlay automatically.

### Smart YouTube Handling
- Uses a modular local classifier (`utils/youtubeClassifier.ts`) with a pluggable `YouTubeContentClassifier` interface (designed so optional future classifiers can integrate without embedding secret API keys in client code).
- Scores publicly visible metadata from the page: video title, description (first 1,500 characters), channel name, and (when matching the current video ID) category metadata.
- **Educational/productivity videos** (tutorials, courses, lectures, programming topics) pause Focus Mode tracking and preserve your remaining time.
- **YouTube Shorts** (`/shorts/...`) and general YouTube browsing feeds count separately as recreational.
- **Uncertain videos** follow your Settings preference: **Count time** (default) or **Pause timer**. FocusOn never claims AI understands video content.
- Handles YouTube's single-page navigation (`yt-navigate-finish`, `yt-page-data-updated`, `popstate`) without heavy `MutationObserver` loops or resetting your timer.
- Automatically pauses YouTube `<video>` playback when the reminder overlay appears and keeps playback paused until you click **Okay** or **Remind Me** (non-YouTube video playback is never touched).

---

## How FocusOn Works

```text
Popup UI (React + Tailwind)
   │  chrome.runtime messages (BLOCK_ADD, BLOCK_REMOVE, TIMER_START, etc.)
   ▼
Background Service Worker (MV3)
   ├── Serialized blocking queue  ──► declarativeNetRequest rules ──► blocked.html
   ├── Serialized timer queue     ──► chrome.storage.local + chrome.alarms
   └── Active tab / window tracking ─► REMINDER_SHOW / REMINDER_HIDE
                                          ▼
                                   Content Script
                                   ├── Shadow-DOM Reminder Overlay
                                   ├── Page Visibility reporting
                                   └── YouTube metadata check & playback lock
```

All rules, preferences, and active tab sessions remain locally in your browser's `chrome.storage.local`.

---

## Technology Stack

- **Extension Framework:** WXT (`0.21.5`) — Chrome Extension Manifest V3
- **Frontend:** React 19, TypeScript 5.9, Tailwind CSS v4, Lucide Icons
- **Browser APIs:** `chrome.storage`, `chrome.tabs`, `chrome.windows`, `chrome.declarativeNetRequest`, `chrome.alarms`, `chrome.scripting`, `chrome.runtime` messaging
- **Testing:** Node.js built-in test runner (`node --test`)
- **Backend / Accounts:** None

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./screenshots/block-sites.png" alt="FocusOn Block Sites popup showing current site status and blocked domains list" width="320" /><br />
      <sub><strong>Block Sites</strong> — Block the active tab or add domains manually.</sub>
    </td>
    <td align="center" width="50%">
      <img src="./screenshots/focus-mode.png" alt="FocusOn Focus Mode setup form with duration, reminder interval, and custom message" width="320" /><br />
      <sub><strong>Focus Mode Setup</strong> — Set a custom duration, interval, and reminder message per tab.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./screenshots/focus-timer-running.png" alt="FocusOn active Focus Mode session displaying live countdown timer and progress bar" width="320" /><br />
      <sub><strong>Live Countdown</strong> — Active per-tab timer with smooth progress bar and instant deactivate.</sub>
    </td>
    <td align="center" width="50%">
      <img src="./screenshots/reminder-overlay.png" alt="FocusOn center-screen reminder overlay with Remind Me and Okay buttons" width="360" /><br />
      <sub><strong>Reminder Overlay</strong> — Center-screen modal with <em>Remind Me</em> and <em>Okay</em> options.</sub>
    </td>
  </tr>
</table>

---

## Download

Download the latest packaged build from the repository's Releases page:

- **[GitHub Releases](https://github.com/RAGHUPALNATI/FocusOn/releases)** *(look for `focuson-1.0.0-chrome.zip` once a release is published)*

If no release has been published yet, you can build the extension yourself using the [Developer Setup](#developer-setup) steps below.

---

## Install FocusOn (No Coding Required)

1. Go to **[GitHub Releases](https://github.com/RAGHUPALNATI/FocusOn/releases)** and download the latest `focuson-*-chrome.zip` file from the release **Assets**.
2. **Extract (unzip)** the downloaded file into a permanent folder on your computer (for example, `Documents\FocusOn`).
   - Do not delete this folder after installing—Chrome loads the extension from it.
   - Make sure the folder you select in step 6 directly contains `manifest.json`.
3. Open Google Chrome and navigate to:
   ```text
   chrome://extensions/
   ```
4. Turn on **Developer mode** using the toggle in the top-right corner.
5. Click **Load unpacked**.
6. Select the extracted FocusOn folder (the folder containing `manifest.json`).
7. Click the puzzle-piece Extensions icon in Chrome's toolbar and **pin FocusOn** for quick access.

### How to Update FocusOn

1. Download the newer `focuson-*-chrome.zip` from **[GitHub Releases](https://github.com/RAGHUPALNATI/FocusOn/releases)**.
2. Extract it and **replace the files** inside your existing FocusOn folder (or extract to a new folder, remove the old unpacked entry in `chrome://extensions/`, and load the new folder).
3. Open `chrome://extensions/` and click the **Reload** icon (↻) on the FocusOn card.
4. Your blocked sites and preferences remain saved in Chrome's local storage.

---

## Developer Setup

### Prerequisites
- Node.js (tested on Node 24; LTS 20+ recommended)
- npm
- Google Chrome

### Setup & Local Development

```bash
git clone https://github.com/RAGHUPALNATI/FocusOn.git
cd FocusOn
npm install
npm run dev
```

Load `.output/chrome-mv3-dev` as an unpacked extension in `chrome://extensions/` when using `npm run dev` for hot reload. For everyday use or testing the release build, load `.output/chrome-mv3` after running `npm run build`.

---

## Build, Test, and Package Commands

All available scripts from `package.json`:

```bash
# Type-check with strict TypeScript (tsc --noEmit)
npm run compile

# Run automated unit tests (domain utils, timer state machine, YouTube classifier)
npm test

# Build the production MV3 extension into .output/chrome-mv3/
npm run build

# Build and package .output/focuson-<version>-chrome.zip
npm run zip

# Regenerate extension PNG icons from pure Node (no extra dependencies)
node scripts/generate-icons.mjs
```

---

## Permissions Explained

FocusOn requests only the Chrome Manifest V3 permissions needed for its core features:

| Permission | Why It Is Needed |
| --- | --- |
| `storage` | Saves your blocked domains, default timer preferences, and active per-tab timer state locally in `chrome.storage.local`. |
| `tabs` | Reads the active tab's domain for the popup UI, pauses/resumes timers on tab switch, deletes sessions on tab close, and redirects open tabs when you block their domain. |
| `declarativeNetRequest` | Enforces dynamic domain blocking rules locally in Chrome and redirects matching `main_frame` navigations to FocusOn's built-in `blocked.html` page. |
| `alarms` | Wakes the MV3 service worker reliably so active timers and recurring reminders recover after service worker suspension. |
| `scripting` | Injects FocusOn's lightweight content script into tabs that were already open before installing or reloading the extension so reminder overlays and YouTube checks still work. |
| `<all_urls>` (host permission) | Required for `declarativeNetRequest` redirects to `blocked.html` on any domain you choose to block, and for displaying the Focus Mode reminder overlay on any website tab where you manually start a timer. |

---

## Privacy

- **100% local storage:** Blocked domains, preferences, and active timer sessions live strictly in `chrome.storage.local` on your device.
- **No external requests:** FocusOn makes zero `fetch`, `XMLHttpRequest`, `sendBeacon`, or `WebSocket` calls.
- **No tracking or accounts:** No sign-in, no analytics, no telemetry, no browsing history collection.
- **Easy removal:** Remove sites or stop timers inside the popup at any time; uninstalling FocusOn deletes all stored data.

See [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md) for the full policy.

---

## Troubleshooting

- **FocusOn doesn't show the overlay on a tab that was already open:** Reload the FocusOn card in `chrome://extensions/` and refresh the webpage. Tabs opened before installing or updating may need one refresh.
- **Timer stays paused when I expect it to run:** Check the status badge inside the Focus Mode tab (`Paused · Tab inactive`, `Window unfocused`, `Page hidden`, or `Educational content`). Remember FocusOn tracks active-tab time while the Chrome window is focused.
- **Cannot start Focus Mode on a website:** Focus Mode is disabled on internal browser pages (`chrome://`, `edge://`, `about:`) and on sites currently blocked in **Block Sites**.
- **Blocked page still loads old cached content or didn't redirect:** Verify the domain is listed under **Block Sites** in the popup, then click the **Reload** icon on FocusOn in `chrome://extensions/` to force rule synchronization.
- **YouTube misclassified a video:** Adjust **If YouTube video is uncertain** in FocusOn Settings (`Count time` or `Pause timer`), or customize keywords in `utils/youtubeClassifier.ts`.
- **Changes after updating didn't appear:** Make sure you clicked the **Reload** button (↻) on FocusOn in `chrome://extensions/` after replacing the extracted files.

---

## Known Limitations

- **OS sleep / forced Chrome exit:** Because timers use wall-clock timestamps (`now - lastTickAt`), time elapsed during OS sleep or abrupt browser exit without focus-loss/tab-close events is subtracted when Chrome wakes or restarts.
- **Heuristic YouTube classification:** Content detection uses a local weighted keyword classifier based on visible DOM metadata—not semantic AI analysis. During YouTube SPA transitions, `<head>` metadata tags can lag behind, so FocusOn ignores stale `<head>` tags and relies on title, description, and channel text.
- **Navigating a timed tab to `chrome://` / `about:` pages:** The session remains attached to the tab until you switch tabs, close the tab, or stop it from the popup (overlays cannot render on internal browser pages).
- **Manual Chrome verification:** Automated tests cover pure business logic only (`domainUtils`, `timerState`, `youtubeClassifier`). Real Chrome integration behaviour should be smoke-tested manually using the checklist in [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md).

---

## Future Improvements

- Optional user-configured external/AI classifier plugged into the existing `YouTubeContentClassifier` interface (`setYouTubeClassifier` in `services/youtubeService.ts`).
- Keyboard focus trapping (`Tab`/`Shift+Tab`) inside the Shadow-DOM reminder overlay for enhanced accessibility.
- Editable keyword lists for YouTube classification directly in Settings.
- Automated Playwright/Puppeteer end-to-end tests against a real Chromium instance.

---

## Documentation

- [`RELEASE_GUIDE.md`](./RELEASE_GUIDE.md) — Building, verifying, and publishing GitHub Releases.
- [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md) — Full source audit, bug fixes, security review, and manual Chrome testing checklist.
- [`DEVELOPMENT_PROGRESS.md`](./DEVELOPMENT_PROGRESS.md) — Phase history, automated vs. manual test status, and project notes.
- [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md) — Local-only privacy policy and permission details.

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome. Please read [`CONTRIBUTING.md`](./CONTRIBUTING.md) for setup commands, testing steps, and pull request guidelines.

---

## Code of Conduct

Everyone participating in this project is expected to follow our [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).

---

## License

No license file is currently included in this repository. All rights remain with the repository owner until a license is added.
