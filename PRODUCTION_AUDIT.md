# FocusOn v1.0.0 — Production-Readiness Audit

**Date:** December 19, 2026  
**Scope:** Full line-by-line review of every source file, configuration file, manifest output, and unit test suite in `D:\FocusOn`.  
**Testing Boundary:** Automated checks run **TypeScript compilation**, **Node built-in unit tests**, **production Vite/WXT build**, and **ZIP packaging**. **Live Chrome integration behaviour (real `declarativeNetRequest` redirects, Chrome alarm wakeups after OS/SW sleep, DOM rendering on live sites, YouTube SPA navigation, and popup focus quirks) has NOT been executed automatically** and must be verified manually using the checklist below.

---

## 1. Overall Assessment

FocusOn v1.0.0 has a clean, minimal Manifest V3 architecture with strict TypeScript, clear separation between pure state/logic utilities and Chrome API services, zero external network calls, and minimal required permissions.

During the audit, **6 real bugs** (including 1 concurrency race condition, 1 Chrome alarm reset bug, 1 YouTube keyword false-positive bug, and 1 stale SPA metadata bug) were identified and fixed without adding features or changing UI design. Unit test coverage was expanded from **19** to **24** tests.

**After these fixes, the codebase passes all static/unit/build checks cleanly**, with one honest caveat before submitting to the Chrome Web Store: **manual end-to-end testing in Chrome has not yet been completed.**

---

## 2. Critical Bugs

**None found.** (No data-loss exploits, XSS vulnerabilities, infinite loops, or manifest-breaking MV3 errors.)

---

## 3. High-Priority Issues (All Fixed During Audit)

1. **`activeExpiryTimeout` bypassed the serialized `timerChain` queue (Race Condition)**
   - **Location:** `services/timerService.ts` (`syncNextWakeup`) & `entrypoints/background.ts`
   - **Problem:** When the local sub-minute `setTimeout` fired, it invoked `reconcileAllSessions()` directly outside `enqueueTimer(...)`. If it collided with `TIMER_STOP`, `REMINDER_SNOOZE`, `tabs.onActivated`, `PAGE_VISIBILITY`, or `YOUTUBE_CONTENT_STATE`, concurrent read-modify-write operations on `fg_focus_sessions` could overwrite fresh state, resurrect a deleted session, or fire a duplicate reminder.
   - **Fix:** Added `registerExpiryRunner()` in `services/timerService.ts` and registered it in `entrypoints/background.ts` so timeout-triggered reconciliations run inside `enqueueTimer(...)`.

2. **Recurring safety alarm was postponed indefinitely on frequent activity**
   - **Location:** `services/timerService.ts` (`syncNextWakeup`)
   - **Problem:** Every call to `syncNextWakeup()` (triggered on every tab switch, window focus change, visibility event, and YouTube classification update) called `chrome.alarms.create(ALARM_SAFETY_TICK, { periodInMinutes: 0.5 })`, resetting the 30-second countdown back to zero every time. Under active browsing, `ALARM_SAFETY_TICK` could never fire to flush elapsed time.
   - **Fix:** Checked `await chrome.alarms.get(ALARM_SAFETY_TICK)` and only created the periodic alarm if it does not already exist.

---

## 4. Medium-Priority Issues

### Fixed During Audit

3. **Single-word keyword matching caused false educational scores (e.g., `"react"` matching `"reacts"` / `"reaction"`)**
   - **Location:** `utils/youtubeClassifier.ts` (`countKeywordHits`)
   - **Problem:** Word-boundary regexes were only applied to keywords with `length <= 4`. Because `"react"` is 5 characters, `.includes('react')` matched `"Reacts"` and `"reaction"`, neutralizing reaction videos (e.g., `"My Grandma Reacts to My New Haircut"` scored `0.0` / `uncertain` instead of `recreational`).
   - **Fix:** Applied word-boundary regex matching (`\b...\b`) to **all** single alphanumeric keywords (`^[a-z0-9]+$`), while preserving `.includes()` for multi-word phrases and punctuation terms like `"c++"` / `"node.js"`. Added regression test.

4. **Stale `<meta>` and JSON-LD head tags during YouTube SPA navigation**
   - **Location:** `services/youtubeService.ts` (`extractYouTubeMetadata`)
   - **Problem:** When navigating between YouTube videos without a full page reload, YouTube does not always refresh `<meta itemprop="genre">`, `<meta property="og:title">`, `<meta property="og:description">`, or JSON-LD `<script type="application/ld+json">`. A previous educational video's `"Education"` genre tag could falsely add `+2.0` to the next recreational video.
   - **Fix:** Only reads `<head>` meta tags and JSON-LD when `meta[property="og:url"]` resolves to the same `videoId` as `window.location.href`.

5. **Background `startTimer` lacked upper bounds and zero-ms rounding guard**
   - **Location:** `services/timerService.ts` (`startTimer`)
   - **Problem:** Only the popup UI enforced upper bounds (`10080` / `1440` min). Very small positive decimals (e.g. `0.000001` min) rounded to `durationMs === 0` via `Math.round(...)`.
   - **Fix:** Enforced the same bounds and `durationMs > 0` / `reminderIntervalMs > 0` checks inside `startTimer`.

6. **Expired reminders could receive stale `youtube_educational` pause reasons & redundant alarm writes**
   - **Location:** `services/timerService.ts` (`handleYouTubeContentState`)
   - **Problem:** Delayed YouTube metadata hydration after a timer had already reached `reminder_due` still mutated `pauseReasons` and always wrote storage + recreated alarms even when nothing changed.
   - **Fix:** Return early when `session.phase === 'reminder_due'` and skip storage/alarm writes when neither `result.changed` nor `youtubeMeta` changed.

### Known Limitations (Not Changed — Documented Intentionally)

7. **OS sleep / laptop lid close during an active session**
   - Because Chrome MV3 timers use wall-clock timestamps (`now - lastTickAt`), if the OS sleeps or exits forcefully without firing `windows.onFocusChanged` or `onRemoved`, the elapsed sleep gap will be subtracted on wake/restart. Left unchanged to avoid silently inventing an arbitrary cap that could drop legitimate elapsed time during normal service worker suspension.
8. **`handleTabUpdated` on navigation to internal `chrome://` / `about:` pages**
   - Navigating an active timed tab directly to `chrome://settings` leaves the session attached to the previous domain until the user switches tabs, closes the tab, or stops it. A reminder overlay cannot render on `chrome://` pages, though **Okay** / **Remind Me** still work inside the toolbar popup.
9. **Plural/singular double-counting in YouTube keyword lists**
   - Pairs such as `'meme'`/`'memes'`, `'prank'`/`'pranks'`, and `'algorithm'`/`'algorithms'` are both listed, though word-boundary matching now prevents cross-word matches (only exact matching forms hit). Does not break classification accuracy in practice; low risk.
10. **YouTube `category` fallback during SPA transitions**
    - Because fix #4 skips stale `<meta itemprop="genre">` during SPA transitions, classification relies on title, description, and channel name until a full load updates `<head>`. This is safer than using wrong metadata from the previous video.

---

## 5. Low-Priority Improvements

1. **Redundant rule sync on `BLOCK_ADD` / `BLOCK_REMOVE`:** `addBlockedSite`/`removeBlockedSite` calls `syncBlockingRules()` directly inside `ruleChain`, and the `saveBlockedSites()` write also triggers `chrome.storage.onChanged` -> `scheduleRuleSync()`. Because both serialize through `ruleChain` and sync is idempotent, it causes no bug—only one extra `getDynamicRules` + `updateDynamicRules` call.
2. **Uncleaned `setTimeout` handles on popup unmount:** `SettingsPanel.tsx:56` (`setSaved(false)`) and `App.tsx:106` (`flashNotice`). Harmless in React 19, easy future cleanup.
3. **Focus trapping inside `ReminderOverlay.ts`:** Initial focus moves cleanly to **Okay**, but pressing `Tab` repeatedly can move focus behind the backdrop. Adding a `Tab`/`Shift+Tab` trap would improve keyboard accessibility.
4. **Defensive `typeof` check on `message.domain`:** `addBlockedSite`/`removeBlockedSite` already catch thrown errors and return `{ ok: false }`, though explicit `typeof === 'string'` guards before calling `normalizeDomain` would be tidier.
5. **Popup live refresh when switching tabs via keyboard shortcuts while popup stays open:** Popups normally close immediately on tab switch in Chrome, so low impact.
6. **Subdomain `foo.localhost` accepted by `isValidHostname`:** Bare `localhost` is rejected, but `foo.localhost` has a dot and passes regex. Practically negligible.

---

## 6. Security and Permission Concerns

- **Manifest V3 compliance:** Valid `manifest_version: 3`, background `service_worker`, no remote code, no `eval`, no inline scripts in HTML entrypoints.
- **Permissions (`wxt.config.ts` / `.output/chrome-mv3/manifest.json`):**
  - `storage`, `tabs`, `declarativeNetRequest`, `alarms`, `scripting`, and `<all_urls>` host permission.
  - All 6 are directly justified by product requirements (dynamic redirect to `blocked.html` for any user-chosen domain, tab-specific pause/resume/close, SW wakeup, injecting overlay into pre-existing tabs).
  - Chrome Web Store reviewers **will** scrutinize `<all_urls>` and `tabs` — use the exact justifications documented in `CHROME_WEB_STORE.md`.
- **XSS safety:**
  - `ReminderOverlay.ts` renders the user's custom message and domain exclusively with `textContent` (its single `innerHTML` is a hardcoded static SVG bell icon).
  - `BlockedPage.tsx` renders `blockedDomain` via React JSX text escaping; never uses `href` or `dangerouslySetInnerHTML`.
  - `removeBlockedSite` re-validates `domain` query params through `normalizeDomain()` before navigating to `https://${normalized}` (prevents open redirects / `javascript:` URLs).
- **Message origin validation:** `background.ts` enforces `sender.id === chrome.runtime.id` and `typeof message.type === 'string'`.
- **Privacy:** Zero `fetch`, `XMLHttpRequest`, `sendBeacon`, or `WebSocket` calls exist in extension source code. All state lives in `chrome.storage.local`.
- **No hardcoded secrets or API keys.**
- **Note for store submission:** `PRIVACY_POLICY.md` reminds you to host the policy at a public URL and add a contact email on the Chrome Web Store Developer Dashboard.

---

## 7. Missing Test Coverage

### Covered by Automated Unit Tests (`24/24` passing)
- `utils/domainUtils.ts`: normalization, `www.` stripping, ports, trailing dots, `user:pass@`, internal schemes, invalid hostnames, root/subdomain matching, unrelated domain rejection.
- `utils/timerState.ts`: active advancement, pause/resume freezing, multi-reason pause clearing, expiry transition, active-tab `reminder_wait`, recurring `snoozeSession`, display interpolation, backward clock jump, null `lastTickAt` self-heal, paused snooze preservation, `setPauseReason` idempotency.
- `utils/youtubeClassifier.ts`: programming/ML lectures, description/category weighting, entertainment/memes, Shorts, browsing feed, uncertain fallback, URL/host/videoId parsing (incl. `/live/`), `"reacts to"` vs `"React"` regression, custom config.

### NOT Covered by Automated Tests (Requires Chrome API Mocks or Manual QA)
- `services/blockingService.ts` (`buildBlockingRules`, `syncBlockingRules`, `redirectMatchingTabs`, `addBlockedSite`, `removeBlockedSite`) — Chrome `declarativeNetRequest` / `tabs` calls.
- `services/timerService.ts` (queue serialization, `alarms` persistence across actual SW termination, `tabs.onActivated`/`onRemoved`/`onUpdated`, `windows.onFocusChanged`, `scripting.executeScript` fallback).
- `services/youtubeService.ts` (live DOM selectors against YouTube's evolving markup, `yt-navigate-finish` / `yt-page-data-updated` timing, capturing `play` lock on real `<video>` elements).
- `components/ReminderOverlay.ts` (Shadow DOM rendering across real websites with aggressive CSS / z-index layers).
- React popup UI interactions (`App.tsx`, `BlockSites.tsx`, `FocusMode.tsx`, `SettingsPanel.tsx`).

---

## 8. Exact Manual Chrome Testing Steps

Load **`D:\FocusOn\.output\chrome-mv3`** via `chrome://extensions` → **Developer mode** → **Load unpacked** (verify version **`1.0.0`**, name **`FocusOn`**, zero card errors).

### A. Block Sites
1. Open `https://example.com`. Open FocusOn → **Block Sites** → click **Block site**. Confirm the open tab redirects immediately to `This website is blocked.` showing `example.com`.
2. Open a new tab to `https://www.example.com` and another subdomain (e.g. test with a real site that has subdomains like `m.reddit.com` after blocking `reddit.com`). Confirm both redirect to the blocked page.
3. Visit an unrelated site containing the blocked name (if testable) and confirm it is NOT blocked.
4. On the blocked page, click **Go back to previous page** (test both when navigated from Google and when opened directly in a new tab).
5. Open FocusOn popup while viewing the blocked page → confirm it shows the blocked domain and lets you click **Unblock** → confirm tab navigates back to the site.
6. Block a site, completely close and reopen Chrome, and verify the block still redirects.
7. Try adding invalid domains (`chrome://extensions`, `not a domain`, `127.0.0.1`) and a duplicate domain; verify clear inline errors.
8. Try switching to **Focus Mode** on a blocked site; confirm **Start Timer** is disabled with the priority notice.

### B. Focus Mode (Per-Tab Isolation)
1. Open 3 tabs: Tab A (`example.com`), Tab B (`wikipedia.org`), Tab C (`github.com`).
2. Start a `0.5` min (30s) focus timer with `0.25` min (15s) reminder interval and a custom message on Tab A only.
3. Close the popup, wait 5s, reopen on Tab A — verify it counts down accurately.
4. Switch to Tab B and Tab C — open FocusOn on each and confirm neither inherits Tab A's timer.
5. Wait 15s on Tab B, switch back to Tab A — confirm Tab A's remaining time stayed paused while away and resumed on return.
6. Switch OS focus to another app (e.g., Notepad/Explorer) for 10s, switch back to Chrome — confirm Tab A paused (`Paused · Window unfocused`).
7. Minimize Chrome for 10s, restore — confirm Tab A paused and resumed.
8. Close Tab A, reopen `https://example.com` — confirm no timer auto-restarts.
9. Verify `BLOCK_ADD` on a tab with an active timer immediately removes the timer and hides any overlay.

### C. Recurring Reminders
1. Start a `0.15` min (~9s) timer with `0.15` min (~9s) reminder interval and a custom message (e.g., `"Drink water & refocus"`).
2. Let it expire. Confirm the centered white/violet **FocusOn** overlay appears with `"Hey! Your time is up."`, your custom message, **Remind Me**, and **Okay**.
3. Reload the tab while the overlay is visible — confirm it re-appears automatically.
4. Click **Remind Me** — confirm the overlay closes, switch tabs briefly (confirm snooze interval pauses), switch back, and confirm the overlay re-appears after active time expires.
5. Repeat **Remind Me** once more, then click **Okay** — confirm the session ends completely and no more reminders appear.
6. Test opening a tab **before** reloading the extension, start a short timer, and confirm the overlay still appears (verifies `chrome.scripting` fallback).

### D. YouTube Special Handling
1. Open an educational tutorial (e.g., `"Spring Boot Full Course"`). Start a short timer. Confirm the popup shows **`Educational`** (green) and pauses countdown with `YouTube check: Educational keyword match`.
2. Without full page reload, click a comedy/gaming video in YouTube's sidebar. Confirm the timer **resumes** without resetting remaining time.
3. Click a **YouTube Shorts** video (`/shorts/...`). Confirm it counts as recreational (`YouTube Shorts`).
4. Open a video with ambiguous title/description. Test Settings → **If YouTube video is uncertain** set to **Count time** vs **Pause timer** — confirm active session immediately updates.
5. Let the timer expire on a recreational YouTube video — confirm the video **auto-pauses** and stays paused even if you try clicking play while the FocusOn overlay is open. Click **Okay** or **Remind Me** and confirm playback can resume.
6. Navigate within that YouTube tab to a non-YouTube site (e.g., `example.com`) — confirm `Educational` pause clears and timer behaves normally without touching non-YouTube `<video>` playback.

### E. Service Worker Suspension & Alarms
1. Start a `2` min timer on an active tab.
2. In `chrome://extensions`, click **Service worker** under FocusOn to open DevTools, then observe `chrome.alarms` / console for errors.
3. Close DevTools and let Chrome suspend the worker (or click Stop in `chrome://serviceworker-internals`), keep the tab active, and verify the timer still expires and shows the reminder overlay on time.

---

## 9. Final Verification Results

| Check | Command | Result |
| --- | --- | --- |
| TypeScript strict check | `npm run compile` | **PASS** (0 errors) |
| Automated unit tests | `npm test` | **PASS** (24/24 tests, 5 suites) |
| Production build | `npm run build` | **PASS** (`.output/chrome-mv3/`, `345.53 kB`) |
| Store package ZIP | `npm run zip` | **PASS** (`.output/focuson-1.0.0-chrome.zip`, `106.50 kB`) |
| External network scan | `Select-String` across source | **PASS** (0 matches) |

---

## 10. Final Recommendation

**Status: NOT YET READY for Chrome Web Store submission** — *pending manual Chrome QA & store listing assets only.*

- **Code & build quality:** **Ready** (all verified code bugs fixed, strict TS clean, 24/24 unit tests passing, clean MV3 manifest, zero external calls, fresh `focuson-1.0.0-chrome.zip` built).
- **Release gate remaining (cannot be verified without a human in live Chrome):**
  1. Complete Section 8's manual Chrome smoke test (especially Block Sites redirects, SW suspension recovery, reminder overlay rendering, and YouTube SPA/auto-pause).
  2. Host `PRIVACY_POLICY.md` at a public URL and add a support email in the Chrome Web Store Developer Dashboard.
  3. Capture 1–5 store screenshots per `CHROME_WEB_STORE.md`.

Once those three items pass with no regressions, **FocusOn v1.0.0 is Ready for Chrome Web Store submission.**
