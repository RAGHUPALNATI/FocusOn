# FocusOn — Development Progress

All source code, dependencies, npm cache (`.npm-cache/`), icons, and build outputs live strictly inside `D:\FocusOn`.

## Current Development Phase

**Phase 5 — Reminder System & FocusOn Rename (Complete)**

## Completed Phases

- [x] **Phase 1 — Project initialization**
  - WXT (`0.21.5`), React (`19.3.1`), TypeScript (`5.9.3`), Tailwind CSS v4 (`4.3.5`), `lucide-react` (`1.94.0`), Manifest V3, icons, local npm cache.
- [x] **Phase 2 — Popup UI**
  - White-and-violet `380px` popup UI (`BlockSites`, `FocusMode`, `TimerInput`, `SettingsPanel`), `storageService.ts`, `tabService.ts`.
- [x] **Phase 3 — Block Sites**
  - `services/blockingService.ts` using Chrome `declarativeNetRequest` dynamic rules (`requestDomains`), startup/install/storage sync, custom `blocked.html` page, smart unblock from blocked page, `tests/domainUtils.test.ts` (5/5 passing).
- [x] **Phase 4 — Focus Mode (Per-Tab Timer Engine)**
  - Pure timestamp-based state machine (`utils/timerState.ts`) and per-tab `services/timerService.ts` with tab/window/visibility pause & resume, SW suspension recovery via `chrome.alarms`, tab-close cleanup, and live popup countdown.
- [x] **Phase 5 — Reminder System & Rename to FocusOn**
  - Renamed all project references from `FocusGuard` / `focusguard` to **`FocusOn`** / **`focuson`** (`package.json`, `package-lock.json`, `wxt.config.ts`, popup UI, blocked page, logs, comments, titles).
  - Created Shadow-DOM-isolated center-screen reminder modal (`components/ReminderOverlay.ts`) — zero host-CSS leakage, XSS-safe `textContent` rendering, accessible dialog focus, FocusOn white-and-violet theme, **Okay** and **Remind Me** buttons (content script total size only `9.37 kB`).
  - Added `snoozeSession` in `utils/timerState.ts` and `acknowledgeReminder`, `snoozeReminder`, `registerOnReminderDue`, `registerOnReminderHide`, and `sendOverlayMessage` (with `chrome.scripting` fallback for pre-existing tabs) in `services/timerService.ts`.
  - Wired `REMINDER_OKAY`, `REMINDER_SNOOZE`, `REMINDER_SHOW`, `REMINDER_HIDE`, and `TIMER_GET_SELF` (re-displays due overlay if page reloads).
  - Added **Remind Me** and **Okay** buttons directly inside the popup `FocusMode` view when `Time's up` is active.
  - Added recurring snooze unit test in `tests/timerState.test.ts` (12/12 total passing).

## Features Implemented

- Consistent **FocusOn** branding across manifest, popup, blocked page, overlay, logs, and package metadata.
- Center-screen reminder overlay on expiry isolated via Shadow DOM.
- **Okay** dismisses overlay, ends session, and stops all future reminders.
- **Remind Me** dismisses overlay and repeats indefinitely after the configured reminder interval of **active-tab time**.
- Overlay automatically re-appears if the tab reloads while a reminder is due, and disappears immediately if stopped from the popup or if the site becomes blocked.
- All Phase 1–4 features.

## Features Not Yet Implemented

- Phase 6: `services/youtubeService.ts` metadata extraction, configurable keyword classifier (designed so an AI classifier can plug in later without secret keys in client code), SPA navigation & Shorts handling, educational pause/resume (`youtube_educational` pause reason already supported!), and automatic video pause on timer expiry.
- Phase 7: Full QA, edge-case testing, permission audit, and performance checks.
- Phase 8: Production ZIP package, Chrome Web Store copy, screenshots, and publishing docs.

## Files Created or Modified

- `components/ReminderOverlay.ts` (new)
- `types/index.ts` (added reminder & `TIMER_GET_SELF` messages)
- `utils/timerState.ts` (added `snoozeSession`)
- `services/timerService.ts` (reminder lifecycle, overlay dispatch + scripting fallback)
- `entrypoints/content.ts` (duplicate-injection guard, overlay presentation, reload recovery)
- `entrypoints/background.ts` (reminder listeners/handlers, FocusOn log branding)
- `components/FocusMode.tsx` (expired state `Remind Me` / `Okay` buttons)
- `entrypoints/popup/App.tsx` (reminder actions, FocusOn branding)
- `entrypoints/popup/index.html`, `entrypoints/blocked/index.html`, `entrypoints/blocked/BlockedPage.tsx` (FocusOn branding)
- `wxt.config.ts`, `package.json`, `package-lock.json`, `services/blockingService.ts`, `services/tabService.ts`, `utils/domainUtils.ts` (FocusOn rename)
- `tests/timerState.test.ts` (added recurring snooze test)
- `DEVELOPMENT_PROGRESS.md` (updated)

## Tests Performed

- Verified 0 remaining `FocusGuard` matches across source files.
- `npm run compile` (`tsc --noEmit`) — passed with 0 errors.
- `npm run build` (`wxt build`) — succeeded in 1.953 s (`.output/chrome-mv3/`, `335.37 kB` total, content script `9.37 kB`).
- `node --test tests/domainUtils.test.ts tests/timerState.test.ts` — 12/12 tests passed across 4 suites.

## Known Bugs

- None in Phase 5.

## Exact Next Steps

1. Start **Phase 6 — YouTube Special Functionality**:
   - Create `services/youtubeService.ts` with a modular `YouTubeClassifier` interface so an AI classifier can replace/extend the configurable keyword classifier in the future (no secret API keys in client code).
   - Extract video title, description, channel name, category metadata, and Shorts detection cleanly (handling YouTube SPA navigation via `yt-navigate-finish` + debounced fallback without heavy MutationObservers).
   - Report classification updates (`YOUTUBE_CONTENT_STATE`) to background so educational videos toggle the `youtube_educational` pause reason cleanly, preserving remaining time and respecting the user's uncertain-fallback preference (`Count time` / `Pause timer`).
   - Automatically pause `<video>` playback on YouTube when a recreational video hits timer expiry and keep it paused while the FocusOn reminder overlay is visible.
   - Add unit tests for the modular YouTube classifier (educational, recreational, Shorts, uncertain fallback).
