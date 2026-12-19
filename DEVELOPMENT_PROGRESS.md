# FocusGuard — Development Progress

All source code, dependencies, npm cache (`.npm-cache/`), icons, and build outputs live strictly inside `D:\FocusOn`.

## Current Development Phase

**Phase 3 — Block Sites (Complete)**

## Completed Phases

- [x] **Phase 1 — Project initialization**
  - WXT (`0.21.5`), React (`19.3.1`), TypeScript (`5.9.3`), Tailwind CSS v4 (`4.3.5`), `lucide-react` (`1.94.0`), Manifest V3, icons, local npm cache.
- [x] **Phase 2 — Popup UI**
  - Complete white-and-violet `380px` popup UI (`BlockSites`, `FocusMode`, `TimerInput`, `SettingsPanel`), `storageService.ts`, `tabService.ts`.
- [x] **Phase 3 — Block Sites**
  - Implemented `services/blockingService.ts` using Chrome `declarativeNetRequest.updateDynamicRules` with `requestDomains` (blocks root + all subdomains without false positives like `instagram.com.example.org`).
  - Unique rule IDs, deduplication, storage sanitization, and serialized single-writer queue inside `entrypoints/background.ts` to eliminate concurrent rule-sync race conditions.
  - Restores dynamic blocking rules automatically on service worker startup, `onInstalled`, `onStartup`, and `chrome.storage.onChanged`.
  - Immediately redirects matching open tabs to `blocked.html?domain=<domain>` when added, and navigates open blocked pages back to the site when unblocked.
  - Updated `services/tabService.ts` so opening the popup while on `blocked.html?domain=...` detects the blocked domain and lets the user unblock it directly.
  - Built custom white-and-violet React blocked page (`entrypoints/blocked/BlockedPage.tsx`) featuring the FocusGuard logo, shield icon, heading (`This website is blocked.`), subheading (`Stay focused. Get back to what matters.`), blocked domain badge, and safe **Go back to previous page** button.
  - Added typed runtime messaging (`ExtensionMessage`, `BlockingResponse`) in `types/index.ts`.
  - Added automated unit tests in `tests/domainUtils.test.ts` (5/5 passing via `node --test`).

## Features Implemented

- Real Chrome MV3 `declarativeNetRequest` dynamic blocking for root domains and subdomains.
- Custom blocked page redirect via `redirect.extensionPath` (never blocks FocusGuard internal pages).
- Unblocking directly from the popup even while viewing the blocked page.
- Automatic rule restoration after service worker restart or Chrome restart.
- Immediate redirect of matching open tabs when a domain is blocked.
- All Phase 1 & Phase 2 features.

## Features Not Yet Implemented

- Phase 4: `services/timerService.ts` per-tab timer engine, active-tab/window-focus/page-visibility pause & resume, service worker suspension recovery via `chrome.alarms`, tab-close cleanup, and live popup countdown sync.
- Phase 5: Center-screen `components/ReminderOverlay.tsx` with `Okay` and `Remind Me` recurring active-tab reminders.
- Phase 6: `services/youtubeService.ts` metadata extraction, configurable keyword classifier, SPA navigation & Shorts handling, educational pause/resume, and automatic video pause on timer expiry.
- Phase 7: Full QA, edge-case testing, permission audit, and performance checks.
- Phase 8: Production ZIP package, Chrome Web Store copy, screenshots, and publishing docs.

## Files Created or Modified

- `services/blockingService.ts` (new)
- `services/storageService.ts` (exported `STORAGE_KEYS`)
- `services/tabService.ts` (detects `blocked.html?domain=...`)
- `types/index.ts` (added `ExtensionMessage` and `BlockingResponse`)
- `entrypoints/background.ts` (serialized rule sync + message handler)
- `entrypoints/popup/App.tsx` (sends `BLOCK_ADD`/`BLOCK_REMOVE` messages to background)
- `entrypoints/blocked/index.html`, `main.tsx`, `style.css`, `BlockedPage.tsx` (full custom blocked page)
- `tests/domainUtils.test.ts` (new)
- `tsconfig.json` (excluded `tests` from extension compile)
- `DEVELOPMENT_PROGRESS.md` (updated)

## Tests Performed

- `npm run compile` (`tsc --noEmit`) — passed with 0 errors.
- `npm run build` (`wxt build`) — succeeded in 1.938 s (`.output/chrome-mv3/`, total size `310.37 kB`).
- `node --test tests/domainUtils.test.ts` — 5/5 tests passed across 3 suites (root, subdomain, unrelated domain rejection, invalid/internal scheme rejection).

## Known Bugs

- None in Phase 3. Manual verification in Chrome (actual navigation, subdomain redirect, restart persistence) is pending user check.

## Exact Next Steps

1. Start **Phase 4 — Focus Mode**:
   - Create `services/timerService.ts` managing independent per-tab `FocusSession` state stored in `chrome.storage.local` with timestamp-based active-tab elapsed tracking.
   - Track `chrome.tabs.onActivated`, `chrome.tabs.onRemoved`, `chrome.tabs.onUpdated`, `chrome.windows.onFocusChanged`, and content-script `visibilitychange` events to accurately pause/resume only the active tab's timer.
   - Use `chrome.alarms` + persisted `lastTickAt` to survive MV3 service worker suspension.
   - Prevent duplicate sessions on the same tab, enforce Block Sites priority, delete session on tab close, and never auto-restart when reopening a website.
   - Wire live countdown updates and `Start Timer` / `Deactivate Timer` in `entrypoints/popup/App.tsx`.
