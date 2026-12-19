# FocusGuard — Development Progress

All source code, dependencies, npm cache (`.npm-cache/`), icons, and build outputs live strictly inside `D:\FocusOn`.

## Current Development Phase

**Phase 2 — Popup UI (Complete)**

## Completed Phases

- [x] **Phase 1 — Project initialization**
  - WXT (`0.21.5`), React (`19.3.1`), TypeScript (`5.9.3`), Tailwind CSS v4 (`4.3.5`), `lucide-react` (`1.94.0`).
  - Manifest V3 configured in `wxt.config.ts`, icons generated in `public/icon/`, local npm cache in `D:\FocusOn\.npm-cache`.
- [x] **Phase 2 — Popup UI**
  - Implemented clean white-and-violet `380px` popup UI with zero dashboard/extra pages.
  - Created `components/BlockSites.tsx` with active-tab status card, quick Block/Unblock button, manual domain entry with validation, and scrollable blocked sites list.
  - Created `components/FocusMode.tsx` with active-tab domain card, `Smart YT` badge on YouTube, blocked-site priority enforcement, custom duration/interval/message form, and active session countdown view.
  - Created `components/TimerInput.tsx` reusable numeric input accepting any positive number of minutes (including decimals for short testing) with spinner removal and validation states.
  - Created `components/SettingsPanel.tsx` inline inside the popup for default duration, reminder interval, message, and YouTube uncertain-classification fallback (`Count time` / `Pause timer`).
  - Created `services/storageService.ts` and `services/tabService.ts` so UI persists real data to `chrome.storage.local` and reads the live active tab via `chrome.tabs`.

## Features Implemented

- Live active tab detection (distinguishes regular sites, YouTube, and protected browser/system pages).
- White-and-violet design system across all popup views (no bright blue primary UI).
- Persistent blocked domain list and user preferences in `chrome.storage.local`.
- Domain input validation and duplicate detection using `utils/domainUtils.ts`.
- Block Sites priority guard in Focus Mode UI (disables timer start when current site is blocked).
- Custom positive-minute inputs with inline error messages (no restricted presets).
- Inline Settings panel with saved confirmation badge.

## Features Not Yet Implemented

- Phase 3: `services/blockingService.ts`, Chrome `declarativeNetRequest` dynamic rules sync (root + subdomains without false positives), Chrome startup restoration, and full custom blocked page with domain display & Go Back button.
- Phase 4: `services/timerService.ts` per-tab timer engine, active-tab/window-focus/page-visibility pause & resume, service worker suspension recovery via `chrome.alarms`, tab-close cleanup, and live popup countdown sync.
- Phase 5: Center-screen `components/ReminderOverlay.tsx` with `Okay` and `Remind Me` recurring active-tab reminders.
- Phase 6: `services/youtubeService.ts` metadata extraction, configurable keyword classifier, SPA navigation & Shorts handling, educational pause/resume, and automatic video pause on timer expiry.
- Phase 7: Full QA, edge-case testing, permission audit, and performance checks.
- Phase 8: Production ZIP package, Chrome Web Store copy, screenshots, and publishing docs.

## Files Created or Modified

- `services/storageService.ts` (new)
- `services/tabService.ts` (new)
- `components/TimerInput.tsx` (new)
- `components/BlockSites.tsx` (new)
- `components/FocusMode.tsx` (new)
- `components/SettingsPanel.tsx` (new)
- `entrypoints/popup/style.css` (updated)
- `entrypoints/popup/App.tsx` (updated)
- `DEVELOPMENT_PROGRESS.md` (updated)

## Tests Performed

- Ran `npm run compile` (`tsc --noEmit`) — passed with 0 errors.
- Ran `npm run build` (`wxt build`) — produced `.output/chrome-mv3/` (`280.07 kB` total, built in 2.448 s).

## Known Bugs

- None in Phase 2. Note: Block Sites saves to `chrome.storage.local` only until Phase 3 wires `declarativeNetRequest`, and Focus Mode Start Timer shows a Phase 4 connection notice until the background timer engine is implemented.

## Exact Next Steps

1. Start **Phase 3 — Block Sites**:
   - Create `services/blockingService.ts` using Chrome `declarativeNetRequest.updateDynamicRules` with domain-anchored `requestDomains` (blocking root + subdomains without matching `example.com.other.org`) redirecting `main_frame` requests to `blocked.html?domain=<domain>`.
   - Hook `blockingService.ts` into `entrypoints/background.ts` on install, startup, and storage changes / messages so rules stay synchronized across restarts.
   - Upgrade `entrypoints/blocked/` into the clean white/violet custom blocked page showing the FocusGuard logo, shield/lock icon, heading, subheading, blocked domain, and a safe Go Back button.
   - Connect `BlockSites.tsx` actions in `App.tsx` to immediately sync dynamic rules and test against all domain edge cases.
