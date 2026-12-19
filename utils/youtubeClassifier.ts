export type YouTubeContentKind = 'educational' | 'recreational' | 'uncertain';

export interface YouTubeVideoMetadata {
  url: string;
  videoId: string | null;
  title: string;
  description: string;
  channelName: string;
  category: string;
  isShorts: boolean;
  isWatchPage: boolean;
}

export interface YouTubeClassificationResult {
  kind: YouTubeContentKind;
  confidence: 'high' | 'medium' | 'low';
  score: number;
  reason: string;
  classifierId: string;
}

/**
 * Modular classifier interface so future AI-based classifiers can be plugged in
 * without embedding secret API keys in the extension client or changing callers.
 */
export interface YouTubeContentClassifier {
  readonly id: string;
  classify(metadata: YouTubeVideoMetadata): YouTubeClassificationResult;
}

export interface KeywordClassifierConfig {
  educationalKeywords: string[];
  recreationalKeywords: string[];
  educationalChannels: string[];
  educationalCategories: string[];
  recreationalCategories: string[];
  decisionThreshold: number;
}

export const DEFAULT_YOUTUBE_CLASSIFIER_CONFIG: KeywordClassifierConfig = {
  educationalKeywords: [
    'tutorial',
    'course',
    'lecture',
    'documentation',
    'explained',
    'learn',
    'learning',
    'bootcamp',
    'masterclass',
    'crash course',
    'full course',
    'how to',
    'guide',
    'deep dive',
    'architecture',
    'algorithm',
    'algorithms',
    'data structures',
    'dsa',
    'leetcode',
    'java',
    'spring boot',
    'spring framework',
    'python',
    'typescript',
    'javascript',
    'react',
    'node.js',
    'golang',
    'rust',
    'c++',
    'sql',
    'database',
    'system design',
    'machine learning',
    'deep learning',
    'neural network',
    'data science',
    'artificial intelligence',
    'computer science',
    'programming',
    'coding',
    'software engineering',
    'web development',
    'backend',
    'frontend',
    'devops',
    'docker',
    'kubernetes',
    'cloud',
    'aws',
    'math',
    'mathematics',
    'calculus',
    'linear algebra',
    'physics',
    'chemistry',
    'biology',
    'economics',
    'history lecture',
    'study with me',
    'productivity',
    'exam prep',
    'interview preparation',
    'university',
    'lesson',
    'workshop',
    'seminar',
    'textbook',
    'proof',
    'theorem',
  ],
  recreationalKeywords: [
    'meme',
    'memes',
    'funny',
    'hilarious',
    'comedy',
    'prank',
    'pranks',
    'try not to laugh',
    'vlog',
    'daily vlog',
    'travel vlog',
    'gameplay',
    'gaming',
    'playthrough',
    'let\'s play',
    'minecraft',
    'fortnite',
    'valorant',
    'gta',
    'twitch',
    'stream highlights',
    'highlights',
    'roast',
    'drama',
    'gossip',
    'reaction',
    'reacts to',
    'challenge',
    '24 hours',
    'unboxing',
    'haul',
    'compilation',
    'blooper',
    'bloopers',
    'parody',
    'skit',
    'stand up',
    'stand-up',
    'entertainment',
    'music video',
    'official video',
    'lyric video',
    'trailer',
    'movie clip',
    'episode',
    'season',
    'celebrity',
    'podcast clips',
    'asmr',
    'shorts',
  ],
  educationalChannels: [
    '3blue1brown',
    'freecodecamp',
    'mit opencourseware',
    'stanford online',
    'harvard',
    'khan academy',
    'neetcode',
    'telusko',
    'java brains',
    'amigoscode',
    'fireship',
    'computerphile',
    'numberphile',
    'two minute papers',
    'sentdex',
    'statquest',
    'kurzgesagt',
    'crashcourse',
    'bytebytego',
    'kunal kushwaha',
    'striver',
    'take u forward',
    'traversy media',
    'web dev simplified',
    'the net ninja',
    'techworld with nana',
    'hussein nasser',
  ],
  educationalCategories: ['education', 'science & technology', 'howto & style'],
  recreationalCategories: [
    'entertainment',
    'comedy',
    'gaming',
    'music',
    'film & animation',
    'people & blogs',
    'sports',
    'pets & animals',
  ],
  decisionThreshold: 2,
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countKeywordHits(text: string, keywords: string[]): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  let hits = 0;

  for (const kw of keywords) {
    const trimmed = kw.trim().toLowerCase();
    if (!trimmed) continue;

    // Match word boundaries for short terms (e.g. "dsa", "sql", "java") to avoid false substrings
    if (trimmed.length <= 4 && /^[a-z0-9]+$/.test(trimmed)) {
      const pattern = new RegExp(`\\b${escapeRegex(trimmed)}\\b`, 'i');
      if (pattern.test(lower)) hits += 1;
    } else if (lower.includes(trimmed)) {
      hits += 1;
    }
  }

  return hits;
}

export function isYouTubeHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'youtube.com' || lower.endsWith('.youtube.com');
}

export function isYouTubeShortsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return isYouTubeHost(parsed.hostname) && /^\/shorts(\/|$)/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function isYouTubeWatchUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      isYouTubeHost(parsed.hostname) &&
      (parsed.pathname === '/watch' || parsed.pathname.startsWith('/live/'))
    );
  } catch {
    return false;
  }
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!isYouTubeHost(parsed.hostname)) return null;

    if (parsed.pathname === '/watch') {
      return parsed.searchParams.get('v');
    }
    const shortsMatch = parsed.pathname.match(/^\/shorts\/([^/?#]+)/i);
    if (shortsMatch?.[1]) return shortsMatch[1];

    const liveMatch = parsed.pathname.match(/^\/live\/([^/?#]+)/i);
    if (liveMatch?.[1]) return liveMatch[1];

    return null;
  } catch {
    return null;
  }
}

export class KeywordYouTubeClassifier implements YouTubeContentClassifier {
  readonly id = 'keyword-v1';
  private readonly config: KeywordClassifierConfig;

  constructor(config: KeywordClassifierConfig = DEFAULT_YOUTUBE_CLASSIFIER_CONFIG) {
    this.config = config;
  }

  classify(metadata: YouTubeVideoMetadata): YouTubeClassificationResult {
    // Handle YouTube Shorts separately — Shorts scrolling counts as recreational
    if (metadata.isShorts) {
      return {
        kind: 'recreational',
        confidence: 'high',
        score: -5,
        reason: 'YouTube Shorts',
        classifierId: this.id,
      };
    }

    // Home feed, subscriptions, search, and general browsing count as recreational
    if (!metadata.isWatchPage) {
      return {
        kind: 'recreational',
        confidence: 'medium',
        score: -2,
        reason: 'YouTube browsing feed',
        classifierId: this.id,
      };
    }

    // Positive score = educational, negative score = recreational
    let score = 0;
    const titleEdu = countKeywordHits(metadata.title, this.config.educationalKeywords);
    const titleRec = countKeywordHits(metadata.title, this.config.recreationalKeywords);
    const descSample = metadata.description.slice(0, 1500);
    const descEdu = Math.min(3, countKeywordHits(descSample, this.config.educationalKeywords));
    const descRec = Math.min(3, countKeywordHits(descSample, this.config.recreationalKeywords));

    score += titleEdu * 2.5;
    score -= titleRec * 2.5;
    score += descEdu * 1.2;
    score -= descRec * 1.2;

    const channelLower = metadata.channelName.toLowerCase();
    if (
      channelLower &&
      this.config.educationalChannels.some((ch) => channelLower.includes(ch.toLowerCase()))
    ) {
      score += 3.5;
    }

    const catLower = metadata.category.trim().toLowerCase();
    if (catLower) {
      if (this.config.educationalCategories.some((c) => catLower.includes(c))) {
        score += 2.0;
      } else if (this.config.recreationalCategories.some((c) => catLower.includes(c))) {
        score -= 1.8;
      }
    }

    // Not enough metadata yet (e.g., SPA page still hydrating)
    const hasMetadata =
      metadata.title.trim().length > 0 ||
      metadata.channelName.trim().length > 0 ||
      metadata.description.trim().length > 0;

    if (!hasMetadata) {
      return {
        kind: 'uncertain',
        confidence: 'low',
        score: 0,
        reason: 'Insufficient video metadata',
        classifierId: this.id,
      };
    }

    const threshold = this.config.decisionThreshold;
    if (score >= threshold) {
      return {
        kind: 'educational',
        confidence: score >= 5 ? 'high' : 'medium',
        score: Number(score.toFixed(1)),
        reason: 'Educational keyword match',
        classifierId: this.id,
      };
    }

    if (score <= -threshold) {
      return {
        kind: 'recreational',
        confidence: score <= -5 ? 'high' : 'medium',
        score: Number(score.toFixed(1)),
        reason: 'Entertainment keyword match',
        classifierId: this.id,
      };
    }

    return {
      kind: 'uncertain',
      confidence: 'low',
      score: Number(score.toFixed(1)),
      reason: 'Mixed or unclear signals',
      classifierId: this.id,
    };
  }
}

export function shouldPauseForClassification(
  result: YouTubeClassificationResult,
  fallbackMode: 'count' | 'pause',
): boolean {
  if (result.kind === 'educational') return true;
  if (result.kind === 'recreational') return false;
  return fallbackMode === 'pause';
}
