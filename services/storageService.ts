import {
  DEFAULT_PREFERENCES,
  type BlockedSite,
  type FocusSession,
  type UserPreferences,
} from '@/types';

export const STORAGE_KEYS = {
  blockedSites: 'fg_blocked_sites',
  preferences: 'fg_preferences',
  focusSessions: 'fg_focus_sessions',
} as const;

export type FocusSessionMap = Record<string, FocusSession>;

export async function getBlockedSites(): Promise<BlockedSite[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.blockedSites);
  const raw = result[STORAGE_KEYS.blockedSites];
  if (!Array.isArray(raw)) return [];
  return raw as BlockedSite[];
}

export async function saveBlockedSites(sites: BlockedSite[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.blockedSites]: sites });
}

export async function getPreferences(): Promise<UserPreferences> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.preferences);
  const raw = result[STORAGE_KEYS.preferences] as Partial<UserPreferences> | undefined;
  return {
    ...DEFAULT_PREFERENCES,
    ...raw,
  };
}

export async function savePreferences(prefs: UserPreferences): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.preferences]: prefs });
}

export async function getFocusSessions(): Promise<FocusSessionMap> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.focusSessions);
  const raw = result[STORAGE_KEYS.focusSessions];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as FocusSessionMap;
}

export async function saveFocusSessions(sessions: FocusSessionMap): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.focusSessions]: sessions });
}

export function getNextRuleId(existing: BlockedSite[]): number {
  const usedIds = new Set(existing.map((s) => s.ruleId));
  let id = 1;
  while (usedIds.has(id)) {
    id += 1;
  }
  return id;
}
