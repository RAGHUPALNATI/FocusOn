# Privacy Policy — FocusOn Chrome Extension

**Last updated:** December 19, 2026

FocusOn is designed to work completely offline and locally inside your Google Chrome browser.

## Data Stored Locally

FocusOn uses Chrome's `chrome.storage.local` API to store only the data required for its features:

- **Blocked websites list (`fg_blocked_sites`):** Domains you manually add to **Block Sites**, along with their generated `declarativeNetRequest` rule IDs and timestamps.
- **User preferences (`fg_preferences`):** Your default Focus Mode duration, reminder interval, personal reminder message, and YouTube uncertain-content fallback preference (`count` or `pause`).
- **Active tab timer state (`fg_focus_sessions`):** Temporary session state keyed by Chrome `tabId` for tabs where you manually start a Focus Mode timer. Sessions are deleted when you click **Okay**, deactivate the timer, block the site, or close the tab.

## Data FocusOn Does Not Collect or Transmit

Based on the current v1.0.0 source code:

- FocusOn does **not** require an account or sign-in.
- FocusOn does **not** collect personal information, browsing history, or analytics.
- FocusOn does **not** transmit URLs, YouTube video metadata, timer sessions, or settings to any backend server or third party.
- FocusOn contains **zero** `fetch`, `XMLHttpRequest`, `sendBeacon`, or `WebSocket` calls.
- FocusOn does **not** use cookies, ads, trackers, or telemetry.

*(Note: When FocusOn inspects a YouTube video's title, description, channel name, and matching category metadata, all keyword scoring runs strictly in memory inside your browser tab.)*

## Why Chrome Permissions Are Needed

FocusOn requests only the Chrome Manifest V3 permissions required for its features:

- `storage` — Saves your blocked sites, preferences, and active tab timer states locally in `chrome.storage.local`.
- `tabs` — Reads the active tab's domain for the popup UI, pauses/resumes timers on tab switch, deletes sessions on tab close, and redirects open tabs when you block their domain.
- `declarativeNetRequest` — Applies dynamic domain blocking rules locally in Chrome and redirects matching `main_frame` navigations to FocusOn's built-in `blocked.html` page.
- `alarms` — Wakes the MV3 service worker to expire active timers and recurring reminders after browser suspension.
- `scripting` — Injects FocusOn's content script into tabs that were already open before installing or reloading the extension.
- `<all_urls>` host permission — Allows blocking redirects to FocusOn's custom blocked page for any domain you choose, and displaying the reminder overlay on any website tab where you manually start Focus Mode.

## How to Remove Locally Stored Data

- Remove individual blocked domains in the **Block Sites** tab of the FocusOn popup.
- Stop active timers in the **Focus Mode** tab (or close the timed tab).
- Clear all extension data at once by removing FocusOn from `chrome://extensions/`.

## Contact

For questions, bug reports, or privacy concerns, open an issue in the GitHub repository:  
https://github.com/RAGHUPALNATI/FocusOn/issues
