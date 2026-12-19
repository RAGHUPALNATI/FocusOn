# FocusOn — Smart Website Blocker & Tab Focus Timer

**FocusOn** is a lightweight, privacy-first Chrome Extension (Manifest V3) built to reduce digital distractions with two focused tools inside a clean white-and-violet toolbar popup:

1. **Block Sites** — Completely block distracting root domains and all their subdomains until manually unblocked.
2. **Focus Mode** — Run custom-duration timers on individual browser tabs with recurring center-screen reminders and smart YouTube handling.

No separate dashboard. No account system. No analytics. Everything runs locally on your device.

---

## Features

### Block Sites
- Add any domain manually or block the active tab with one click.
- Blocks the entire domain and its subdomains (e.g., `instagram.com`, `www.instagram.com`, `other.instagram.com`) without matching unrelated domains (e.g., `instagram.com.example.org`).
- Powered by Chrome MV3 `declarativeNetRequest` dynamic rules with automatic restoration on browser restart.
- Displays a clean custom blocked page with the blocked domain and a safe **Go back** button.
- Unblock directly from the popup—even while viewing the blocked page.
- **Priority rule:** Block Sites always overrides Focus Mode.

### Focus Mode
- Individual **per-tab timers** (other tabs never inherit the session).
- Enter any positive number of minutes for both session duration and reminder interval (including decimals for quick testing).
- Custom personal reminder message.
- Timestamp-based active-tab tracking: pauses automatically when switching tabs, losing window focus, or hiding the page; resumes seamlessly on return.
- Survives popup close and Chrome MV3 service worker suspension via `chrome.storage.local` + `chrome.alarms`.
- Closing the tab immediately deletes its session; reopening the site never auto-restarts a timer.

### Recurring Reminders
- On expiry, displays a Shadow-DOM-isolated center-screen overlay styled to match FocusOn.
- **Okay** ends the session and stops all future reminders.
- **Remind Me** dismisses the overlay and repeats after your configured interval of **active-tab time** until you click **Okay** or deactivate the session.
- Re-displays automatically if the tab reloads while a reminder is due.

### Smart YouTube Handling
- Modular classifier (`utils/youtubeClassifier.ts`) with a `YouTubeContentClassifier` interface so future AI classifiers can plug in without storing API keys in client code.
- Initial `KeywordYouTubeClassifier` evaluates weighted metadata across title, description, channel name, and category.
- **Educational content** pauses Focus Mode tracking and preserves remaining time.
- **YouTube Shorts** and browsing feeds count separately as recreational.
- **Uncertain videos** follow your Settings fallback (`Count time` or `Pause timer`)—FocusOn never claims AI understands the video.
- Handles YouTube SPA navigation (`yt-navigate-finish` / `yt-page-data-updated`) without heavy DOM observers or resetting your timer.
- Automatically pauses YouTube `<video>` playback when the reminder overlay appears and keeps it paused until you dismiss or snooze.

---

## Tech Stack

- **Framework:** WXT (`0.21.5`), Chrome Extension Manifest V3
- **UI:** React 19, TypeScript 5.9, Tailwind CSS v4, Lucide Icons
- **Chrome APIs:** `storage`, `tabs`, `windows`, `declarativeNetRequest`, `alarms`, `scripting`, `runtime` messaging
- **Local storage only:** Zero backend, zero tracking, zero external network requests.

---

## Project Structure

```text
FocusOn/
├── entrypoints/
│   ├── popup/              # Toolbar popup (Block Sites, Focus Mode, Settings)
│   ├── blocked/            # Custom blocked website page
│   ├── background.ts       # Service worker (rules sync, tab timers, reminders)
│   └── content.ts          # Visibility, reminder overlay, YouTube hooks
├── components/
│   ├── BlockSites.tsx
│   ├── FocusMode.tsx
│   ├── SettingsPanel.tsx
│   ├── TimerInput.tsx
│   └── ReminderOverlay.ts  # Lightweight Shadow-DOM reminder modal
├── services/
│   ├── blockingService.ts
│   ├── timerService.ts
│   ├── storageService.ts
│   ├── tabService.ts
│   └── youtubeService.ts
├── utils/
│   ├── domainUtils.ts
│   ├── timerState.ts
│   └── youtubeClassifier.ts
├── types/index.ts
├── tests/                  # Node built-in unit tests
├── public/icon/            # 16, 32, 48, 128 PNG extension icons
├── assets/logo.svg
├── scripts/generate-icons.mjs
├── wxt.config.ts
├── package.json
└── tsconfig.json
```

---

## Development & Build Commands

```bash
# Install dependencies (cache stays in D:\FocusOn\.npm-cache via .npmrc)
npm install

# Run WXT development mode
npm run dev

# Type-check with strict TypeScript
npm run compile

# Run unit tests (domain matching, timer state machine, YouTube classifier)
npm test

# Build production extension into .output/chrome-mv3/
npm run build

# Create Chrome Web Store upload package (.output/focuson-1.0.0-chrome.zip)
npm run zip

# Regenerate extension PNG icons from pure Node script
node scripts/generate-icons.mjs
```

---

## Installing Locally in Chrome

1. Run `npm run build` inside `D:\FocusOn`.
2. Open `chrome://extensions` in Google Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked**.
5. Select `D:\FocusOn\.output\chrome-mv3`.
6. Pin **FocusOn** from the extensions puzzle-piece menu for quick access.

---

## Privacy

FocusOn stores blocked domains, preferences, and active tab session state strictly in `chrome.storage.local` on your computer. See [PRIVACY_POLICY.md](./PRIVACY_POLICY.md) for full details.
