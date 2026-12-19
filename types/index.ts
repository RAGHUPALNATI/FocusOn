export type PopupTab = 'block' | 'focus';

export interface BlockedSite {
  domain: string;
  ruleId: number;
  addedAt: number;
}

export type TimerStatus = 'running' | 'paused' | 'expired' | 'snoozed';

export type PauseReason = 'tab_inactive' | 'window_unfocused' | 'page_hidden' | 'youtube_educational';

export interface FocusSession {
  tabId: number;
  domain: string;
  durationMs: number;
  remainingMs: number;
  reminderIntervalMs: number;
  reminderRemainingMs: number;
  message: string;
  status: TimerStatus;
  pauseReasons: PauseReason[];
  lastTickAt: number | null;
  startedAt: number;
  isYouTube: boolean;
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

export type ExtensionMessage =
  | { type: 'BLOCK_ADD'; domain: string }
  | { type: 'BLOCK_REMOVE'; domain: string }
  | { type: 'BLOCK_SYNC' };

export type BlockingResponse =
  | { ok: true; sites: BlockedSite[] }
  | { ok: false; error: string };
