# Contributing to FocusOn

Thank you for your interest in improving **FocusOn**! Whether you are reporting a bug, suggesting an enhancement, improving documentation, or submitting a code change, your help is appreciated.

Before participating, please review our [Code of Conduct](./CODE_OF_CONDUCT.md).

---

## Reporting Bugs

If something is not working as expected, please open an issue on GitHub:

- **[Open a GitHub Issue](https://github.com/RAGHUPALNATI/FocusOn/issues)**

To help diagnose the problem quickly, include:

- A clear, descriptive title.
- Steps to reproduce the issue.
- Expected behaviour vs. actual behaviour.
- Your Chrome version and operating system.
- Any relevant console errors from `chrome://extensions/` (service worker logs) or the affected webpage.
- Screenshots if the issue is visual (do not include personal or sensitive data).

---

## Suggesting New Features

Have an idea that fits FocusOn's lightweight, privacy-first philosophy? Open an issue on **[GitHub Issues](https://github.com/RAGHUPALNATI/FocusOn/issues)** and describe:

- The problem you want to solve.
- Your proposed solution and how it fits inside the compact popup experience.
- Any trade-offs or Chrome permissions it might require.

> **Project scope note:** FocusOn intentionally stays simple, local-only, and free of separate dashboards, user accounts, analytics, or external backends.

---

## Development Setup

### 1. Fork the Repository

1. Visit [https://github.com/RAGHUPALNATI/FocusOn](https://github.com/RAGHUPALNATI/FocusOn).
2. Click **Fork** in the top-right corner to create your own copy.

### 2. Clone Your Fork

```bash
git clone https://github.com/<your-username>/FocusOn.git
cd FocusOn
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Create a Feature Branch

Always work on a dedicated branch rather than committing directly to `main`:

```bash
git checkout -b fix/short-description
# or
git checkout -b feat/short-description
```

---

## Making Changes & Testing

Make your edits, then run the project's verification commands from the repository root:

```bash
# Strict TypeScript type-check (tsc --noEmit)
npm run compile

# Run unit tests (domain utils, timer state machine, YouTube classifier)
npm test

# Build the production Manifest V3 extension into .output/chrome-mv3/
npm run build
```

### Testing in Google Chrome

Automated unit tests cover pure logic only—they do not test live Chrome extension integration. For changes affecting blocking, timers, reminders, YouTube handling, or popup UI:

1. Open `chrome://extensions/` in Google Chrome.
2. Enable **Developer mode** and click **Load unpacked**.
3. Select `.output/chrome-mv3/` (or click **Reload** ↻ if already loaded).
4. Refresh any open tabs affected by your change and test manually (see the checklist in [`PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md)).

---

## Submitting a Pull Request

1. Stage and commit your focused changes with a clear commit message.
2. Push your branch to your fork:
   ```bash
   git push origin <your-branch-name>
   ```
3. Open a **Pull Request** against `RAGHUPALNATI/FocusOn` `main`.
4. Clearly explain in the Pull Request description:
   - What problem this change solves or what it improves.
   - How you tested it (automated checks + any manual Chrome testing performed).
   - Any screenshots if you modified UI behaviour.
   - Any related GitHub issue numbers.

---

## Contribution Guidelines

- **Keep changes focused and clean:** Prefer small, single-purpose Pull Requests that are easy to review. Avoid unrelated refactoring or formatting churn.
- **Follow existing style:** Match the repository's TypeScript (`strict` mode), React 19, Tailwind CSS v4, and modular structure (`entrypoints/`, `components/`, `services/`, `utils/`, `types/`). Keep business logic separate from React components.
- **Preserve the design system:** Keep changes consistent with FocusOn's minimal white-and-violet aesthetic.
- **Add or update tests when appropriate:** Add unit tests under `tests/` when changing pure logic or fixing bugs in utilities/state machines.
- **Respect privacy and minimal permissions:** Do not introduce external tracking, analytics, unnecessary Chrome permissions, or remote backends.
- **Never commit secrets or personal data:** Do not include API keys, tokens, credentials, `.env` files, local cache configs (`.npmrc`), build outputs (`.output/`), or `node_modules/`.
