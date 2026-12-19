import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import type { UserPreferences } from '@/types';
import { TimerInput } from './TimerInput';

interface SettingsPanelProps {
  preferences: UserPreferences;
  onSave: (next: UserPreferences) => Promise<void>;
  onClose: () => void;
}

export function SettingsPanel({ preferences, onSave, onClose }: SettingsPanelProps) {
  const [durationStr, setDurationStr] = useState(String(preferences.defaultDurationMinutes));
  const [intervalStr, setIntervalStr] = useState(
    String(preferences.defaultReminderIntervalMinutes),
  );
  const [message, setMessage] = useState(preferences.defaultReminderMessage);
  const [fallbackMode, setFallbackMode] = useState<'count' | 'pause'>(
    preferences.youtubeFallbackMode,
  );
  const [durationError, setDurationError] = useState<string | null>(null);
  const [intervalError, setIntervalError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const savedTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimeoutRef.current !== null) {
        window.clearTimeout(savedTimeoutRef.current);
      }
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedDuration = Number(durationStr);
    const parsedInterval = Number(intervalStr);

    let valid = true;
    if (!Number.isFinite(parsedDuration) || parsedDuration <= 0 || parsedDuration > 10080) {
      setDurationError('Enter a valid positive value.');
      valid = false;
    } else {
      setDurationError(null);
    }

    if (!Number.isFinite(parsedInterval) || parsedInterval <= 0 || parsedInterval > 1440) {
      setIntervalError('Enter a valid positive value.');
      valid = false;
    } else {
      setIntervalError(null);
    }

    if (!valid) return;

    await onSave({
      defaultDurationMinutes: parsedDuration,
      defaultReminderIntervalMinutes: parsedInterval,
      defaultReminderMessage:
        message.trim() || 'Hey! Your time is up. Get back to what matters.',
      youtubeFallbackMode: fallbackMode,
    });

    setSaved(true);
    if (savedTimeoutRef.current !== null) {
      window.clearTimeout(savedTimeoutRef.current);
    }
    savedTimeoutRef.current = window.setTimeout(() => {
      savedTimeoutRef.current = null;
      setSaved(false);
    }, 1600);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-3.5" noValidate>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-fg-muted transition-colors hover:bg-fg-soft hover:text-fg-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <span className="text-xs font-semibold text-fg-text">Default Preferences</span>
        <span className="w-12" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <TimerInput
          id="fg-pref-duration"
          label="Default time"
          value={durationStr}
          onChange={(val) => {
            setDurationStr(val);
            if (durationError) setDurationError(null);
          }}
          error={durationError}
        />
        <TimerInput
          id="fg-pref-interval"
          label="Default remind"
          value={intervalStr}
          onChange={(val) => {
            setIntervalStr(val);
            if (intervalError) setIntervalError(null);
          }}
          error={intervalError}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="fg-pref-message"
          className="text-[11px] font-medium tracking-wide text-fg-muted uppercase"
        >
          Default message
        </label>
        <textarea
          id="fg-pref-message"
          rows={2}
          maxLength={240}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full resize-none rounded-lg border border-fg-border bg-fg-white px-3 py-2 text-xs leading-relaxed text-fg-text outline-none focus:border-fg-violet focus:ring-2 focus:ring-fg-violet/15"
        />
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-[11px] font-medium tracking-wide text-fg-muted uppercase">
          If YouTube video is uncertain
        </legend>
        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-fg-border bg-fg-soft p-1">
          <button
            type="button"
            onClick={() => setFallbackMode('count')}
            className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-all ${
              fallbackMode === 'count'
                ? 'bg-fg-white text-fg-violet shadow-2xs ring-1 ring-fg-border'
                : 'text-fg-muted hover:text-fg-text'
            }`}
          >
            Count time
          </button>
          <button
            type="button"
            onClick={() => setFallbackMode('pause')}
            className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-all ${
              fallbackMode === 'pause'
                ? 'bg-fg-white text-fg-violet shadow-2xs ring-1 ring-fg-border'
                : 'text-fg-muted hover:text-fg-text'
            }`}
          >
            Pause timer
          </button>
        </div>
      </fieldset>

      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-fg-muted">Stored locally on device</span>
        <button
          type="submit"
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-fg-white shadow-xs transition-colors ${
            saved ? 'bg-fg-success' : 'bg-fg-violet hover:bg-fg-violet-deep'
          }`}
        >
          {saved ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Saved
            </>
          ) : (
            'Save'
          )}
        </button>
      </div>
    </form>
  );
}
