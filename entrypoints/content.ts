import { hideReminderOverlay, showReminderOverlay } from '@/components/ReminderOverlay';
import {
  classifyCurrentYouTubePage,
  isOnYouTube,
  pauseAndLockYouTubeVideos,
  startYouTubeObserver,
  unlockYouTubeVideos,
} from '@/services/youtubeService';
import type { ExtensionMessage, TimerResponse } from '@/types';

const GUARD_KEY = '__focuson_content_initialized__';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  main() {
    // Prevent duplicate listeners when background injects script into pre-existing tabs
    const win = window as unknown as Record<string, boolean>;
    if (win[GUARD_KEY]) return;
    win[GUARD_KEY] = true;

    const onYouTube = isOnYouTube();

    function safeSendMessage(message: ExtensionMessage) {
      try {
        void chrome.runtime.sendMessage(message).catch(() => {
          // Extension context may be idle/reloaded; safe to ignore.
        });
      } catch {
        // Extension context invalidated after reload.
      }
    }

    function sendVisibility() {
      safeSendMessage({
        type: 'PAGE_VISIBILITY',
        hidden: document.visibilityState === 'hidden',
      });
    }

    function sendYouTubeClassification() {
      if (!onYouTube) return;
      const result = classifyCurrentYouTubePage();
      safeSendMessage({
        type: 'YOUTUBE_CONTENT_STATE',
        payload: {
          kind: result.kind,
          reason: result.reason,
          classifierId: result.classifierId,
        },
      });
    }

    function presentReminder(payload: {
      message: string;
      reminderIntervalMs: number;
      domain?: string;
    }) {
      // Only control video playback on YouTube — never interfere with other websites
      if (onYouTube) {
        pauseAndLockYouTubeVideos();
      }

      showReminderOverlay({
        message: payload.message,
        reminderIntervalMs: payload.reminderIntervalMs,
        domain: payload.domain,
        onOkay: () => {
          if (onYouTube) unlockYouTubeVideos();
          safeSendMessage({ type: 'REMINDER_OKAY' });
        },
        onRemindMe: () => {
          if (onYouTube) unlockYouTubeVideos();
          safeSendMessage({ type: 'REMINDER_SNOOZE' });
        },
      });
    }

    function dismissReminder() {
      if (onYouTube) {
        unlockYouTubeVideos();
      }
      hideReminderOverlay();
    }

    chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
      if (message?.type === 'REMINDER_SHOW') {
        presentReminder(message.payload);
      } else if (message?.type === 'REMINDER_HIDE') {
        dismissReminder();
      } else if (message?.type === 'YOUTUBE_REQUEST_CLASSIFY') {
        sendYouTubeClassification();
      }
    });

    // If this page reloaded while a reminder was already due, re-display it
    try {
      void (chrome.runtime.sendMessage({
        type: 'TIMER_GET_SELF',
      } satisfies ExtensionMessage) as Promise<TimerResponse | undefined>)
        .then((res) => {
          if (res?.ok && res.session?.phase === 'reminder_due') {
            presentReminder({
              message: res.session.message,
              reminderIntervalMs: res.session.reminderIntervalMs,
              domain: res.session.domain,
            });
          }
        })
        .catch(() => undefined);
    } catch {
      // Ignore invalidated context.
    }

    if (onYouTube) {
      startYouTubeObserver((result) => {
        safeSendMessage({
          type: 'YOUTUBE_CONTENT_STATE',
          payload: {
            kind: result.kind,
            reason: result.reason,
            classifierId: result.classifierId,
          },
        });
      });
    }

    document.addEventListener('visibilitychange', sendVisibility);
    sendVisibility();
  },
});
