import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Settings, ShieldBan } from 'lucide-react';
import { BlockSites } from '@/components/BlockSites';
import { FocusMode } from '@/components/FocusMode';
import { SettingsPanel } from '@/components/SettingsPanel';
import {
  STORAGE_KEYS,
  getBlockedSites,
  getPreferences,
  savePreferences,
  type FocusSessionMap,
} from '@/services/storageService';
import { getActiveTabInfo, type ActiveTabInfo } from '@/services/tabService';
import {
  DEFAULT_PREFERENCES,
  type BlockedSite,
  type BlockingResponse,
  type ExtensionMessage,
  type FocusSession,
  type PopupTab,
  type TimerResponse,
  type UserPreferences,
} from '@/types';
import { isDomainMatch } from '@/utils/domainUtils';

export default function App() {
  const [activeTab, setActiveTab] = useState<PopupTab>('block');
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [tabInfo, setTabInfo] = useState<ActiveTabInfo>({
    tabId: null,
    url: null,
    domain: null,
    isSystemPage: true,
    isBlockedPage: false,
    isYouTube: false,
  });
  const [blockedSites, setBlockedSites] = useState<BlockedSite[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [session, setSession] = useState<FocusSession | null>(null);
  const noticeTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimeoutRef.current !== null) {
        window.clearTimeout(noticeTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialState() {
      try {
        const [active, sites, prefs] = await Promise.all([
          getActiveTabInfo(),
          getBlockedSites(),
          getPreferences(),
        ]);

        let activeSession: FocusSession | null = null;
        if (active.tabId !== null) {
          const timerRes = (await chrome.runtime.sendMessage({
            type: 'TIMER_GET',
            tabId: active.tabId,
          } satisfies ExtensionMessage)) as TimerResponse | undefined;
          if (timerRes?.ok) {
            activeSession = timerRes.session;
          }
        }

        if (!cancelled) {
          setTabInfo(active);
          setBlockedSites(sites);
          setPreferences(prefs);
          setSession(activeSession);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInitialState();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep a lightweight port open while the popup is visible so the background
  // does not treat Windows Chrome's popup focus change as leaving Chrome.
  useEffect(() => {
    const tabId = tabInfo.tabId;
    if (tabId === null) return;

    let port: chrome.runtime.Port | null = null;
    try {
      port = chrome.runtime.connect({ name: 'focuson-popup' });
      port.postMessage({ type: 'POPUP_TAB', tabId });
    } catch {
      port = null;
    }

    return () => {
      try {
        port?.disconnect();
      } catch {
        // Ignore already-disconnected port on popup teardown.
      }
    };
  }, [tabInfo.tabId]);

  // Keep popup instantly synchronized with background session updates
  // (pause/resume, YouTube classification, snooze, expiry, or removal)
  // without polling storage writes every second.
  useEffect(() => {
    const tabId = tabInfo.tabId;
    if (tabId === null) return;

    function handleStorageChange(
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) {
      if (areaName !== 'local') return;
      const change = changes[STORAGE_KEYS.focusSessions];
      if (!change) return;

      const sessions = change.newValue as FocusSessionMap | undefined;
      const nextSession =
        sessions && typeof sessions === 'object' ? (sessions[String(tabId)] ?? null) : null;
      setSession(nextSession);
    }

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [tabInfo.tabId]);

  const handleCountdownElapsed = useCallback(async () => {
    const tabId = tabInfo.tabId;
    if (tabId === null) return;
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'TIMER_GET',
        tabId,
      } satisfies ExtensionMessage)) as TimerResponse | undefined;
      if (response?.ok) {
        setSession(response.session);
      }
    } catch {
      // Background alarm/timeout will still reconcile expiry.
    }
  }, [tabInfo.tabId]);

  function flashNotice(text: string) {
    if (noticeTimeoutRef.current !== null) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    setStatusNotice(text);
    noticeTimeoutRef.current = window.setTimeout(() => {
      noticeTimeoutRef.current = null;
      setStatusNotice((prev) => (prev === text ? null : prev));
    }, 2400);
  }

  async function sendBlockingMessage(message: ExtensionMessage): Promise<BlockedSite[]> {
    const response = (await chrome.runtime.sendMessage(message)) as BlockingResponse | undefined;
    if (!response || !response.ok) {
      throw new Error(response?.error ?? 'Could not communicate with FocusOn background.');
    }
    return response.sites;
  }

  async function handleAddSite(domain: string) {
    const next = await sendBlockingMessage({ type: 'BLOCK_ADD', domain });
    setBlockedSites(next);
    if (tabInfo.domain && (tabInfo.domain === domain || tabInfo.domain.endsWith(`.${domain}`))) {
      setSession(null);
    }
    flashNotice(`Blocked ${domain} and subdomains`);
  }

  async function handleRemoveSite(domain: string) {
    const next = await sendBlockingMessage({ type: 'BLOCK_REMOVE', domain });
    setBlockedSites(next);
    if (tabInfo.isBlockedPage && tabInfo.domain === domain) {
      setTabInfo((prev) => ({ ...prev, isBlockedPage: false }));
    }
    flashNotice(`Unblocked ${domain}`);
  }

  async function handleSavePreferences(next: UserPreferences) {
    await savePreferences(next);
    setPreferences(next);
  }

  async function sendTimerMessage(message: ExtensionMessage): Promise<FocusSession | null> {
    const response = (await chrome.runtime.sendMessage(message)) as TimerResponse | undefined;
    if (!response || !response.ok) {
      throw new Error(response?.error ?? 'Could not communicate with FocusOn background.');
    }
    return response.session;
  }

  async function handleStartTimer(config: {
    durationMinutes: number;
    reminderIntervalMinutes: number;
    message: string;
  }) {
    if (tabInfo.tabId === null || !tabInfo.domain) {
      throw new Error('Open a regular website tab to start a timer.');
    }

    const nextSession = await sendTimerMessage({
      type: 'TIMER_START',
      payload: {
        tabId: tabInfo.tabId,
        domain: tabInfo.domain,
        durationMinutes: config.durationMinutes,
        reminderIntervalMinutes: config.reminderIntervalMinutes,
        message: config.message,
        isYouTube: tabInfo.isYouTube,
      },
    });
    setSession(nextSession);
    flashNotice(`Timer started for ${tabInfo.domain}`);
  }

  async function handleStopTimer() {
    if (tabInfo.tabId === null) return;
    try {
      await sendTimerMessage({ type: 'TIMER_STOP', tabId: tabInfo.tabId });
      setSession(null);
      flashNotice('Focus timer deactivated');
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Could not deactivate timer');
    }
  }

  async function handleOkayReminder() {
    if (tabInfo.tabId === null) return;
    try {
      await sendTimerMessage({ type: 'REMINDER_OKAY', tabId: tabInfo.tabId });
      setSession(null);
      flashNotice('Focus session completed');
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Could not dismiss reminder');
    }
  }

  async function handleRemindMe() {
    if (tabInfo.tabId === null) return;
    try {
      const nextSession = await sendTimerMessage({ type: 'REMINDER_SNOOZE', tabId: tabInfo.tabId });
      setSession(nextSession);
      flashNotice('Reminder snoozed');
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Could not snooze reminder');
    }
  }

  const isCurrentBlocked =
    tabInfo.domain !== null &&
    blockedSites.some((site) => isDomainMatch(tabInfo.domain!, site.domain));

  return (
    <div className="flex min-h-[460px] w-[380px] flex-col bg-fg-white text-fg-text">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-fg-border px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-fg-violet shadow-xs">
            <svg viewBox="0 0 128 128" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M64 16L26 33V62C26 86 42 107.5 64 114C86 107.5 102 86 102 62V33L64 16Z"
                fill="#FFFFFF"
              />
              <circle cx="64" cy="63" r="20" fill="#F0EBFF" stroke="#7655D9" strokeWidth="7" />
              <path
                d="M64 51V63.5L73 68.5"
                stroke="#6241C8"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-[15px] leading-tight font-semibold tracking-tight text-fg-text">
              FocusOn
            </h1>
            <p className="text-[11px] text-fg-muted">Stay focused on what matters</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowSettings((prev) => !prev)}
          aria-label={showSettings ? 'Close settings' : 'Open settings'}
          title={showSettings ? 'Close settings' : 'Settings'}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            showSettings
              ? 'bg-fg-violet-light text-fg-violet'
              : 'text-fg-muted hover:bg-fg-soft hover:text-fg-text'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>
      </header>

      {/* Navigation Tabs */}
      {!showSettings && (
        <nav className="px-4 pt-3" aria-label="FocusOn sections">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-fg-border bg-fg-soft p-1">
            <button
              type="button"
              onClick={() => setActiveTab('block')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                activeTab === 'block'
                  ? 'bg-fg-white text-fg-violet shadow-2xs ring-1 ring-fg-border/80'
                  : 'text-fg-muted hover:text-fg-text'
              }`}
            >
              <ShieldBan className="h-3.5 w-3.5" />
              Block Sites
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('focus')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                activeTab === 'focus'
                  ? 'bg-fg-white text-fg-violet shadow-2xs ring-1 ring-fg-border/80'
                  : 'text-fg-muted hover:text-fg-text'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Focus Mode
            </button>
          </div>
        </nav>
      )}

      {/* Main content */}
      <main className="flex flex-1 flex-col p-4">
        {loading ? (
          <div className="flex flex-1 items-center justify-center text-xs text-fg-muted">
            Loading...
          </div>
        ) : showSettings ? (
          <SettingsPanel
            preferences={preferences}
            onSave={handleSavePreferences}
            onClose={() => setShowSettings(false)}
          />
        ) : activeTab === 'block' ? (
          <BlockSites
            currentDomain={tabInfo.domain}
            isSystemPage={tabInfo.isSystemPage}
            blockedSites={blockedSites}
            onAddSite={handleAddSite}
            onRemoveSite={handleRemoveSite}
          />
        ) : (
          <FocusMode
            currentDomain={tabInfo.domain}
            isSystemPage={tabInfo.isSystemPage}
            isYouTube={tabInfo.isYouTube}
            isBlocked={isCurrentBlocked}
            session={session}
            preferences={preferences}
            onStartTimer={handleStartTimer}
            onStopTimer={handleStopTimer}
            onOkayReminder={handleOkayReminder}
            onRemindMe={handleRemindMe}
            onCountdownElapsed={handleCountdownElapsed}
          />
        )}

        {statusNotice && (
          <div
            role="status"
            className="mt-2.5 rounded-lg border border-fg-violet/20 bg-fg-violet-light px-3 py-1.5 text-center text-[11px] font-medium text-fg-violet"
          >
            {statusNotice}
          </div>
        )}
      </main>
    </div>
  );
}
