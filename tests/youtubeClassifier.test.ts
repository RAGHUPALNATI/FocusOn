import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  KeywordYouTubeClassifier,
  extractYouTubeVideoId,
  isYouTubeHost,
  isYouTubeShortsUrl,
  isYouTubeWatchUrl,
  shouldPauseForClassification,
  type YouTubeVideoMetadata,
} from '../utils/youtubeClassifier.ts';

function makeMeta(overrides: Partial<YouTubeVideoMetadata> = {}): YouTubeVideoMetadata {
  return {
    url: 'https://www.youtube.com/watch?v=abc123',
    videoId: 'abc123',
    title: '',
    description: '',
    channelName: '',
    category: '',
    isShorts: false,
    isWatchPage: true,
    ...overrides,
  };
}

describe('youtubeClassifier', () => {
  const classifier = new KeywordYouTubeClassifier();

  it('classifies programming and CS lectures as educational', () => {
    const res = classifier.classify(
      makeMeta({
        title: 'Spring Boot Full Course — Java Backend Tutorial',
        description: 'Learn REST APIs, Data Structures, and system design step by step.',
        channelName: 'Amigoscode',
        category: 'Education',
      }),
    );
    assert.equal(res.kind, 'educational');
    assert.equal(res.confidence, 'high');
    assert.equal(shouldPauseForClassification(res, 'count'), true);
  });

  it('classifies Machine Learning lectures even from description + category', () => {
    const res = classifier.classify(
      makeMeta({
        title: 'Understanding Transformers Part 2',
        description: 'A deep dive into machine learning, neural network attention, and calculus proofs.',
        category: 'Science & Technology',
      }),
    );
    assert.equal(res.kind, 'educational');
  });

  it('classifies entertainment, memes, and gaming as recreational', () => {
    const res = classifier.classify(
      makeMeta({
        title: 'Try Not To Laugh — Funniest Memes Compilation',
        description: 'Hilarious comedy bloopers and reaction highlights.',
        channelName: 'Meme Central',
        category: 'Comedy',
      }),
    );
    assert.equal(res.kind, 'recreational');
    assert.equal(shouldPauseForClassification(res, 'pause'), false);
  });

  it('handles YouTube Shorts separately as recreational', () => {
    const res = classifier.classify(
      makeMeta({
        url: 'https://www.youtube.com/shorts/xyz789',
        videoId: 'xyz789',
        isShorts: true,
        isWatchPage: false,
        title: 'Quick Java tip',
      }),
    );
    assert.equal(res.kind, 'recreational');
    assert.equal(res.reason, 'YouTube Shorts');
  });

  it('treats non-watch browsing feed as recreational', () => {
    const res = classifier.classify(
      makeMeta({
        url: 'https://www.youtube.com/',
        videoId: null,
        isWatchPage: false,
        title: 'YouTube',
      }),
    );
    assert.equal(res.kind, 'recreational');
  });

  it('returns uncertain for empty or mixed metadata and respects fallback mode', () => {
    const empty = classifier.classify(makeMeta());
    assert.equal(empty.kind, 'uncertain');
    assert.equal(shouldPauseForClassification(empty, 'count'), false);
    assert.equal(shouldPauseForClassification(empty, 'pause'), true);

    const mixed = classifier.classify(
      makeMeta({
        title: 'My Honest Thoughts on Everything Today',
        description: 'Sharing updates from this week.',
        channelName: 'Alex',
      }),
    );
    assert.equal(mixed.kind, 'uncertain');
  });

  it('parses watch, live, and shorts URLs accurately', () => {
    assert.equal(isYouTubeHost('youtube.com'), true);
    assert.equal(isYouTubeHost('m.youtube.com'), true);
    assert.equal(isYouTubeHost('notyoutube.com'), false);
    assert.equal(isYouTubeHost('youtube.com.evil.org'), false);
    assert.equal(isYouTubeWatchUrl('https://www.youtube.com/watch?v=abc'), true);
    assert.equal(isYouTubeWatchUrl('https://www.youtube.com/live/live123'), true);
    assert.equal(isYouTubeWatchUrl('https://www.youtube.com/shorts/abc'), false);
    assert.equal(isYouTubeShortsUrl('https://www.youtube.com/shorts/abc'), true);
    assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/shortId123'), 'shortId123');
    assert.equal(extractYouTubeVideoId('https://www.youtube.com/live/liveId99'), 'liveId99');
    assert.equal(extractYouTubeVideoId('https://example.com/watch?v=123'), null);
  });

  it('does not confuse "reacts to" reaction videos with React programming keyword', () => {
    const reaction = classifier.classify(
      makeMeta({
        title: 'My Grandma Reacts to My New Haircut',
        description: 'Just having fun with family.',
        channelName: 'Alex Vlogs',
      }),
    );
    assert.equal(reaction.kind, 'recreational');

    const reactCourse = classifier.classify(
      makeMeta({
        title: 'React Hooks Full Course',
        description: 'Frontend web development tutorial.',
      }),
    );
    assert.equal(reactCourse.kind, 'educational');
  });

  it('supports custom keyword classifier configs', () => {
    const custom = new KeywordYouTubeClassifier({
      educationalKeywords: ['organic chemistry'],
      recreationalKeywords: ['speedrun'],
      educationalChannels: [],
      educationalCategories: [],
      recreationalCategories: [],
      decisionThreshold: 2,
    });
    assert.equal(
      custom.classify(makeMeta({ title: 'Organic Chemistry Basics' })).kind,
      'educational',
    );
    assert.equal(
      custom.classify(makeMeta({ title: 'Mario Speedrun World Record' })).kind,
      'recreational',
    );
  });
});
