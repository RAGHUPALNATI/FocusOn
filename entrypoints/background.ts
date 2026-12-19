export default defineBackground(() => {
  console.log('[FocusGuard] Background service worker initialized.');

  chrome.runtime.onInstalled.addListener((details) => {
    console.log('[FocusGuard] Installed/Updated:', details.reason);
  });
});
