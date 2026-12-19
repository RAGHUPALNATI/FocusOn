export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  main() {
    function sendVisibility() {
      try {
        void chrome.runtime.sendMessage({
          type: 'PAGE_VISIBILITY',
          hidden: document.visibilityState === 'hidden',
        }).catch(() => {
          // Extension context may be idle/reloaded; safe to ignore.
        });
      } catch {
        // Extension context invalidated after reload.
      }
    }

    document.addEventListener('visibilitychange', sendVisibility);
    sendVisibility();
  },
});
