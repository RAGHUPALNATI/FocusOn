# FocusGuard — Development Progress

All source code, dependencies, npm cache (`.npm-cache/`), icons, and build outputs live strictly inside `D:\FocusOn`.

## Current Development Phase

**Phase 4 — Focus Mode (Complete)**

## Completed Phases

- [x] **Phase 1 — Project initialization**
  - WXT (`0.21.5`), React (`19.3.1`), TypeScript (`5.9.3`), Tailwind CSS v4 (`4.3.5`), `lucide-react` (`1.94.0`), Manifest V3, icons, local npm cache.
- [x] **Phase 2 — Popup UI**
  - Complete white-and-violet `380px` popup UI (`BlockSites`, `FocusMode`, `TimerInput`, `SettingsPanel`), `storageService.ts`, `tabService.ts`.
- [x] **Phase 3 — Block Sites**
  - `services/blockingService.ts` using Chrome `declarativeNetRequest` dynamic rules (`requestDomains`), startup/install/storage sync, custom `blocked.html` page, smart unblock from blocked page, `tests/domainUtils.test.ts` (5/5 passing).
- [x] **Phase 4 — Focus Mode (Per-Tab Timer Engine)**
  - Created pure timestamp-based state machine in `utils/timerState.ts` supporting `focus`, `reminder_wait`, and `reminder_due` phases plus multi-reason pause tracking (`tab_inactive`, `window_unfocused`, `page_hidden`, `youtube_educational`).
  - Created `services/timerService.ts` managing per-tab `FocusSession` objects keyed strictly by `tabId` in `chrome.storage.local`.
  - Wired `chrome.tabs.onActivated`, `chrome.tabs.onRemoved`, `chrome.tabs.onUpdated`, `chrome.windows.onFocusChanged`, `chrome.alarms.onAlarm`, and content-script `PAGE_VISIBILITY` reporting.
  - Uses dual wakeup (`chrome.alarms` for MV3 service worker suspension recovery + short in-memory `setTimeout` for sub-minute exactness while awake) and flushes elapsed time on every event.
  - Enforces Block Sites priority (prevents starting on blocked sites and deletes active sessions if a domain becomes blocked or tab navigates to one).
  - Prevents duplicate sessions on the same tab; deletes sessions immediately on tab close; never auto-restarts on reopen.
  - Connected `FocusMode.tsx` and `App.tsx` to live background state with smooth `250ms` display interpolation and pause-reason badges.
  - Added automated unit tests in `tests/timerState.test.ts` (6/6 passing).

## Features Implemented

- Independent per-tab Focus Mode timers (other tabs never inherit).
- Pause/resume on tab switch, window focus loss, and page hidden state.
- Timestamp-based countdown surviving popup close and MV3 service worker suspension.
- Tab-close session deletion and no auto-restart when reopening a website.
- Block Sites priority over Focus Mode.
- Live countdown display and clear pause-reason badge inside the popup.
- All Phase 1–3 features.

## Features Not Yet Implemented

- Phase 5: Center-screen `components/ReminderOverlay.tsx` (Shadow DOM isolated so host site CSS never breaks it) with `Okay` and `Remind Me` recurring active-tab reminders, injected reliably into the active tab (including already-open tabs via `chrome.scripting` fallback).
- Phase 6: `services/youtubeService.ts` metadata extraction, configurable keyword classifier, SPA navigation & Shorts handling, educational pause/resume, and automatic video pause on timer expiry.
- Phase 7: Full QA, edge-case testing, permission audit, and performance checks.
- Phase 8: Production ZIP package, Chrome Web Store copy, screenshots, and publishing docs.

## Files Created or Modified

- `utils/timerState.ts` (new)
- `services/timerService.ts` (new)
- `tests/timerState.test.ts` (new)
- `types/index.ts` (added `SessionPhase`, `StartTimerPayload`, timer messages)
- `services/storageService.ts` (added `focusSessions` storage helpers)
- `entrypoints/content.ts` (reports `PAGE_VISIBILITY` via `visibilitychange`)
- `entrypoints/background.ts` (wired tab/window/alarm/timer listeners with separate serialized queues)
- `components/FocusMode.tsx` (live interpolated countdown, pause-reason pill, error handling)
- `entrypoints/popup/App.tsx` (connected `TIMER_GET`, `TIMER_START`, `TIMER_STOP`, 1s sync)
- `DEVELOPMENT_PROGRESS.md` (updated)

## Tests Performed

- `npm run compile` (`tsc --noEmit`) — passed with 0 errors.
- `npm run build` (`wxt build`) — succeeded in 2.411 s (`.output/chrome-mv3/`, total size `320.37 kB`).
- `node --test tests/domainUtils.test.ts tests/timerState.test.ts` — 11/11 tests passed across 4 suites.

## Known Bugs

- None in Phase 4. (On expiry, the session transitions to `Time's up` / `reminder_due` in the popup; the center-screen webpage reminder modal arrives in Phase 5.)

## Exact Next Steps

1. Start **Phase 5 — Reminder System**:
   - Create `components/ReminderOverlay.tsx` (isolated in a Shadow DOM container on the webpage with white/violet styling, heading `"Hey! Your time is up."`, custom user message, **Okay** button, and **Remind Me** button).
   - Add `REMINDER_OKAY`, `REMINDER_SNOOZE`, `REMINDER_SHOW`, and `REMINDER_HIDE` messages.
   - Hook `registerOnReminderDue` in `entrypoints/background.ts` to push the overlay to the target tab (re-injecting content script via `chrome.scripting` if needed on tabs opened before reload) and re-sync when switching back to a `reminder_due` tab.
   - Ensure **Okay** deletes the session and stops all future reminders; **Remind Me** transitions to `reminder_wait` using active-tab time and repeats indefinitely until **Okay** or deactivation.
