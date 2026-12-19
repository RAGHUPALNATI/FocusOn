# FocusOn — Chrome Web Store Publishing Guide

Everything needed to submit **FocusOn v1.0.0** to the Google Chrome Web Store.

---

## 1. Upload Package

- **File:** `.output/focuson-1.0.0-chrome.zip` (generated via `npm run zip`)
- **Icons included inside package:** `icon/16.png`, `icon/32.png`, `icon/48.png`, `icon/128.png`
- **Manifest Version:** V3

---

## 2. Store Listing Copy

### Extension Name
`FocusOn`

### Short Summary (≤ 132 characters)
`Block distracting websites and run tab-specific focus timers with gentle recurring reminders and smart YouTube handling.`
*(121 characters)*

### Category
`Productivity`

### Full Description

```text
Stay focused without complicated dashboards or accounts. FocusOn is a clean, lightweight productivity extension built to help you manage distracting websites right from your Chrome toolbar.

TWO SIMPLE TOOLS, ONE MINIMAL POPUP:

1. Block Sites
• Completely block distracting domains and all of their subdomains (e.g., instagram.com, www.instagram.com, m.instagram.com) without accidentally blocking unrelated sites.
• Add domains manually or block the current site with a single click.
• Uses Chrome's native declarativeNetRequest rules so blocks apply immediately and persist across browser restarts.
• Clean custom blocked page with one-click Go Back, and unblock anytime from the FocusOn popup.

2. Focus Mode (Per-Tab Timers)
• Start a custom timer for the exact browser tab you're on — other tabs never inherit it.
• Choose any positive duration and reminder interval, plus your own personal reminder message.
• Tracks active-tab time only: pauses automatically when you switch tabs, unfocus the Chrome window, or hide the page, and resumes when you return.
• Closing the tab immediately ends and deletes its session; reopening the website never auto-restarts a timer.
• When time is up, a centered FocusOn reminder overlay appears with two choices:
  - Okay: end the session and stop all reminders.
  - Remind Me: snooze and repeat after your configured interval of active-tab time.

Smart YouTube Handling
• Uses publicly visible video metadata (title, description, channel name, category) with a configurable local keyword classifier.
• Pauses recreational tracking automatically on educational videos (tutorials, courses, lectures) while preserving your remaining time.
• Treats YouTube Shorts and browsing feeds separately as recreational so scrolling still counts.
• Configure how uncertain videos behave in Settings (Count time or Pause timer).
• Automatically pauses YouTube playback when the reminder overlay appears until you click Okay or Remind Me.

100% Private & Local
• No account required.
• No backend or external servers.
• No tracking, analytics, or browsing history collection.
• All data stays in chrome.storage.local on your device.
```

---

## 3. Single Purpose Statement (Privacy Tab)

`FocusOn helps users stay focused by blocking user-selected websites and running per-tab focus timers with recurring reminders and optional YouTube educational-content pausing.`

---

## 4. Permission Justifications (Privacy Tab)

| Permission | Justification |
| --- | --- |
| `storage` | Stores the user's blocked domain list, default timer preferences, and active per-tab timer state locally in `chrome.storage.local`. |
| `tabs` | Reads the active tab's domain for the popup status UI, pauses/resumes timers on tab switch, deletes sessions on tab close, and redirects open tabs when a domain is blocked. |
| `declarativeNetRequest` | Enforces dynamic blocking rules locally for user-selected domains and redirects `main_frame` navigations to FocusOn's built-in `blocked.html` page. |
| `alarms` | Wakes the MV3 service worker reliably to expire active timers and recurring reminders after browser suspension. |
| `scripting` | Injects the lightweight FocusOn reminder/visibility script into already-open tabs when a timer expires or YouTube classification is requested immediately after install or reload. |
| Host permission (`<all_urls>`) | Required so dynamic `declarativeNetRequest` redirect rules can send blocked navigations to `blocked.html` for any user-specified domain, and so the Focus Mode reminder overlay can render on whichever website tab the user manually activates a timer on. No data is read for external transmission. |

**Data usage declaration:** Select **"I do not collect or use user data"** (no remote data collection or transmission).

---

## 5. Store Visual Assets Checklist

Before submitting, capture and upload:

- [ ] **Store icon:** `public/icon/128.png` (already generated inside `D:\FocusOn\public\icon\128.png`, 128×128 PNG).
- [ ] **Screenshots (1280×800 or 640×400 PNG, 1–5 images):**
  1. Popup — **Block Sites** tab showing a couple of blocked sites + clean white/violet design.
  2. Custom **Blocked Page** (`This website is blocked.`) with FocusOn logo & domain badge.
  3. Popup — **Focus Mode** setup form on a live tab (`Smart YT` badge visible on YouTube).
  4. Active **Focus Mode** countdown + `Paused · Educational content` badge on a coding tutorial.
  5. Centered **FocusOn Reminder Overlay** (`Hey! Your time is up.`) with **Okay** and **Remind Me** buttons over a blurred webpage.
- [ ] **Small promo tile (optional, 440×280 PNG):** White background, FocusOn violet shield-clock logo, short tagline `"Block distractions. Own your focus."`

---

## 6. Step-by-Step Publishing Process

1. Run final verification inside `D:\FocusOn`:
   ```bash
   npm run compile
   npm test
   npm run build
   npm run zip
   ```
2. Complete a manual smoke test in Chrome using `.output/chrome-mv3/` (Block Sites, subdomain redirect, Focus Mode tab isolation, Reminders, YouTube educational pause & auto-pause).
3. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (one-time $5 developer registration if you haven't already).
4. Click **New Item** and upload `D:\FocusOn\.output\focuson-1.0.0-chrome.zip`.
5. Fill in **Store listing** copy, category (`Productivity`), language, icon, and screenshots.
6. Fill in **Privacy practices** using the single-purpose statement, permission justifications, and hosted `PRIVACY_POLICY.md` URL (e.g., GitHub Pages or repo raw URL).
7. Click **Submit for review**.
