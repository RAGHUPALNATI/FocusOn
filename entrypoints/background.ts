import { syncBlockingRules, addBlockedSite, removeBlockedSite } from '@/services/blockingService';
import { STORAGE_KEYS } from '@/services/storageService';
import type { BlockingResponse, ExtensionMessage } from '@/types';

let syncChain: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = syncChain.then(task, task);
  syncChain = result.catch(() => undefined);
  return result;
}

function scheduleRuleSync(reason: string) {
  void enqueue(async () => {
    const synced = await syncBlockingRules();
    console.log(`[FocusGuard] Synced ${synced.length} blocking rule(s) (${reason}).`);
  }).catch((err) => {
    console.error(`[FocusGuard] Failed to sync blocking rules (${reason}):`, err);
  });
}

export default defineBackground(() => {
  console.log('[FocusGuard] Background service worker initialized.');

  // Ensure dynamic rules match storage on every service worker startup
  scheduleRuleSync('worker-init');

  chrome.runtime.onInstalled.addListener((details) => {
    console.log('[FocusGuard] Installed/Updated:', details.reason);
    scheduleRuleSync(`onInstalled:${details.reason}`);
  });

  chrome.runtime.onStartup.addListener(() => {
    scheduleRuleSync('onStartup');
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes[STORAGE_KEYS.blockedSites]) {
      scheduleRuleSync('storage-changed');
    }
  });

  chrome.runtime.onMessage.addListener(
    (message: ExtensionMessage, _sender, sendResponse: (res: BlockingResponse) => void) => {
      if (message?.type === 'BLOCK_ADD') {
        void enqueue(() => addBlockedSite(message.domain))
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
        void enqueue(() => removeBlockedSite(message.domain))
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
        void enqueue(() => syncBlockingRules())
          .then((sites) => sendResponse({ ok: true, sites }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to sync rules',
            }),
          );
        return true;
      }

      return false;
    },
  );
});
