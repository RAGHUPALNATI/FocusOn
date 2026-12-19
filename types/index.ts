export type PopupTab = 'block' | 'focus';

export interface BlockedSite {
  domain: string;
  ruleId: number;
  addedAt: number;
}

export type TimerStatus = 'running' | 'paused' | 'expired' | 'snoozed';

export type SessionPhase = 'focus' | 'reminder_wait' | 'reminder_due';

export type PauseReason =
  | 'tab_inactive'
  | 'window_unfocused'
  | 'page_hidden'
  | 'youtube_educational';

export interface YouTubeSessionMeta {
  kind: 'educational' | 'recreational' | 'uncertain';
  reason: string;
  classifierId: string;
}

export interface FocusSession {
  tabId: number;
  domain: string;
  durationMs: number;
  remainingMs: number;
  reminderIntervalMs: number;
  reminderRemainingMs: number;
  message: string;
  phase: SessionPhase;
  status: TimerStatus;
  pauseReasons: PauseReason[];
  lastTickAt: number | null;
  startedAt: number;
  isYouTube: boolean;
  youtubeMeta?: YouTubeSessionMeta;
}

export interface UserPreferences {
  defaultDurationMinutes: number;
  defaultReminderIntervalMinutes: number;
  defaultReminderMessage: string;
  youtubeFallbackMode: 'count' | 'pause';
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultDurationMinutes: 25,
  defaultReminderIntervalMinutes: 5,
  defaultReminderMessage: 'Hey! Your time is up. Get back to what matters.',
  youtubeFallbackMode: 'count',
};

export interface StartTimerPayload {
  tabId: number;
  domain: string;
  durationMinutes: number;
  reminderIntervalMinutes: number;
  message: string;
  isYouTube: boolean;
}

export type ExtensionMessage =
  | { type: 'BLOCK_ADD'; domain: string }
  | { type: 'BLOCK_REMOVE'; domain: string }
  | { type: 'BLOCK_SYNC' }
  | { type: 'TIMER_GET'; tabId: number }
  | { type: 'TIMER_GET_SELF' }
  | { type: 'TIMER_START'; payload: StartTimerPayload }
  | { type: 'TIMER_STOP'; tabId: number }
  | { type: 'REMINDER_OKAY'; tabId?: number }
  | { type: 'REMINDER_SNOOZE'; tabId?: number }
  | { type: 'REMINDER_SHOW'; payload: { message: string; reminderIntervalMs: number; domain: string } }
  | { type: 'REMINDER_HIDE' }
  | { type: 'PAGE_VISIBILITY'; hidden: boolean }
  | { type: 'YOUTUBE_CONTENT_STATE'; payload: YouTubeSessionMeta }
  | { type: 'YOUTUBE_REQUEST_CLASSIFY' };

export type BlockingResponse =
  | { ok: true; sites: BlockedSite[] }
  | { ok: false; error: string };

export type TimerResponse =
  | { ok: true; session: FocusSession | null }
  | { ok: false; error: string };
