export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  main() {
    // Phase 1 shell — Focus Mode reminder overlay and YouTube detection
    // will be attached in Phases 5 and 6.
  },
});
