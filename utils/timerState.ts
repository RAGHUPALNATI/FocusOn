import type { FocusSession, PauseReason, SessionPhase, TimerStatus } from '@/types';

export function deriveStatus(phase: SessionPhase, pauseReasons: PauseReason[]): TimerStatus {
  if (phase === 'reminder_due') return 'expired';
  if (pauseReasons.length > 0) return 'paused';
  if (phase === 'reminder_wait') return 'snoozed';
  return 'running';
}

export function isCounting(session: FocusSession): boolean {
  return (
    session.pauseReasons.length === 0 &&
    (session.phase === 'focus' || session.phase === 'reminder_wait')
  );
}

export function getDisplayRemainingMs(session: FocusSession, now: number): number {
  const base =
    session.phase === 'reminder_wait' ? session.reminderRemainingMs : session.remainingMs;

  if (session.phase === 'reminder_due' || !isCounting(session) || session.lastTickAt === null) {
    return Math.max(0, base);
  }

  const elapsed = Math.max(0, now - session.lastTickAt);
  return Math.max(0, base - elapsed);
}

export function getNextExpiryMs(session: FocusSession): number | null {
  if (!isCounting(session)) return null;
  const remaining =
    session.phase === 'reminder_wait' ? session.reminderRemainingMs : session.remainingMs;
  return remaining > 0 ? remaining : 0;
}

export interface AdvanceResult {
  session: FocusSession;
  transitionedToDue: boolean;
  changed: boolean;
}

export function advanceSession(session: FocusSession, now: number): AdvanceResult {
  if (!isCounting(session)) {
    const nextStatus = deriveStatus(session.phase, session.pauseReasons);
    const changed = session.lastTickAt !== null || session.status !== nextStatus;
    return {
      session: changed ? { ...session, lastTickAt: null, status: nextStatus } : session,
      transitionedToDue: false,
      changed,
    };
  }

  if (session.lastTickAt === null) {
    return {
      session: {
        ...session,
        lastTickAt: now,
        status: deriveStatus(session.phase, session.pauseReasons),
      },
      transitionedToDue: false,
      changed: true,
    };
  }

  const elapsed = Math.max(0, now - session.lastTickAt);

  if (session.phase === 'focus') {
    const remainingMs = Math.max(0, session.remainingMs - elapsed);
    if (remainingMs === 0) {
      return {
        session: {
          ...session,
          remainingMs: 0,
          phase: 'reminder_due',
          status: 'expired',
          lastTickAt: null,
        },
        transitionedToDue: true,
        changed: true,
      };
    }

    return {
      session: {
        ...session,
        remainingMs,
        status: 'running',
        lastTickAt: now,
      },
      transitionedToDue: false,
      changed: elapsed > 0,
    };
  }

  // phase === 'reminder_wait'
  const reminderRemainingMs = Math.max(0, session.reminderRemainingMs - elapsed);
  if (reminderRemainingMs === 0) {
    return {
      session: {
        ...session,
        reminderRemainingMs: 0,
        phase: 'reminder_due',
        status: 'expired',
        lastTickAt: null,
      },
      transitionedToDue: true,
      changed: true,
    };
  }

  return {
    session: {
      ...session,
      reminderRemainingMs,
      status: 'snoozed',
      lastTickAt: now,
    },
    transitionedToDue: false,
    changed: elapsed > 0,
  };
}

export function setPauseReason(
  session: FocusSession,
  reason: PauseReason,
  active: boolean,
  now: number,
): AdvanceResult {
  const advanced = advanceSession(session, now);
  const current = advanced.session;
  const hasReason = current.pauseReasons.includes(reason);

  if (active === hasReason) {
    return advanced;
  }

  const nextReasons = active
    ? [...current.pauseReasons, reason]
    : current.pauseReasons.filter((r) => r !== reason);

  const nextStatus = deriveStatus(current.phase, nextReasons);
  const shouldTick =
    nextReasons.length === 0 &&
    (current.phase === 'focus' || current.phase === 'reminder_wait');

  return {
    session: {
      ...current,
      pauseReasons: nextReasons,
      status: nextStatus,
      lastTickAt: shouldTick ? now : null,
    },
    transitionedToDue: advanced.transitionedToDue,
    changed: true,
  };
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export interface CountdownView {
  remainingMs: number;
  totalMs: number;
  progressPct: number;
  formattedTime: string;
  isCounting: boolean;
  isPaused: boolean;
  isExpired: boolean;
  isSnoozed: boolean;
}

export function getCountdownView(session: FocusSession, now: number): CountdownView {
  const isExpired = session.phase === 'reminder_due';
  const isSnoozed = session.phase === 'reminder_wait';
  const counting = isCounting(session);
  const isPaused = !isExpired && session.pauseReasons.length > 0;

  const totalMs = isSnoozed ? session.reminderIntervalMs : session.durationMs;
  const remainingMs = getDisplayRemainingMs(session, now);
  const progressPct =
    totalMs > 0 ? Math.min(100, Math.max(0, ((totalMs - remainingMs) / totalMs) * 100)) : 0;

  return {
    remainingMs,
    totalMs,
    progressPct,
    formattedTime: formatDuration(remainingMs),
    isCounting: counting,
    isPaused,
    isExpired,
    isSnoozed,
  };
}

export function isWindowEffectivelyFocused(
  windowFocused: boolean,
  tabId: number,
  activePopupTabId: number | null,
): boolean {
  return windowFocused || (activePopupTabId !== null && activePopupTabId === tabId);
}

export function snoozeSession(session: FocusSession, now: number): FocusSession {
  const status = deriveStatus('reminder_wait', session.pauseReasons);
  const shouldTick = session.pauseReasons.length === 0;
  return {
    ...session,
    phase: 'reminder_wait',
    status,
    remainingMs: 0,
    reminderRemainingMs: session.reminderIntervalMs,
    lastTickAt: shouldTick ? now : null,
  };
}
