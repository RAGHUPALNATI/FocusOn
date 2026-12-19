# FocusOn v1.0.0 — Production-Readiness Audit

**Date:** December 19, 2026  
**Repository:** `https://github.com/RAGHUPALNATI/FocusOn`  
**Distribution Target:** Public GitHub Release (manual unpacked Chrome installation — **not** Chrome Web Store)  
**Scope:** Line-by-line review of all source files, configuration files, manifest output, `.gitignore`, documentation, ZIP package, and automated unit test suite.

> **Testing Boundary:** Automated checks verify **TypeScript compilation**, **Node built-in unit tests**, **production Vite/WXT build**, **ZIP packaging**, and **ZIP contents**. **Live Chrome integration behaviour** (`declarativeNetRequest` redirects, alarm wakeups after OS/SW suspension, Shadow-DOM rendering on real sites, YouTube SPA timing, playback lock, and Chrome restart persistence) has **NOT** been tested automatically and must be verified manually using Section 8 below.

---

## 1. Overall Assessment

FocusOn v1.0.0 has a clean, minimal Manifest V3 architecture with strict TypeScript, clear separation between pure state/logic utilities and Chrome API services, zero external network calls, and minimal required permissions.

Across the full audit and GitHub release preparation:
- Fixed **7 code bugs** (see Section 2 below, including the live countdown/popup-focus fix).
- **1 repository packaging/hygiene bug** was fixed: `.npmrc` (containing a hardcoded local Windows cache path) was tracked in Git and has now been untracked and added to `.gitignore` (kept locally on disk only).
- **Documentation drift** was fixed: updated test counts, removed Chrome Web Store submission docs (`CHROME_WEB_STORE.md`), and removed machine-specific paths for public GitHub distribution (`RELEASE_GUIDE.md`).
- Automated unit test coverage stands at **29/29 passing tests** across 5 suites.

---

## 2. Bugs Fixed

### High-Priority Fixes

1. **`activeExpiryTimeout` bypassed the serialized `timerChain` queue (Race Condition)**
   - **Location:** `services/timerService.ts` (`syncNextWakeup`) & `entrypoints/background.ts`
   - **Issue:** Local sub-minute `setTimeout` invoked `reconcileAllSessions()` directly outside `enqueueTimer(...)`, risking read-modify-write collisions with `TIMER_STOP`, `REMINDER_SNOOZE`, `tabs.onActivated`, `PAGE_VISIBILITY`, or `YOUTUBE_CONTENT_STATE`.
   - **Fix:** Added `registerExpiryRunner()` and routed timeout reconciliations through `enqueueTimer(...)`.

2. **Recurring safety alarm was postponed indefinitely during active browsing**
   - **Location:** `services/timerService.ts` (`syncNextWakeup`)
   - **Issue:** Calling `chrome.alarms.create(ALARM_SAFETY_TICK, { periodInMinutes: 0.5 })` on every event reset the 30-second countdown back to zero on every tab switch, focus change, visibility event, or YouTube update.
   - **Fix:** Check `await chrome.alarms.get(ALARM_SAFETY_TICK)` and only create the periodic alarm if it does not already exist.

### Medium-Priority Fixes

3. **Single-word YouTube keyword matching caused false educational scores**
   - **Location:** `utils/youtubeClassifier.ts` (`countKeywordHits`)
   - **Issue:** Word-boundary regexes only applied to keywords of length `<= 4`, so `"react"` (5 chars) matched `"reacts"`/`"reaction"` via `.includes()`.
   - **Fix:** Applied `\b...\b` matching to all single alphanumeric keywords (`^[a-z0-9]+$`), keeping `.includes()` for phrases and punctuated terms (`"c++"`, `"node.js"`). Added regression test.

4. **Stale `<head>` meta and JSON-LD tags during YouTube SPA navigation**
   - **Location:** `services/youtubeService.ts` (`extractYouTubeMetadata`)
   - **Issue:** During SPA navigation, `<meta itemprop="genre">`, `og:title`, `og:description`, and JSON-LD can retain values from the previous video.
   - **Fix:** Only read `<head>` meta tags and JSON-LD when `meta[property="og:url"]` resolves to the same `videoId` as `window.location.href`.

5. **Background `startTimer` lacked upper bounds and zero-ms rounding guard**
   - **Location:** `services/timerService.ts` (`startTimer`)
   - **Issue:** Only the popup UI enforced `<= 10080` / `<= 1440` min, and tiny positive decimals (e.g. `0.000001`) could round to `durationMs === 0`.
   - **Fix:** Enforced the same bounds and `durationMs > 0` / `reminderIntervalMs > 0` validation in `startTimer`.

6. **Expired reminders could receive stale `youtube_educational` pause reasons & redundant writes**
   - **Location:** `services/timerService.ts` (`handleYouTubeContentState`)
   - **Issue:** Delayed metadata hydration after `reminder_due` still mutated `pauseReasons` and rewrote storage/alarms even when nothing changed.
   - **Fix:** Return early when `session.phase === 'reminder_due'` and skip writes/alarm sync when neither `result.changed` nor `youtubeMeta` changed.

### Live Countdown & Popup Focus Fix

7. **Popup countdown failed to visibly tick continuously while open**
   - **Locations:** `services/timerService.ts`, `utils/timerState.ts`, `entrypoints/background.ts`, `entrypoints/popup/App.tsx`, `components/FocusMode.tsx`
   - **Root causes identified:**
     1. *Polling + interval reset loop:* `App.tsx` previously polled `TIMER_GET` every second, triggering `reconcileAllSessions()` storage writes and alarm resets while updating `session.lastTickAt`, which tore down and restarted `FocusMode.tsx`'s `250ms` `useEffect` interval every second.
     2. *Windows Chrome popup focus quirk:* Opening the extension popup on Windows Chrome can report the host browser window as `focused: false` (or emit `windows.onFocusChanged(WINDOW_ID_NONE)`), causing `startTimer()` or `syncFocusFlags()` to add `'window_unfocused'` and freeze the countdown while the popup is open.
     3. *Stale `chrome-mv3-dev` folder:* An earlier `npm run dev` daemon remained running with an older build (`22:44`), which would show stale behaviour if loaded. (Stopped during this pass.)
   - **Fixes applied:**
     - `getSessionForTab()` performs non-mutating reads unless expiry or `lastTickAt` self-heal is needed.
     - `App.tsx` subscribes to `chrome.storage.onChanged` for `fg_focus_sessions`, memoizes `handleCountdownElapsed` with `useCallback`, and cleans up notice timeouts on unmount.
     - `App.tsx` connects a lightweight `focuson-popup` runtime port reporting its `tabId`; `background.ts` + `timerService.ts` use `isWindowEffectivelyFocused()` (and `invokedFromPopup` on `TIMER_START`) so the popup's own active tab stays running while the popup is open, and immediately re-syncs real OS window focus on `port.onDisconnect`.
     - `FocusMode.tsx` uses a `tickerIntervalRef` duplicate-interval guard, removes `lastTickAt` from interval dependencies, refreshes `now` immediately on activation, derives everything from `getCountdownView()`, and smooths the progress bar.
     - Also added defensive `typeof message.domain === 'string'` checks in `background.ts` and unmount timeout cleanup in `SettingsPanel.tsx`.

### Repository Hygiene Fix

8. **Machine-specific `.npmrc` committed to Git**
   - **Location:** `.npmrc`, `.gitignore`
   - **Issue:** `.npmrc` contained `cache=D:\FocusOn\.npm-cache`, which breaks or pollutes installs for anyone cloning the repo on another machine/OS.
   - **Fix:** Added `.npmrc` (along with `*.zip` and `.chrome-dev-profile/`) to `.gitignore` and untracked `.npmrc` via `git rm --cached .npmrc`.

---

## 3. Remaining Known Limitations & Low-Priority Items

### Known Limitations
- **OS sleep / forced browser exit:** Timers compute elapsed active time using wall-clock timestamps (`now - lastTickAt`). Time elapsed during OS sleep or abrupt Chrome exit without focus-loss/tab-close events is subtracted when Chrome wakes or restarts.
- **Internal browser pages during an active session:** Navigating a timed tab directly to `chrome://` or `about:` pages leaves the session attached to the previous domain until you switch tabs, close the tab, or stop it from the popup (overlays cannot render on internal pages).
- **YouTube SPA category fallback:** Skipping stale `<head>` tags means classification relies on title, description, and channel name during SPA transitions until a hard reload updates `<head>`.
- **Heuristic keyword classifier:** Classification is local keyword scoring, not semantic AI understanding.

### Low-Priority Improvements
- Deduplicate redundant `syncBlockingRules` call triggered by `chrome.storage.onChanged` right after `BLOCK_ADD`/`BLOCK_REMOVE` (already serialized and idempotent, harmless today).
- Clear UI `setTimeout` handles on unmount in `SettingsPanel.tsx` and `App.tsx`.
- Add `Tab`/`Shift+Tab` keyboard focus trapping inside `ReminderOverlay.ts`.
- Add explicit `typeof === 'string'` guards before calling `normalizeDomain` in `addBlockedSite`/`removeBlockedSite`.
- Reject `foo.localhost` in `isValidHostname` if desired.
- Add Playwright/Chromium end-to-end tests in the future to automate real browser integration checks.

---

## 4. Security & Privacy Review

- **Manifest V3 compliance:** Valid `manifest_version: 3`, background `service_worker`, no remote code, no `eval`, no inline scripts in HTML entrypoints.
- **XSS safety:**
  - `ReminderOverlay.ts` renders user reminder messages and domains via `textContent` (its only `innerHTML` is a static hardcoded SVG bell icon).
  - `BlockedPage.tsx` renders `blockedDomain` via React JSX escaping (no `href`, no `dangerouslySetInnerHTML`).
  - `removeBlockedSite` validates query-param domains via `normalizeDomain()` before navigating to `https://${normalized}`.
- **Message origin validation:** `background.ts` enforces `sender.id === chrome.runtime.id` and `typeof message.type === 'string'`.
- **Network & secrets scan:** Zero `fetch(`, `XMLHttpRequest`, `sendBeacon`, or `WebSocket` calls; zero hardcoded API keys, tokens, credentials, or `.env` files.
- **Storage:** Strictly local via `chrome.storage.local` (`fg_blocked_sites`, `fg_preferences`, `fg_focus_sessions`).

---

## 5. Permission Review

| Permission | Required? | Why It Is Necessary |
| --- | --- | --- |
| `storage` | Yes | Persists blocked domains, user preferences, and active per-tab timer state in `chrome.storage.local`. |
| `tabs` | Yes | Reads active tab domain for popup status, pauses/resumes timers on tab switch, deletes sessions on tab close, and redirects open tabs when blocked. |
| `declarativeNetRequest` | Yes | Applies dynamic blocking rules and redirects `main_frame` navigations to `blocked.html`. |
| `alarms` | Yes | Wakes the MV3 service worker reliably to expire timers and recurring reminders after suspension. |
| `scripting` | Yes | Injects FocusOn's content script into pre-existing tabs when a reminder fires or YouTube classification is requested right after install/reload. |
| `<all_urls>` host permission | Yes | Needed for `declarativeNetRequest` redirects to `blocked.html` on any user-chosen domain and for rendering the Focus Mode reminder overlay on any website tab where a timer is started. |

No unnecessary permissions (`history`, `bookmarks`, `cookies`, `downloads`, `identity`, `webNavigation`) are requested.

---

## 6. Test Coverage Summary

### Covered by Automated Unit Tests (`29/29` passing)
- `utils/domainUtils.ts` (`tests/domainUtils.test.ts`, 5 tests): normalization, `www.` stripping, ports, trailing dots, `user:pass@`, internal schemes, invalid hostnames, root/subdomain matching, unrelated domain rejection.
- `utils/timerState.ts` (`tests/timerState.test.ts`, 15 tests): advancement, pause/resume freezing, multi-reason pauses, expiry, active-tab `reminder_wait`, recurring `snoozeSession`, display interpolation, backward clock jump, null `lastTickAt` self-heal, paused snooze preservation, `setPauseReason` idempotency, `formatDuration` (incl. `>1h`), second-by-second live countdown & reopen recovery (`05:00 → 04:59 → 04:58 → 04:57`, `04:30`), snoozed progress, and `isWindowEffectivelyFocused`.
- `utils/youtubeClassifier.ts` (`tests/youtubeClassifier.test.ts`, 9 tests): educational/recreational classification, description/category weighting, Shorts, browse feed, uncertain fallback, watch/live/shorts URL parsing, `isYouTubeHost` spoof rejection, `"reacts to"` vs `"React"` regression, custom config.

### NOT Covered by Automated Tests
- Real Chrome `declarativeNetRequest` rule creation and redirects (`services/blockingService.ts`).
- Real Chrome service worker termination, `chrome.alarms` recovery, tab/window events, and `chrome.scripting` injection (`services/timerService.ts`).
- Live YouTube DOM selectors, SPA event timing, and `<video>` playback lock (`services/youtubeService.ts`).
- Real Shadow-DOM rendering over arbitrary host site CSS (`components/ReminderOverlay.ts`).
- Interactive popup React rendering (`App.tsx`, `BlockSites.tsx`, `FocusMode.tsx`, `SettingsPanel.tsx`).

---

## 7. Automated Build & Verification Results

*(Updated after final verification run — see Section 7 table below.)*

| Check | Command | Result |
| --- | --- | --- |
| TypeScript check | `npm run compile` | **PASS** (0 errors) |
| Unit tests | `npm test` | **PASS** (29/29 tests, 5 suites) |
| Production build | `npm run build` | **PASS** (`.output/chrome-mv3/`, `348.65 kB`) |
| Release ZIP | `npm run zip` | **PASS** (`.output/focuson-1.0.0-chrome.zip`, `107.35 kB`) |
| ZIP extraction & manifest check | `Expand-Archive` + JSON/file checks | **PASS** (`manifest.json` at ZIP root, version `1.0.0`, MV3, all referenced assets exist) |

---

## 8. Final Manual Chrome Testing Checklist

Extract `.output/focuson-1.0.0-chrome.zip` into a clean folder and load it via `chrome://extensions/` → **Developer mode** → **Load unpacked** (confirm name **`FocusOn`**, version **`1.0.0`**, zero errors).

### A. Website Blocking & Unblocking
- [ ] Block the active tab (e.g., `example.com`) → confirm immediate redirect to `This website is blocked.` showing `example.com`.
- [ ] Open `www.` and another subdomain of a blocked site → confirm both redirect.
- [ ] Open an unrelated domain containing the blocked name → confirm it is NOT blocked.
- [ ] Click **Go back to previous page** (both from prior history and in a fresh tab).
- [ ] Open FocusOn popup on the blocked page → click **Unblock** → confirm navigation returns to the site.
- [ ] Add invalid domains (`chrome://extensions`, `not a domain`, `127.0.0.1`) and a duplicate → confirm inline errors.
- [ ] Verify **Focus Mode** disables **Start Timer** on a blocked site.

### B. Chrome Restart Persistence
- [ ] Block a site, completely quit and restart Chrome, then visit that site → confirm it stays blocked.

### C. Tab Isolation & Timer Pause/Resume
- [ ] Start a `0.5` min (30s) timer on Tab A only; open Tab B and Tab C → confirm neither inherits Tab A's timer.
- [ ] Close and reopen the popup on Tab A → confirm countdown continues accurately.
- [ ] Switch to Tab B for 15s, return to Tab A → confirm remaining time paused while away and resumed on return.
- [ ] Switch OS focus to another app for 10s, return → confirm `Paused · Window unfocused`.
- [ ] Minimize and restore Chrome → confirm pause and resume.
- [ ] Close Tab A and reopen the same site → confirm no timer auto-restarts.
- [ ] Block a site that has an active timer → confirm timer stops and overlay hides immediately.

### D. Recurring Reminder Overlay
- [ ] Start a `0.15` min (~9s) timer with `0.15` min (~9s) reminder interval and a custom message.
- [ ] Confirm centered white/violet **FocusOn** overlay appears with `"Hey! Your time is up."`, custom message, **Remind Me**, and **Okay**.
- [ ] Reload the tab while the overlay is visible → confirm it re-appears.
- [ ] Click **Remind Me**, switch tabs briefly (confirm interval pauses), switch back → confirm overlay repeats after active time expires.
- [ ] Click **Okay** → confirm session ends and no more reminders appear.
- [ ] Test on a tab opened **before** reloading FocusOn (verifies `chrome.scripting` fallback).

### E. YouTube Classification & Playback Control
- [ ] Open an educational video (e.g., Spring Boot / DSA tutorial) and start a timer → confirm green **`Educational`** badge and paused countdown.
- [ ] Navigate via YouTube's sidebar (SPA, no reload) to a comedy/gaming video → confirm timer resumes without resetting.
- [ ] Open a YouTube Shorts video (`/shorts/...`) → confirm it counts as recreational (`YouTube Shorts`).
- [ ] Test uncertain video fallback (`Count time` vs `Pause timer`) in Settings → confirm active YouTube session updates immediately.
- [ ] Let the timer expire on a recreational YouTube video → confirm video auto-pauses and stays paused while overlay is open, then can resume after **Okay** or **Remind Me**.
- [ ] Navigate that YouTube tab to a non-YouTube site → confirm `Educational` pause clears and non-YouTube video playback is untouched.

### F. Service Worker Suspension Recovery
- [ ] Start a `2` min timer on an active tab.
- [ ] Stop the FocusOn service worker via `chrome://serviceworker-internals` (or let Chrome suspend it after closing DevTools) while keeping the tab active.
- [ ] Confirm the timer expires and displays the reminder overlay.

---

## 9. Remaining Risks & Release Decision

- **Automated code, build, security, and ZIP checks:** Clean.
- **Unverified risk:** Real Chrome runtime integration tests in Section 8 have not yet been executed manually in this environment.
- **Recommendation:** **READY AFTER MANUAL TESTING** — complete Section 8 in Chrome, then follow [`RELEASE_GUIDE.md`](./RELEASE_GUIDE.md) to publish `v1.0.0` on GitHub Releases.
