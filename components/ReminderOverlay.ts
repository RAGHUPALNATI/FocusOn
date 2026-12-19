const HOST_ID = 'focuson-reminder-root';

export interface ReminderOverlayOptions {
  message: string;
  reminderIntervalMs: number;
  domain?: string;
  onOkay: () => void;
  onRemindMe: () => void;
}

function formatIntervalLabel(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) {
    return `${totalSeconds} sec`;
  }
  const minutes = ms / 60_000;
  if (Number.isInteger(minutes)) {
    return `${minutes} min`;
  }
  return `${minutes.toFixed(1)} min`;
}

const OVERLAY_STYLES = `
  :host {
    all: initial;
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    color: #24212b;
    -webkit-font-smoothing: antialiased;
  }

  .fo-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(36, 33, 43, 0.38);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
    animation: fo-fade 180ms ease-out;
  }

  .fo-card {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 400px;
    background: #ffffff;
    border: 1px solid #eae7ef;
    border-radius: 18px;
    padding: 28px 24px 24px;
    box-shadow: 0 24px 64px rgba(36, 33, 43, 0.18), 0 4px 16px rgba(118, 85, 217, 0.08);
    text-align: center;
    box-sizing: border-box;
    animation: fo-pop 220ms cubic-bezier(0.2, 0.9, 0.3, 1.05);
  }

  .fo-brand {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 18px;
    padding: 4px 10px;
    border-radius: 999px;
    background: #f0ebff;
    color: #7655d9;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .fo-icon-wrap {
    width: 56px;
    height: 56px;
    margin: 0 auto 14px;
    border-radius: 16px;
    background: #f0ebff;
    border: 1px solid rgba(118, 85, 217, 0.16);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #7655d9;
  }

  .fo-heading {
    margin: 0;
    font-size: 20px;
    line-height: 1.25;
    font-weight: 650;
    letter-spacing: -0.02em;
    color: #24212b;
  }

  .fo-message {
    margin: 10px 0 0;
    font-size: 14px;
    line-height: 1.55;
    color: #5d5968;
    word-break: break-word;
    white-space: pre-wrap;
  }

  .fo-meta {
    margin: 16px 0 20px;
    font-size: 11px;
    line-height: 1.4;
    color: #777381;
  }

  .fo-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .fo-btn {
    appearance: none;
    border: 1px solid transparent;
    border-radius: 10px;
    height: 40px;
    padding: 0 16px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 80ms ease;
  }

  .fo-btn:active {
    transform: scale(0.98);
  }

  .fo-btn:focus-visible {
    outline: 2px solid #7655d9;
    outline-offset: 2px;
  }

  .fo-btn-primary {
    background: #7655d9;
    color: #ffffff;
  }

  .fo-btn-primary:hover {
    background: #6241c8;
  }

  .fo-btn-secondary {
    background: #ffffff;
    border-color: #eae7ef;
    color: #24212b;
  }

  .fo-btn-secondary:hover {
    background: #f0ebff;
    border-color: rgba(118, 85, 217, 0.35);
    color: #6241c8;
  }

  @keyframes fo-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes fo-pop {
    from { opacity: 0; transform: translateY(8px) scale(0.97); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
`;

export function hideReminderOverlay(): void {
  const existing = document.getElementById(HOST_ID);
  if (existing) {
    existing.remove();
  }
}

export function showReminderOverlay(options: ReminderOverlayOptions): void {
  hideReminderOverlay();

  const rootTarget = document.body ?? document.documentElement;
  if (!rootTarget) return;

  const host = document.createElement('div');
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = OVERLAY_STYLES;

  const backdrop = document.createElement('div');
  backdrop.className = 'fo-backdrop';

  const card = document.createElement('div');
  card.className = 'fo-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'fo-reminder-title');

  const brand = document.createElement('div');
  brand.className = 'fo-brand';
  brand.textContent = 'FocusOn';

  const iconWrap = document.createElement('div');
  iconWrap.className = 'fo-icon-wrap';
  iconWrap.setAttribute('aria-hidden', 'true');
  iconWrap.innerHTML =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>';

  const heading = document.createElement('h2');
  heading.id = 'fo-reminder-title';
  heading.className = 'fo-heading';
  heading.textContent = 'Hey! Your time is up.';

  const msg = document.createElement('p');
  msg.className = 'fo-message';
  msg.textContent = options.message;

  const meta = document.createElement('p');
  meta.className = 'fo-meta';
  const intervalLabel = formatIntervalLabel(options.reminderIntervalMs);
  meta.textContent = options.domain
    ? `${options.domain} · Remind Me waits ${intervalLabel} of active time`
    : `Remind Me waits ${intervalLabel} of active time`;

  const actions = document.createElement('div');
  actions.className = 'fo-actions';

  const remindBtn = document.createElement('button');
  remindBtn.type = 'button';
  remindBtn.className = 'fo-btn fo-btn-secondary';
  remindBtn.textContent = 'Remind Me';
  remindBtn.addEventListener('click', () => {
    hideReminderOverlay();
    options.onRemindMe();
  });

  const okayBtn = document.createElement('button');
  okayBtn.type = 'button';
  okayBtn.className = 'fo-btn fo-btn-primary';
  okayBtn.textContent = 'Okay';
  okayBtn.addEventListener('click', () => {
    hideReminderOverlay();
    options.onOkay();
  });

  actions.append(remindBtn, okayBtn);
  card.append(brand, iconWrap, heading, msg, meta, actions);
  shadow.append(style, backdrop, card);
  rootTarget.appendChild(host);

  okayBtn.focus({ preventScroll: true });
}
