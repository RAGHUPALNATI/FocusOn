# FocusOn — Development Progress

**Repository:** `https://github.com/RAGHUPALNATI/FocusOn`  
**Current Version:** `1.0.0`  
**Distribution:** Public GitHub Releases (manual unpacked installation in Chrome — **not** Chrome Web Store)

---

## Status Summary

All 8 V1 development phases, the production-readiness code audit, the live popup countdown fix, and GitHub release preparation are complete.

- **Automated verification:** TypeScript check, **29/29** unit tests, production build (`348.65 kB`), and release ZIP packaging (`107.35 kB`) all pass.
- **Manual Chrome verification:** **Pending final re-test** after the popup-focus & live countdown fix (automated checks do not run inside a live Chrome popup). See Section 8 of [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md).

---

## Latest Timer & Countdown Changes

- **Non-mutating popup reads (`services/timerService.ts`):** `getSessionForTab()` no longer rewrites `chrome.storage.local` or resets alarms every second; it only reconciles on expiry or missing `lastTickAt` self-heal.
- **Reactive popup sync (`entrypoints/popup/App.tsx`):** Replaced 1-second `TIMER_GET` polling with `chrome.storage.onChanged` subscription on `fg_focus_sessions`, memoized `handleCountdownElapsed` with `useCallback`, and added unmount cleanup for notice timeouts.
- **Windows Chrome popup focus fix (`entrypoints/popup/App.tsx`, `entrypoints/background.ts`, `services/timerService.ts`, `utils/timerState.ts`):** Added a lightweight `focuson-popup` runtime port reporting the open popup's `tabId` (plus `invokedFromPopup` on `TIMER_START`) and `isWindowEffectivelyFocused()` so Windows Chrome reporting the host browser window as unfocused while the extension popup is open no longer pauses the timer during live countdown viewing. Closing the popup disconnects the port and immediately re-syncs real OS window focus.
- **Duplicate-interval guard (`components/FocusMode.tsx`):** Added `tickerIntervalRef`, removed `lastTickAt` from interval dependencies, switched to shared `getCountdownView()` and `isCounting()` helpers, updated `now` immediately on activation, and smoothed the progress bar (`transition-[width] duration-200 ease-linear`).
- **Quality polish:** Added unmount timeout cleanup in `components/SettingsPanel.tsx` and defensive `typeof message.domain === 'string'` guards on `BLOCK_ADD`/`BLOCK_REMOVE` in `entrypoints/background.ts`.

---

## Completed Phases

- [x] **Phase 1 — Project initialization:** WXT (`0.21.5`), React (`19.3.1`), TypeScript (`5.9.3`), Tailwind CSS v4 (`4.3.5`), `lucide-react` (`1.94.0`), Manifest V3, generated PNG icons.
- [x] **Phase 2 — Popup UI:** White-and-violet `380px` popup (`BlockSites`, `FocusMode`, `TimerInput`, `SettingsPanel`), `storageService.ts`, `tabService.ts`.
- [x] **Phase 3 — Block Sites:** `services/blockingService.ts` using `declarativeNetRequest` dynamic rules (`requestDomains`), install/startup/storage sync, custom `blocked.html` page, smart unblock from blocked page.
- [x] **Phase 4 — Focus Mode (Per-Tab Timer Engine):** Pure timestamp-based state machine (`utils/timerState.ts`) and per-tab `services/timerService.ts` with tab/window/visibility pause & resume, `chrome.alarms` recovery, tab-close cleanup, and live popup countdown.
- [x] **Phase 5 — Reminder System & Rename to FocusOn:** Renamed project to **FocusOn** (`focuson`); built Shadow-DOM-isolated `components/ReminderOverlay.ts` with **Okay** and **Remind Me** recurring active-tab reminders and reload recovery.
- [x] **Phase 6 — YouTube Special Functionality:** Modular classifier interface (`utils/youtubeClassifier.ts`, `services/youtubeService.ts`), Shorts/feed handling, SPA navigation, educational pause/resume, configurable uncertain fallback, and YouTube-only playback lock on expiry.
- [x] **Phase 7 — Quality Assurance:** Permission audit, zero-external-network scan, `sender.id` validation, capturing `play` lock for dynamic YouTube videos, double-click snooze guard, inline error handling, `"test"` script.
- [x] **Phase 8 — Production Audit & Release Prep (v1.0.0):**
  - Fixed 6 code bugs found in full source audit (timeout race condition, safety alarm reset bug, `"react"`/`"reacts"` word-boundary bug, stale YouTube `<head>` meta tags on SPA navigation, `startTimer` bounds/zero-ms guard, expired-session `handleYouTubeContentState` short-circuit).
  - Expanded unit test suite to **24 tests** across 5 suites.
  - Prepared repository for public GitHub distribution: untracked machine-specific `.npmrc`, updated `.gitignore`, replaced `CHROME_WEB_STORE.md` with [`RELEASE_GUIDE.md`](./RELEASE_GUIDE.md), updated [`README.md`](./README.md), [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md), and [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md).

---

## Implemented Features

- **Block Sites:** Root + subdomain blocking via `declarativeNetRequest`, immediate open-tab redirect, custom blocked page with Go Back button, unblock from popup or blocked page, restart persistence, priority over Focus Mode.
- **Focus Mode:** Independent per-tab timers, any positive duration & reminder interval, custom message, pause/resume on tab switch / window focus loss / page hidden, SW suspension recovery, tab-close deletion, no auto-restart on reopen.
- **Recurring Reminders:** Shadow-DOM center-screen modal, **Okay** ends session, **Remind Me** repeats indefinitely using active-tab time, popup actions while expired, reload recovery.
- **YouTube Smart Handling:** Local weighted keyword classifier (pluggable interface), separate Shorts & browsing feed handling, educational pause/resume, configurable uncertain fallback (`count` / `pause`), YouTube-only auto-pause & playback lock while overlay is open.
- **Privacy & Security:** 100% local `chrome.storage.local`, zero external network calls, minimal MV3 permissions, validated internal extension messaging.

---

## Automated Tests (Verified)

| Suite | File | Tests | Result |
| --- | --- | --- | --- |
| Domain utils | `tests/domainUtils.test.ts` | 5 | Pass |
| Timer state machine & live countdown | `tests/timerState.test.ts` | 15 | Pass |
| YouTube classifier | `tests/youtubeClassifier.test.ts` | 9 | Pass |
| **Total** | **`npm test`** | **29** | **29/29 Pass** |

Also verified: `npm run compile` (0 errors), `npm run build` (`.output/chrome-mv3/`, `348.65 kB`), and `npm run zip` (`.output/focuson-1.0.0-chrome.zip`, `107.35 kB` with `manifest.json` at ZIP root).

---

## Manual Testing (Not Yet Completed)

These require testing in a live Google Chrome browser (see Section 8 of [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md)):

- [ ] Website blocking (root + subdomains + unrelated domain non-match)
- [ ] Website unblocking (from popup and from blocked page)
- [ ] Chrome restart persistence for blocked rules
- [ ] Per-tab timer isolation, pause/resume, tab close cleanup, no auto-restart
- [ ] Center-screen reminder overlay (`Okay`, `Remind Me`, reload recovery, `scripting` fallback)
- [ ] YouTube educational pause, SPA transitions, Shorts, uncertain fallback, video auto-pause/unlock
- [ ] Service worker suspension and `chrome.alarms` recovery

---

## Known Limitations

- Wall-clock timer timestamps count OS sleep / forced browser exit gaps if focus-loss or tab-close events never fired.
- Local keyword classifier is heuristic-based (not semantic AI) and ignores stale `<head>` tags during YouTube SPA navigation.
- Navigating a timed tab to internal `chrome://` / `about:` pages leaves the session attached until you switch tabs, close the tab, or stop it from the popup.

---

## Future Improvements

- Optional user-configured external/AI classifier plugged into `setYouTubeClassifier` (`services/youtubeService.ts`).
- Keyboard focus trapping inside `components/ReminderOverlay.ts`.
- Editable YouTube keyword lists inside Settings.
- Automated end-to-end Chromium tests (e.g., Playwright).
- Optional repository `LICENSE` file if you choose to license it openly.
- Optional additional screenshots (e.g., Settings panel, custom blocked page, and YouTube educational pause).

---

## Next Steps

1. Complete the manual Chrome testing checklist in [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md).
2. Follow [`RELEASE_GUIDE.md`](./RELEASE_GUIDE.md) to commit any remaining changes, push to GitHub, create tag `v1.0.0`, and attach `.output/focuson-1.0.0-chrome.zip` to the GitHub Release.
