import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bell,
  Clock,
  Globe,
  GraduationCap,
  PauseCircle,
  Play,
  ShieldBan,
  Square,
} from 'lucide-react';
import type { FocusSession, PauseReason, UserPreferences } from '@/types';
import { getCountdownView, isCounting } from '@/utils/timerState';
import { TimerInput } from './TimerInput';

const PAUSE_REASON_LABELS: Record<PauseReason, string> = {
  tab_inactive: 'Tab inactive',
  window_unfocused: 'Window unfocused',
  page_hidden: 'Page hidden',
  youtube_educational: 'Educational content',
};

interface FocusModeProps {
  currentDomain: string | null;
  isSystemPage: boolean;
  isYouTube: boolean;
  isBlocked: boolean;
  session: FocusSession | null;
  preferences: UserPreferences;
  onStartTimer: (config: {
    durationMinutes: number;
    reminderIntervalMinutes: number;
    message: string;
  }) => Promise<void>;
  onStopTimer: () => Promise<void>;
  onOkayReminder: () => Promise<void>;
  onRemindMe: () => Promise<void>;
  onCountdownElapsed?: () => Promise<void>;
}

function formatIntervalLabel(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  const minutes = ms / 60_000;
  return Number.isInteger(minutes) ? `${minutes} min` : `${minutes.toFixed(1)} min`;
}

export function FocusMode({
  currentDomain,
  isSystemPage,
  isYouTube,
  isBlocked,
  session,
  preferences,
  onStartTimer,
  onStopTimer,
  onOkayReminder,
  onRemindMe,
  onCountdownElapsed,
}: FocusModeProps) {
  const [durationStr, setDurationStr] = useState(String(preferences.defaultDurationMinutes));
  const [intervalStr, setIntervalStr] = useState(
    String(preferences.defaultReminderIntervalMinutes),
  );
  const [message, setMessage] = useState(preferences.defaultReminderMessage);
  const [durationError, setDurationError] = useState<string | null>(null);
  const [intervalError, setIntervalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const elapsedTriggeredPhaseRef = useRef<string | null>(null);
  const tickerIntervalRef = useRef<number | null>(null);

  const isActivelyCounting = session !== null && isCounting(session);

  // Drive live countdown UI locally without writing to chrome.storage every second.
  // Intentionally excludes `lastTickAt` so background sync never tears down the interval,
  // and stores the timer ID in a ref to prevent duplicate intervals.
  useEffect(() => {
    if (tickerIntervalRef.current !== null) {
      window.clearInterval(tickerIntervalRef.current);
      tickerIntervalRef.current = null;
    }

    if (!isActivelyCounting) return;

    setNow(Date.now());
    tickerIntervalRef.current = window.setInterval(() => {
      setNow(Date.now());
    }, 250);

    return () => {
      if (tickerIntervalRef.current !== null) {
        window.clearInterval(tickerIntervalRef.current);
        tickerIntervalRef.current = null;
      }
    };
  }, [isActivelyCounting, session?.tabId, session?.phase]);

  // Reset the one-shot expiry notification guard whenever tab/phase changes
  useEffect(() => {
    elapsedTriggeredPhaseRef.current = null;
  }, [session?.tabId, session?.phase, session?.lastTickAt]);

  // Ask background to reconcile immediately when local display reaches 00:00
  useEffect(() => {
    if (!session || !isActivelyCounting || !onCountdownElapsed) return;
    const view = getCountdownView(session, now);
    const guardKey = `${session.tabId}:${session.phase}:${session.startedAt}`;
    if (view.remainingMs <= 0 && elapsedTriggeredPhaseRef.current !== guardKey) {
      elapsedTriggeredPhaseRef.current = guardKey;
      void onCountdownElapsed();
    }
  }, [session, isActivelyCounting, now, onCountdownElapsed]);

  useEffect(() => {
    setDurationStr(String(preferences.defaultDurationMinutes));
    setIntervalStr(String(preferences.defaultReminderIntervalMinutes));
    setMessage(preferences.defaultReminderMessage);
  }, [
    preferences.defaultDurationMinutes,
    preferences.defaultReminderIntervalMinutes,
    preferences.defaultReminderMessage,
  ]);

  const canStart = !isSystemPage && !isBlocked && currentDomain !== null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canStart) return;

    const parsedDuration = Number(durationStr);
    const parsedInterval = Number(intervalStr);

    let valid = true;
    if (!Number.isFinite(parsedDuration) || parsedDuration <= 0) {
      setDurationError('Enter a positive number of minutes.');
      valid = false;
    } else if (parsedDuration > 10080) {
      setDurationError('Enter 10,080 minutes or less.');
      valid = false;
    } else {
      setDurationError(null);
    }

    if (!Number.isFinite(parsedInterval) || parsedInterval <= 0) {
      setIntervalError('Enter a positive interval.');
      valid = false;
    } else if (parsedInterval > 1440) {
      setIntervalError('Enter 1,440 minutes or less.');
      valid = false;
    } else {
      setIntervalError(null);
    }

    if (!valid) return;

    setSubmitting(true);
    setFormError(null);
    try {
      await onStartTimer({
        durationMinutes: parsedDuration,
        reminderIntervalMinutes: parsedInterval,
        message: message.trim() || preferences.defaultReminderMessage,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not start timer.');
    } finally {
      setSubmitting(false);
    }
  }

  // Active session view
  if (session) {
    const view = getCountdownView(session, now);
    const { isPaused, isExpired, isSnoozed, progressPct, formattedTime } = view;
    const isEduPaused = session.pauseReasons.includes('youtube_educational');
    const primaryPauseReason = session.pauseReasons[0];

    return (
      <div className="flex flex-1 flex-col gap-3.5">
        <section className="flex items-center justify-between rounded-xl border border-fg-border bg-fg-soft p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-fg-violet-light text-fg-violet">
              <Clock className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-fg-muted">This tab</p>
              <p className="truncate text-sm font-semibold text-fg-text">{session.domain}</p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
              isExpired
                ? 'bg-fg-danger/10 text-fg-danger'
                : isEduPaused
                  ? 'bg-fg-success/10 text-fg-success'
                  : isPaused
                    ? 'bg-fg-warning/15 text-fg-warning'
                    : 'bg-fg-violet-light text-fg-violet'
            }`}
          >
            {isExpired ? (
              <AlertCircle className="h-3 w-3" />
            ) : isEduPaused ? (
              <GraduationCap className="h-3 w-3" />
            ) : isPaused ? (
              <PauseCircle className="h-3 w-3" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-fg-violet" />
            )}
            {isExpired
              ? "Time's up"
              : isEduPaused
                ? 'Educational'
                : isSnoozed
                  ? 'Snoozed'
                  : isPaused
                    ? 'Paused'
                    : 'Running'}
          </span>
        </section>

        <section className="flex flex-col items-center rounded-xl border border-fg-border bg-fg-white px-4 py-5 text-center shadow-2xs">
          <p className="text-[11px] font-medium tracking-wide text-fg-muted uppercase">
            {isSnoozed ? 'Next reminder in' : 'Time remaining'}
          </p>
          <p className="mt-1 text-4xl font-semibold tracking-tight text-fg-text tabular-nums">
            {formattedTime}
          </p>

          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-fg-border">
            <div
              className={`h-full rounded-full transition-[width] duration-200 ease-linear ${
                isExpired
                  ? 'bg-fg-danger'
                  : isPaused || isEduPaused
                    ? 'bg-fg-warning'
                    : 'bg-fg-violet'
              }`}
              style={{ width: `${progressPct.toFixed(2)}%` }}
            />
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-fg-muted">
            <Bell className="h-3 w-3 text-fg-violet" />
            <span>
              Reminds every{' '}
              <span className="font-medium text-fg-text tabular-nums">
                {formatIntervalLabel(session.reminderIntervalMs)}
              </span>
            </span>
          </div>

          {isPaused && primaryPauseReason && (
            <p className="mt-2 rounded-full bg-fg-warning/12 px-2.5 py-0.5 text-[10px] font-medium text-fg-warning">
              Paused · {PAUSE_REASON_LABELS[primaryPauseReason]}
            </p>
          )}

          {session.isYouTube && session.youtubeMeta && (
            <p className="mt-1.5 text-[10px] text-fg-muted">
              YouTube check:{' '}
              <span className="font-medium text-fg-text">{session.youtubeMeta.reason}</span>
            </p>
          )}
        </section>

        <div className="rounded-xl border border-fg-border bg-fg-soft px-3 py-2.5">
          <p className="text-[10px] font-medium tracking-wide text-fg-muted uppercase">
            Reminder message
          </p>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-fg-text">
            {session.message}
          </p>
        </div>

        {isExpired ? (
          <div className="mt-auto grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRemindMe}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-fg-border bg-fg-white text-xs font-semibold text-fg-text transition-colors hover:border-fg-violet/40 hover:bg-fg-violet-light hover:text-fg-violet"
            >
              <Bell className="h-3.5 w-3.5" />
              Remind Me
            </button>
            <button
              type="button"
              onClick={onOkayReminder}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-fg-violet text-xs font-semibold text-fg-white shadow-xs transition-colors hover:bg-fg-violet-deep"
            >
              Okay
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStopTimer}
            className="mt-auto inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-fg-danger/30 bg-fg-danger/5 text-xs font-semibold text-fg-danger transition-colors hover:bg-fg-danger/12"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Deactivate Timer
          </button>
        )}
      </div>
    );
  }

  // Configuration form view
  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-3.5" noValidate>
      {/* Current tab summary */}
      <section className="flex items-center justify-between gap-2 rounded-xl border border-fg-border bg-fg-soft p-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              isBlocked
                ? 'border-fg-danger/20 bg-fg-danger/10 text-fg-danger'
                : isSystemPage
                  ? 'border-fg-border bg-fg-white text-fg-muted'
                  : 'border-fg-violet/20 bg-fg-violet-light text-fg-violet'
            }`}
          >
            {isBlocked ? (
              <ShieldBan className="h-4 w-4" />
            ) : isSystemPage ? (
              <Globe className="h-4 w-4" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-fg-muted">Active tab</p>
            <p className="truncate text-sm font-semibold text-fg-text">
              {currentDomain ?? 'Browser page'}
            </p>
          </div>
        </div>

        {isBlocked ? (
          <span className="shrink-0 rounded-full bg-fg-danger/10 px-2.5 py-1 text-[10px] font-semibold text-fg-danger">
            Blocked
          </span>
        ) : isYouTube ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-fg-violet-light px-2.5 py-1 text-[10px] font-semibold text-fg-violet">
            <GraduationCap className="h-3 w-3" />
            Smart YT
          </span>
        ) : (
          <span className="shrink-0 rounded-full border border-fg-border bg-fg-white px-2.5 py-1 text-[10px] font-medium text-fg-muted">
            Per tab
          </span>
        )}
      </section>

      {isBlocked && (
        <div className="flex items-start gap-2 rounded-lg border border-fg-danger/20 bg-fg-danger/8 px-3 py-2 text-[11px] leading-relaxed text-fg-danger">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            This site is currently blocked. Block Sites takes priority, so Focus Mode cannot start
            here until you unblock it.
          </span>
        </div>
      )}

      {isSystemPage && !isBlocked && (
        <div className="flex items-start gap-2 rounded-lg border border-fg-border bg-fg-soft px-3 py-2 text-[11px] leading-relaxed text-fg-muted">
          <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Open a regular website tab to start a Focus Mode timer.</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <TimerInput
          id="fg-duration"
          label="Duration"
          value={durationStr}
          onChange={(val) => {
            setDurationStr(val);
            if (durationError) setDurationError(null);
          }}
          placeholder="37"
          error={durationError}
          disabled={!canStart}
        />
        <TimerInput
          id="fg-interval"
          label="Remind every"
          value={intervalStr}
          onChange={(val) => {
            setIntervalStr(val);
            if (intervalError) setIntervalError(null);
          }}
          placeholder="5"
          error={intervalError}
          disabled={!canStart}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="fg-reminder-message"
          className="text-[11px] font-medium tracking-wide text-fg-muted uppercase"
        >
          Reminder message
        </label>
        <textarea
          id="fg-reminder-message"
          rows={3}
          maxLength={240}
          disabled={!canStart}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Hey! Your time is up. Get back to what matters."
          className="w-full resize-none rounded-lg border border-fg-border bg-fg-white px-3 py-2 text-xs leading-relaxed text-fg-text transition-all outline-none placeholder:text-fg-muted/60 focus:border-fg-violet focus:ring-2 focus:ring-fg-violet/15 disabled:cursor-not-allowed disabled:bg-fg-soft disabled:text-fg-muted"
        />
      </div>

      {formError && (
        <p className="rounded-lg border border-fg-danger/20 bg-fg-danger/8 px-3 py-1.5 text-[11px] text-fg-danger">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={!canStart || submitting}
        className="mt-auto inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-fg-violet text-xs font-semibold text-fg-white shadow-xs transition-colors hover:bg-fg-violet-deep disabled:cursor-not-allowed disabled:bg-fg-border disabled:text-fg-muted"
      >
        <Play className="h-3.5 w-3.5 fill-current" />
        Start Timer
      </button>
    </form>
  );
}
