import {
  getBlockedSites,
  getFocusSessions,
  getPreferences,
  saveFocusSessions,
  type FocusSessionMap,
} from './storageService';
import type {
  ExtensionMessage,
  FocusSession,
  PauseReason,
  StartTimerPayload,
  YouTubeSessionMeta,
} from '@/types';
import { isDomainMatch, normalizeDomain } from '@/utils/domainUtils';
import { shouldPauseForClassification } from '@/utils/youtubeClassifier';
import {
  advanceSession,
  deriveStatus,
  getDisplayRemainingMs,
  getNextExpiryMs,
  isCounting,
  isWindowEffectivelyFocused,
  setPauseReason,
  snoozeSession,
} from '@/utils/timerState';

const ALARM_EXPIRY = 'fg_timer_expiry';
const ALARM_SAFETY_TICK = 'fg_timer_safety_tick';

let activeExpiryTimeout: ReturnType<typeof setTimeout> | null = null;
let onDueListeners: Array<(session: FocusSession) => void> = [];
let onHideListeners: Array<(tabId: number) => void> = [];
let activePopupTabId: number | null = null;
let expiryRunner: () => void = () => {
  void reconcileAllSessions();
};

/**
 * Tracks the tab currently displaying the FocusOn extension popup.
 * On Windows Chrome, opening an extension popup can briefly report the host
 * browser window as unfocused; treating that popup's tab as focused prevents
 * the timer from pausing while the user watches the live countdown.
 */
export function setActivePopupTabId(tabId: number | null): void {
  activePopupTabId = tabId;
}

/**
 * Allows the background worker to route timeout-triggered reconciliation
 * through its serialized timer queue so it cannot race with other events.
 */
export function registerExpiryRunner(runner: () => void): void {
  expiryRunner = runner;
}

/**
 * Registers a callback fired whenever a session reaches reminder_due.
 */
export function registerOnReminderDue(listener: (session: FocusSession) => void): void {
  onDueListeners.push(listener);
}

/**
 * Registers a callback fired whenever a session is stopped or snoozed so any
 * visible overlay on that tab is dismissed cleanly.
 */
export function registerOnReminderHide(listener: (tabId: number) => void): void {
  onHideListeners.push(listener);
}

function notifyReminderDue(session: FocusSession): void {
  for (const listener of onDueListeners) {
    try {
      listener(session);
    } catch (err) {
      console.error('[FocusOn] Reminder listener failed:', err);
    }
  }
}

function notifyReminderHide(tabId: number): void {
  for (const listener of onHideListeners) {
    try {
      listener(tabId);
    } catch (err) {
      console.error('[FocusOn] Reminder hide listener failed:', err);
    }
  }
}

function isYouTubeDomain(domain: string): boolean {
  return domain === 'youtube.com' || domain.endsWith('.youtube.com');
}

function clearLocalTimeout(): void {
  if (activeExpiryTimeout !== null) {
    clearTimeout(activeExpiryTimeout);
    activeExpiryTimeout = null;
  }
}

/**
 * Sends a reminder show/hide message to a tab. If the tab predates extension
 * install/reload and has no content script yet, injects it once and retries.
 */
export async function sendOverlayMessage(
  tabId: number,
  message: ExtensionMessage,
  allowInject = false,
): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    if (!allowInject) return;
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content-scripts/content.js'],
      });
      await chrome.tabs.sendMessage(tabId, message);
    } catch {
      // Tab may be closed or a restricted chrome:// page.
    }
  }
}

async function syncNextWakeup(sessions: FocusSessionMap, now: number): Promise<void> {
  clearLocalTimeout();

  let soonestMs: number | null = null;
  let hasActive = false;

  for (const session of Object.values(sessions)) {
    const nextMs = getNextExpiryMs(session);
    if (nextMs !== null) {
      hasActive = true;
      if (soonestMs === null || nextMs < soonestMs) {
        soonestMs = nextMs;
      }
    }
  }

  if (!hasActive || soonestMs === null) {
    await chrome.alarms.clear(ALARM_EXPIRY);
    await chrome.alarms.clear(ALARM_SAFETY_TICK);
    return;
  }

  const when = now + Math.max(200, soonestMs);
  await chrome.alarms.create(ALARM_EXPIRY, { when });

  // Only create the recurring safety heartbeat if it does not already exist;
  // recreating it on every tab switch would postpone it indefinitely.
  const existingSafetyAlarm = await chrome.alarms.get(ALARM_SAFETY_TICK);
  if (!existingSafetyAlarm) {
    await chrome.alarms.create(ALARM_SAFETY_TICK, { periodInMinutes: 0.5 });
  }

  if (soonestMs <= 120_000) {
    activeExpiryTimeout = setTimeout(() => {
      activeExpiryTimeout = null;
      expiryRunner();
    }, Math.max(50, soonestMs + 25));
  }
}

async function pruneDeadOrBlockedSessions(
  sessions: FocusSessionMap,
): Promise<{ sessions: FocusSessionMap; changed: boolean }> {
  const keys = Object.keys(sessions);
  if (keys.length === 0) return { sessions, changed: false };

  const [openTabs, blockedSites] = await Promise.all([
    chrome.tabs.query({}),
    getBlockedSites(),
  ]);
  const openTabMap = new Map<number, chrome.tabs.Tab>();
  for (const tab of openTabs) {
    if (tab.id !== undefined) openTabMap.set(tab.id, tab);
  }

  let changed = false;
  const next: FocusSessionMap = { ...sessions };

  for (const key of keys) {
    const session = next[key];
    if (!session) continue;

    const liveTab = openTabMap.get(session.tabId);
    if (!liveTab) {
      delete next[key];
      changed = true;
      continue;
    }

    const liveDomain = liveTab.url ? normalizeDomain(liveTab.url) : null;
    const domainToCheck = liveDomain ?? session.domain;
    if (blockedSites.some((site) => isDomainMatch(domainToCheck, site.domain))) {
      delete next[key];
      changed = true;
    }
  }

  return { sessions: next, changed };
}

export async function reconcileAllSessions(now = Date.now()): Promise<FocusSessionMap> {
  const loaded = await getFocusSessions();
  const pruned = await pruneDeadOrBlockedSessions(loaded);
  const next: FocusSessionMap = { ...pruned.sessions };
  let changed = pruned.changed;
  const dueSessions: FocusSession[] = [];

  for (const [key, session] of Object.entries(next)) {
    const result = advanceSession(session, now);
    if (result.changed) {
      next[key] = result.session;
      changed = true;
    }
    if (result.transitionedToDue) {
      dueSessions.push(result.session);
    }
  }

  if (changed) {
    await saveFocusSessions(next);
  }
  await syncNextWakeup(next, now);

  for (const due of dueSessions) {
    notifyReminderDue(due);
  }

  return next;
}

export async function syncFocusFlags(now = Date.now()): Promise<void> {
  const loaded = await getFocusSessions();
  const pruned = await pruneDeadOrBlockedSessions(loaded);
  const keys = Object.keys(pruned.sessions);

  if (keys.length === 0) {
    if (pruned.changed) await saveFocusSessions({});
    await syncNextWakeup({}, now);
    return;
  }

  const [openTabs, allWindows] = await Promise.all([
    chrome.tabs.query({}),
    chrome.windows.getAll(),
  ]);

  const tabMap = new Map<number, chrome.tabs.Tab>();
  for (const tab of openTabs) {
    if (tab.id !== undefined) tabMap.set(tab.id, tab);
  }
  const focusedWindowIds = new Set<number>();
  for (const win of allWindows) {
    if (win.id !== undefined && win.focused) {
      focusedWindowIds.add(win.id);
    }
  }

  const next: FocusSessionMap = { ...pruned.sessions };
  let changed = pruned.changed;
  const dueSessions: FocusSession[] = [];

  for (const key of keys) {
    const original = next[key];
    if (!original) continue;

    const liveTab = tabMap.get(original.tabId);
    if (!liveTab) {
      delete next[key];
      changed = true;
      continue;
    }

    const isActiveTab = Boolean(liveTab.active);
    const isWindowFocused = isWindowEffectivelyFocused(
      focusedWindowIds.has(liveTab.windowId),
      original.tabId,
      activePopupTabId,
    );

    const step1 = setPauseReason(original, 'tab_inactive', !isActiveTab, now);
    if (step1.transitionedToDue) dueSessions.push(step1.session);

    const step2 = setPauseReason(step1.session, 'window_unfocused', !isWindowFocused, now);
    if (step2.transitionedToDue) dueSessions.push(step2.session);

    if (step1.changed || step2.changed) {
      next[key] = step2.session;
      changed = true;
    }
  }

  if (changed) {
    await saveFocusSessions(next);
  }
  await syncNextWakeup(next, now);

  for (const due of dueSessions) {
    notifyReminderDue(due);
  }
}

export async function getSessionForTab(tabId: number, now = Date.now()): Promise<FocusSession | null> {
  const sessions = await getFocusSessions();
  const key = String(tabId);
  const session = sessions[key];
  if (!session) return null;

  // Only perform a mutating reconcile (storage write + alarm sync) when the session
  // has reached expiry, needs a missing lastTickAt self-healed, or its tab/domain
  // must be pruned. Routine popup reads avoid rewriting storage every second.
  const remainingNow = getDisplayRemainingMs(session, now);
  const needsExpiry = isCounting(session) && remainingNow <= 0;
  const needsTickHeal = isCounting(session) && session.lastTickAt === null;

  if (needsExpiry || needsTickHeal) {
    const reconciled = await reconcileAllSessions(now);
    return reconciled[key] ?? null;
  }

  return session;
}

export async function startTimer(
  payload: StartTimerPayload,
  invokedFromPopup = false,
): Promise<FocusSession> {
  const normalizedDomain = normalizeDomain(payload.domain);
  if (!normalizedDomain) {
    throw new Error('Cannot start a timer on this page.');
  }

  if (
    !Number.isFinite(payload.durationMinutes) ||
    payload.durationMinutes <= 0 ||
    payload.durationMinutes > 10080
  ) {
    throw new Error('Duration must be between 0 and 10,080 minutes.');
  }

  if (
    !Number.isFinite(payload.reminderIntervalMinutes) ||
    payload.reminderIntervalMinutes <= 0 ||
    payload.reminderIntervalMinutes > 1440
  ) {
    throw new Error('Reminder interval must be between 0 and 1,440 minutes.');
  }

  const durationMs = Math.round(payload.durationMinutes * 60_000);
  const reminderIntervalMs = Math.round(payload.reminderIntervalMinutes * 60_000);
  if (durationMs <= 0 || reminderIntervalMs <= 0) {
    throw new Error('Duration and reminder interval must be greater than zero.');
  }

  const blockedSites = await getBlockedSites();
  if (blockedSites.some((site) => isDomainMatch(normalizedDomain, site.domain))) {
    throw new Error('This website is blocked. Unblock it before starting Focus Mode.');
  }

  const sessions = await reconcileAllSessions();
  const key = String(payload.tabId);

  if (sessions[key]) {
    throw new Error('A Focus Mode timer is already active on this tab.');
  }

  const tab = await chrome.tabs.get(payload.tabId);
  const win = await chrome.windows.get(tab.windowId);

  const isWindowFocused = isWindowEffectivelyFocused(
    win.focused,
    payload.tabId,
    invokedFromPopup ? payload.tabId : activePopupTabId,
  );

  const pauseReasons: PauseReason[] = [];
  if (!tab.active) pauseReasons.push('tab_inactive');
  if (!isWindowFocused) pauseReasons.push('window_unfocused');

  const now = Date.now();

  const session: FocusSession = {
    tabId: payload.tabId,
    domain: normalizedDomain,
    durationMs,
    remainingMs: durationMs,
    reminderIntervalMs,
    reminderRemainingMs: reminderIntervalMs,
    message: payload.message.trim() || 'Hey! Your time is up. Get back to what matters.',
    phase: 'focus',
    status: deriveStatus('focus', pauseReasons),
    pauseReasons,
    lastTickAt: pauseReasons.length === 0 ? now : null,
    startedAt: now,
    isYouTube: payload.isYouTube || isYouTubeDomain(normalizedDomain),
  };

  sessions[key] = session;
  await saveFocusSessions(sessions);
  await syncNextWakeup(sessions, now);
  return session;
}

export async function stopTimer(tabId: number): Promise<void> {
  const sessions = await getFocusSessions();
  const key = String(tabId);
  const existed = key in sessions;

  if (existed) {
    delete sessions[key];
    await saveFocusSessions(sessions);
    await syncNextWakeup(sessions, Date.now());
  }

  notifyReminderHide(tabId);
}

export async function acknowledgeReminder(tabId: number): Promise<void> {
  await stopTimer(tabId);
}

export async function snoozeReminder(tabId: number): Promise<FocusSession | null> {
  const sessions = await getFocusSessions();
  const key = String(tabId);
  const session = sessions[key];
  if (!session) {
    notifyReminderHide(tabId);
    return null;
  }

  // Guard against duplicate clicks between overlay and popup
  if (session.phase !== 'reminder_due') {
    notifyReminderHide(tabId);
    return session;
  }

  const now = Date.now();
  const updated = snoozeSession(session, now);
  sessions[key] = updated;
  await saveFocusSessions(sessions);
  await syncNextWakeup(sessions, now);
  notifyReminderHide(tabId);
  return updated;
}

export async function handleTabRemoved(tabId: number): Promise<void> {
  const sessions = await getFocusSessions();
  const key = String(tabId);
  if (!(key in sessions)) return;

  delete sessions[key];
  await saveFocusSessions(sessions);
  await syncNextWakeup(sessions, Date.now());
}

export async function handleTabUpdated(
  tabId: number,
  changeInfo: { url?: string },
): Promise<void> {
  if (!changeInfo.url) return;

  const sessions = await getFocusSessions();
  const key = String(tabId);
  const session = sessions[key];
  if (!session) return;

  const nextDomain = normalizeDomain(changeInfo.url);
  if (!nextDomain) return;

  const blockedSites = await getBlockedSites();
  if (blockedSites.some((site) => isDomainMatch(nextDomain, site.domain))) {
    delete sessions[key];
    await saveFocusSessions(sessions);
    await syncNextWakeup(sessions, Date.now());
    notifyReminderHide(tabId);
    return;
  }

  if (nextDomain !== session.domain) {
    const nextIsYouTube = isYouTubeDomain(nextDomain);
    const now = Date.now();
    const cleaned = !nextIsYouTube
      ? setPauseReason(session, 'youtube_educational', false, now).session
      : session;

    sessions[key] = {
      ...cleaned,
      domain: nextDomain,
      isYouTube: nextIsYouTube,
      youtubeMeta: nextIsYouTube ? cleaned.youtubeMeta : undefined,
    };
    await saveFocusSessions(sessions);
    if (!nextIsYouTube) {
      await syncNextWakeup(sessions, now);
    }
  }
}

export async function handlePageVisibility(tabId: number, hidden: boolean): Promise<void> {
  const sessions = await getFocusSessions();
  const key = String(tabId);
  const session = sessions[key];
  if (!session) return;

  const now = Date.now();
  const result = setPauseReason(session, 'page_hidden', hidden, now);
  if (!result.changed) return;

  sessions[key] = result.session;
  await saveFocusSessions(sessions);
  await syncNextWakeup(sessions, now);

  if (result.transitionedToDue) {
    notifyReminderDue(result.session);
  }
}

export async function handleYouTubeContentState(
  tabId: number,
  meta: YouTubeSessionMeta,
): Promise<void> {
  const [sessions, prefs] = await Promise.all([getFocusSessions(), getPreferences()]);
  const key = String(tabId);
  const session = sessions[key];
  if (!session || !session.isYouTube) return;

  // Do not alter pause reasons on an already-expired reminder waiting for user action
  if (session.phase === 'reminder_due') return;

  const shouldPause = shouldPauseForClassification(
    {
      kind: meta.kind,
      reason: meta.reason,
      classifierId: meta.classifierId,
      confidence: 'medium',
      score: 0,
    },
    prefs.youtubeFallbackMode,
  );

  const now = Date.now();
  const result = setPauseReason(session, 'youtube_educational', shouldPause, now);
  const metaUnchanged =
    session.youtubeMeta?.kind === meta.kind &&
    session.youtubeMeta?.reason === meta.reason &&
    session.youtubeMeta?.classifierId === meta.classifierId;

  if (!result.changed && metaUnchanged) return;

  const updatedSession: FocusSession = {
    ...result.session,
    youtubeMeta: meta,
  };

  sessions[key] = updatedSession;
  await saveFocusSessions(sessions);
  if (result.changed) {
    await syncNextWakeup(sessions, now);
  }

  if (result.transitionedToDue) {
    notifyReminderDue(updatedSession);
  }
}

export async function reapplyYouTubeFallbackPreference(): Promise<void> {
  const [sessions, prefs] = await Promise.all([getFocusSessions(), getPreferences()]);
  let changed = false;
  const now = Date.now();
  const dueSessions: FocusSession[] = [];

  for (const [key, session] of Object.entries(sessions)) {
    if (!session.isYouTube || !session.youtubeMeta) continue;
    const shouldPause = shouldPauseForClassification(
      {
        kind: session.youtubeMeta.kind,
        reason: session.youtubeMeta.reason,
        classifierId: session.youtubeMeta.classifierId,
        confidence: 'medium',
        score: 0,
      },
      prefs.youtubeFallbackMode,
    );
    const result = setPauseReason(session, 'youtube_educational', shouldPause, now);
    if (result.changed) {
      sessions[key] = result.session;
      changed = true;
      if (result.transitionedToDue) {
        dueSessions.push(result.session);
      }
    }
  }

  if (changed) {
    await saveFocusSessions(sessions);
    await syncNextWakeup(sessions, now);
    for (const due of dueSessions) {
      notifyReminderDue(due);
    }
  }
}

export async function handleDomainBlocked(blockedDomain: string): Promise<void> {
  const sessions = await getFocusSessions();
  let changed = false;
  const removedTabIds: number[] = [];

  for (const [key, session] of Object.entries(sessions)) {
    if (isDomainMatch(session.domain, blockedDomain)) {
      removedTabIds.push(session.tabId);
      delete sessions[key];
      changed = true;
    }
  }

  if (changed) {
    await saveFocusSessions(sessions);
    await syncNextWakeup(sessions, Date.now());
    for (const tabId of removedTabIds) {
      notifyReminderHide(tabId);
    }
  }
}

export function isTimerAlarm(alarmName: string): boolean {
  return alarmName === ALARM_EXPIRY || alarmName === ALARM_SAFETY_TICK;
}
