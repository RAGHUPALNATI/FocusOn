import { addBlockedSite, removeBlockedSite, syncBlockingRules } from '@/services/blockingService';
import { STORAGE_KEYS } from '@/services/storageService';
import {
  acknowledgeReminder,
  getSessionForTab,
  handleDomainBlocked,
  handlePageVisibility,
  handleTabRemoved,
  handleTabUpdated,
  handleYouTubeContentState,
  isTimerAlarm,
  reapplyYouTubeFallbackPreference,
  reconcileAllSessions,
  registerExpiryRunner,
  registerOnReminderDue,
  registerOnReminderHide,
  sendOverlayMessage,
  setActivePopupTabId,
  snoozeReminder,
  startTimer,
  stopTimer,
  syncFocusFlags,
} from '@/services/timerService';
import type { BlockingResponse, ExtensionMessage, TimerResponse } from '@/types';

let ruleChain: Promise<unknown> = Promise.resolve();
let timerChain: Promise<unknown> = Promise.resolve();

function enqueueRule<T>(task: () => Promise<T>): Promise<T> {
  const result = ruleChain.then(task, task);
  ruleChain = result.catch(() => undefined);
  return result;
}

function enqueueTimer<T>(task: () => Promise<T>): Promise<T> {
  const result = timerChain.then(task, task);
  timerChain = result.catch(() => undefined);
  return result;
}

function scheduleRuleSync(reason: string) {
  void enqueueRule(async () => {
    const synced = await syncBlockingRules();
    console.log(`[FocusOn] Synced ${synced.length} blocking rule(s) (${reason}).`);
  }).catch((err) => {
    console.error(`[FocusOn] Failed to sync blocking rules (${reason}):`, err);
  });
}

function scheduleTimerSync(reason: string) {
  void enqueueTimer(() => syncFocusFlags()).catch((err) => {
    console.error(`[FocusOn] Timer sync failed (${reason}):`, err);
  });
}

export default defineBackground(() => {
  console.log('[FocusOn] Background service worker initialized.');

  // Route local expiry timeouts through the serialized timer queue
  registerExpiryRunner(() => {
    void enqueueTimer(() => reconcileAllSessions()).catch((err) => {
      console.error('[FocusOn] Timeout reconciliation failed:', err);
    });
  });

  // Wire center-screen reminder overlay lifecycle
  registerOnReminderDue((session) => {
    void sendOverlayMessage(
      session.tabId,
      {
        type: 'REMINDER_SHOW',
        payload: {
          message: session.message,
          reminderIntervalMs: session.reminderIntervalMs,
          domain: session.domain,
        },
      },
      true,
    );
  });

  registerOnReminderHide((tabId) => {
    void sendOverlayMessage(tabId, { type: 'REMINDER_HIDE' }, false);
  });

  // Recover dynamic rules and persisted tab timers on every service worker startup
  scheduleRuleSync('worker-init');
  scheduleTimerSync('worker-init');

  chrome.runtime.onInstalled.addListener((details) => {
    console.log('[FocusOn] Installed/Updated:', details.reason);
    scheduleRuleSync(`onInstalled:${details.reason}`);
    scheduleTimerSync(`onInstalled:${details.reason}`);
  });

  chrome.runtime.onStartup.addListener(() => {
    scheduleRuleSync('onStartup');
    scheduleTimerSync('onStartup');
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes[STORAGE_KEYS.blockedSites]) {
      scheduleRuleSync('storage-changed');
    }
    if (areaName === 'local' && changes[STORAGE_KEYS.preferences]) {
      void enqueueTimer(() => reapplyYouTubeFallbackPreference()).catch((err) => {
        console.error('[FocusOn] Failed to reapply YouTube preference:', err);
      });
    }
  });

  // Track open extension popup lifecycle so Windows Chrome popup focus quirks
  // do not spuriously pause the timer while the user watches the live countdown.
  let activePopupPort: chrome.runtime.Port | null = null;
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== 'focuson-popup' || port.sender?.id !== chrome.runtime.id) return;
    activePopupPort = port;

    port.onMessage.addListener((msg: { type?: string; tabId?: number }) => {
      if (activePopupPort !== port) return;
      if (msg?.type === 'POPUP_TAB' && typeof msg.tabId === 'number') {
        setActivePopupTabId(msg.tabId);
        scheduleTimerSync('popup-open');
      }
    });

    port.onDisconnect.addListener(() => {
      if (activePopupPort !== port) return;
      activePopupPort = null;
      setActivePopupTabId(null);
      scheduleTimerSync('popup-close');
    });
  });

  // Tab & window focus tracking for per-tab Focus Mode timers
  chrome.tabs.onActivated.addListener(() => {
    scheduleTimerSync('tabs.onActivated');
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    void enqueueTimer(() => handleTabRemoved(tabId)).catch((err) => {
      console.error('[FocusOn] Failed to remove timer on tab close:', err);
    });
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.url) {
      void enqueueTimer(() => handleTabUpdated(tabId, changeInfo)).catch((err) => {
        console.error('[FocusOn] Failed to handle tab URL update:', err);
      });
    }
  });

  chrome.windows.onFocusChanged.addListener(() => {
    scheduleTimerSync('windows.onFocusChanged');
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (isTimerAlarm(alarm.name)) {
      void enqueueTimer(() => reconcileAllSessions()).catch((err) => {
        console.error('[FocusOn] Alarm reconciliation failed:', err);
      });
    }
  });

  chrome.runtime.onMessage.addListener(
    (
      message: ExtensionMessage,
      sender,
      sendResponse: (res: BlockingResponse | TimerResponse) => void,
    ) => {
      // Only accept messages originating from this extension
      if (sender.id !== chrome.runtime.id || !message || typeof message.type !== 'string') {
        return false;
      }

      if (message.type === 'BLOCK_ADD') {
        if (typeof message.domain !== 'string') {
          sendResponse({ ok: false, error: 'Invalid domain' });
          return false;
        }
        void enqueueRule(async () => {
          const sites = await addBlockedSite(message.domain);
          await enqueueTimer(() => handleDomainBlocked(message.domain));
          return sites;
        })
          .then((sites) => sendResponse({ ok: true, sites }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to block site',
            }),
          );
        return true;
      }

      if (message?.type === 'BLOCK_REMOVE') {
        if (typeof message.domain !== 'string') {
          sendResponse({ ok: false, error: 'Invalid domain' });
          return false;
        }
        void enqueueRule(() => removeBlockedSite(message.domain))
          .then((sites) => sendResponse({ ok: true, sites }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to unblock site',
            }),
          );
        return true;
      }

      if (message?.type === 'BLOCK_SYNC') {
        void enqueueRule(() => syncBlockingRules())
          .then((sites) => sendResponse({ ok: true, sites }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to sync rules',
            }),
          );
        return true;
      }

      if (message?.type === 'TIMER_GET') {
        void enqueueTimer(() => getSessionForTab(message.tabId))
          .then((session) => sendResponse({ ok: true, session }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to load timer state',
            }),
          );
        return true;
      }

      if (message?.type === 'TIMER_GET_SELF') {
        const tabId = sender.tab?.id;
        if (tabId === undefined) {
          sendResponse({ ok: true, session: null });
          return false;
        }
        void enqueueTimer(() => getSessionForTab(tabId))
          .then((session) => sendResponse({ ok: true, session }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to load timer state',
            }),
          );
        return true;
      }

      if (message?.type === 'TIMER_START') {
        const invokedFromPopup = sender.tab === undefined;
        void enqueueTimer(async () => {
          const session = await startTimer(message.payload, invokedFromPopup);
          if (session.isYouTube) {
            void sendOverlayMessage(session.tabId, { type: 'YOUTUBE_REQUEST_CLASSIFY' }, true);
          }
          return session;
        })
          .then((session) => sendResponse({ ok: true, session }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to start timer',
            }),
          );
        return true;
      }

      if (message?.type === 'TIMER_STOP') {
        void enqueueTimer(() => stopTimer(message.tabId))
          .then(() => sendResponse({ ok: true, session: null }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to stop timer',
            }),
          );
        return true;
      }

      if (message?.type === 'REMINDER_OKAY') {
        const tabId = message.tabId ?? sender.tab?.id;
        if (tabId === undefined) {
          sendResponse({ ok: false, error: 'Missing tab ID' });
          return false;
        }
        void enqueueTimer(() => acknowledgeReminder(tabId))
          .then(() => sendResponse({ ok: true, session: null }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to dismiss reminder',
            }),
          );
        return true;
      }

      if (message?.type === 'REMINDER_SNOOZE') {
        const tabId = message.tabId ?? sender.tab?.id;
        if (tabId === undefined) {
          sendResponse({ ok: false, error: 'Missing tab ID' });
          return false;
        }
        void enqueueTimer(() => snoozeReminder(tabId))
          .then((session) => sendResponse({ ok: true, session }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to snooze reminder',
            }),
          );
        return true;
      }

      if (message?.type === 'PAGE_VISIBILITY') {
        const tabId = sender.tab?.id;
        if (tabId !== undefined) {
          void enqueueTimer(() => handlePageVisibility(tabId, message.hidden)).catch((err) => {
            console.error('[FocusOn] Visibility update failed:', err);
          });
        }
        return false;
      }

      if (message?.type === 'YOUTUBE_CONTENT_STATE') {
        const tabId = sender.tab?.id;
        if (tabId !== undefined) {
          void enqueueTimer(() => handleYouTubeContentState(tabId, message.payload)).catch(
            (err) => {
              console.error('[FocusOn] YouTube classification update failed:', err);
            },
          );
        }
        return false;
      }

      return false;
    },
  );
});
