import {
  KeywordYouTubeClassifier,
  extractYouTubeVideoId,
  isYouTubeHost,
  isYouTubeShortsUrl,
  isYouTubeWatchUrl,
  type YouTubeClassificationResult,
  type YouTubeContentClassifier,
  type YouTubeVideoMetadata,
} from '@/utils/youtubeClassifier';

let activeClassifier: YouTubeContentClassifier = new KeywordYouTubeClassifier();

/**
 * Allows replacing the default keyword classifier with another implementation
 * (e.g. an optional user-configured server-side AI classifier) in the future.
 */
export function setYouTubeClassifier(classifier: YouTubeContentClassifier): void {
  activeClassifier = classifier;
}

export function isOnYouTube(): boolean {
  return isYouTubeHost(window.location.hostname);
}

function getText(selectors: string[]): string {
  for (const selector of selectors) {
    const el = document.querySelector(selector);
    const text = el?.textContent?.trim();
    if (text) return text;
  }
  return '';
}

function readMetaContent(selectors: string[]): string {
  for (const selector of selectors) {
    const el = document.querySelector(selector);
    const content = el?.getAttribute('content')?.trim();
    if (content) return content;
  }
  return '';
}

function readJsonLdMetadata(): { title?: string; description?: string; channel?: string; genre?: string } {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent || '') as Record<string, unknown>;
      if (data['@type'] === 'VideoObject') {
        const author = data.author as { name?: string } | string | undefined;
        return {
          title: typeof data.name === 'string' ? data.name : undefined,
          description: typeof data.description === 'string' ? data.description : undefined,
          channel:
            typeof author === 'string'
              ? author
              : author && typeof author.name === 'string'
                ? author.name
                : undefined,
          genre: typeof data.genre === 'string' ? data.genre : undefined,
        };
      }
    } catch {
      // Ignore malformed JSON-LD blocks on host page.
    }
  }
  return {};
}

export function extractYouTubeMetadata(): YouTubeVideoMetadata {
  const url = window.location.href;
  const isShorts = isYouTubeShortsUrl(url);
  const isWatchPage = isYouTubeWatchUrl(url);
  const videoId = extractYouTubeVideoId(url);

  if (!isWatchPage || isShorts) {
    return {
      url,
      videoId,
      title: document.title.replace(/\s*-\s*YouTube$/i, '').trim(),
      description: '',
      channelName: '',
      category: '',
      isShorts,
      isWatchPage,
    };
  }

  // On YouTube SPA navigation, static <head> meta/JSON-LD tags can stay stale from
  // the previous video. Only trust them when og:url matches the current video ID.
  const ogUrl = readMetaContent(['meta[property="og:url"]']);
  const ogVideoId = ogUrl ? extractYouTubeVideoId(ogUrl) : null;
  const headMetaMatchesCurrent = Boolean(videoId && ogVideoId && ogVideoId === videoId);
  const ld = headMetaMatchesCurrent ? readJsonLdMetadata() : {};

  const title =
    getText([
      'ytd-watch-metadata h1 yt-formatted-string',
      'h1.ytd-watch-metadata',
      '#title h1 yt-formatted-string',
      'h1.title',
    ]) ||
    (headMetaMatchesCurrent
      ? readMetaContent(['meta[property="og:title"]', 'meta[name="title"]']) || ld.title
      : '') ||
    document.title.replace(/\s*-\s*YouTube$/i, '').trim();

  const description =
    getText([
      'ytd-watch-metadata #description-inline-expander',
      '#description-inner',
      'ytd-text-inline-expander#description-inline-expander',
      '#description',
    ]) ||
    (headMetaMatchesCurrent
      ? readMetaContent(['meta[property="og:description"]', 'meta[name="description"]']) ||
        ld.description
      : '') ||
    '';

  const channelName =
    getText([
      'ytd-watch-metadata #owner ytd-channel-name a',
      'ytd-video-owner-renderer ytd-channel-name a',
      '#owner #channel-name a',
      '#upload-info ytd-channel-name a',
    ]) ||
    ld.channel ||
    '';

  const category =
    (headMetaMatchesCurrent ? readMetaContent(['meta[itemprop="genre"]']) || ld.genre : '') || '';

  return {
    url,
    videoId,
    title,
    description: description.slice(0, 1500),
    channelName,
    category,
    isShorts,
    isWatchPage,
  };
}

export function classifyCurrentYouTubePage(): YouTubeClassificationResult {
  const metadata = extractYouTubeMetadata();
  return activeClassifier.classify(metadata);
}

/**
 * Playback lock: pauses YouTube <video> elements when the FocusOn reminder
 * overlay appears, and prevents playback (including dynamically swapped videos)
 * from resuming until the overlay closes.
 */
let playbackLockActive = false;

function onDocumentPlayCapture(event: Event): void {
  if (!playbackLockActive) return;
  const target = event.target;
  if (target instanceof HTMLVideoElement && typeof target.pause === 'function') {
    target.pause();
  }
}

export function pauseAndLockYouTubeVideos(): void {
  if (!isOnYouTube()) return;
  if (!playbackLockActive) {
    document.addEventListener('play', onDocumentPlayCapture, true);
  }
  playbackLockActive = true;

  const videos = document.querySelectorAll<HTMLVideoElement>('video');
  for (const video of videos) {
    if (!video.paused) {
      video.pause();
    }
  }
}

export function unlockYouTubeVideos(): void {
  if (playbackLockActive) {
    document.removeEventListener('play', onDocumentPlayCapture, true);
  }
  playbackLockActive = false;
}

/**
 * Watches YouTube SPA navigation using lightweight native YouTube events
 * (no heavy MutationObserver on document.body).
 */
export function startYouTubeObserver(
  onClassificationChange: (result: YouTubeClassificationResult) => void,
): () => void {
  if (!isOnYouTube()) return () => undefined;

  let lastSignature = '';
  let lastUrl = '';
  let timer1: number | null = null;
  let timer2: number | null = null;

  function clearTimers() {
    if (timer1 !== null) {
      window.clearTimeout(timer1);
      timer1 = null;
    }
    if (timer2 !== null) {
      window.clearTimeout(timer2);
      timer2 = null;
    }
  }

  function evaluate() {
    const result = classifyCurrentYouTubePage();
    const currentUrl = window.location.href;
    const signature = `${currentUrl}|${result.kind}|${result.reason}`;
    if (signature !== lastSignature) {
      lastSignature = signature;
      onClassificationChange(result);
    }
  }

  function scheduleEvaluation() {
    clearTimers();
    const urlChanged = window.location.href !== lastUrl;
    lastUrl = window.location.href;
    // Short debounce lets YouTube populate title/owner/description after SPA transition
    timer1 = window.setTimeout(evaluate, urlChanged ? 450 : 250);
    // One follow-up pass for slower watch-page metadata hydration
    if (isYouTubeWatchUrl(window.location.href)) {
      timer2 = window.setTimeout(evaluate, 1500);
    }
  }

  const handleNavigate = () => scheduleEvaluation();

  document.addEventListener('yt-navigate-finish', handleNavigate);
  document.addEventListener('yt-page-data-updated', handleNavigate);
  window.addEventListener('popstate', handleNavigate);

  scheduleEvaluation();

  return () => {
    clearTimers();
    document.removeEventListener('yt-navigate-finish', handleNavigate);
    document.removeEventListener('yt-page-data-updated', handleNavigate);
    window.removeEventListener('popstate', handleNavigate);
    unlockYouTubeVideos();
  };
}
