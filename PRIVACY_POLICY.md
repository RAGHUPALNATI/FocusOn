# Privacy Policy — FocusOn Chrome Extension

**Last updated:** December 19, 2026

FocusOn is designed to work completely offline and locally inside your browser.

## Data We Store Locally

FocusOn uses Chrome's `chrome.storage.local` API to store only the data required for its core features:

- **Blocked websites list:** Domains you manually add to Block Sites, along with their dynamic rule IDs and timestamps.
- **User preferences:** Your default Focus Mode duration, reminder interval, personal reminder message, and YouTube uncertain-content fallback preference.
- **Active tab timer state:** Temporary session state for tabs where you manually start a Focus Mode timer (deleted when you click **Okay**, deactivate the timer, or close the tab).

## Data We Do Not Collect or Transmit

- FocusOn does **not** collect personal information, browsing history, or analytics.
- FocusOn does **not** require an account or sign-in.
- FocusOn does **not** transmit any website URLs, video metadata, timer sessions, or settings to external servers or third parties.
- FocusOn does **not** use cookies, ads, trackers, or telemetry.

## Permissions Explanation

FocusOn requests only the Chrome permissions required to provide its stated features:

- `storage` — Saves your blocked sites, preferences, and active timer states locally.
- `tabs` — Reads the active tab's domain to display its status, tracks tab switches/closes for per-tab timers, and redirects newly blocked tabs.
- `declarativeNetRequest` — Applies dynamic domain blocking rules locally in Chrome.
- `alarms` — Recovers active timers and recurring reminders after service worker suspension.
- `scripting` — Injects the FocusOn reminder overlay into tabs that were already open before installing or reloading the extension.
- `<all_urls>` host permission — Allows blocking redirects to FocusOn's custom blocked page for any domain you choose, and displaying the reminder overlay on any website where you manually start Focus Mode.

## Data Deletion

You can remove individual blocked domains or active timers directly inside the FocusOn popup at any time. Uninstalling FocusOn removes all locally stored extension data from Chrome.

## Contact

Before publishing to the Chrome Web Store, add a valid support email address or repository link on the Chrome Web Store Developer Dashboard privacy tab.
