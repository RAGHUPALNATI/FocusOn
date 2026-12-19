import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { FocusSession } from '../types/index.ts';
import {
  advanceSession,
  deriveStatus,
  getDisplayRemainingMs,
  getNextExpiryMs,
  isCounting,
  setPauseReason,
  snoozeSession,
} from '../utils/timerState.ts';

function makeSession(overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    tabId: 10,
    domain: 'youtube.com',
    durationMs: 60_000,
    remainingMs: 60_000,
    reminderIntervalMs: 15_000,
    reminderRemainingMs: 15_000,
    message: 'Time is up!',
    phase: 'focus',
    status: 'running',
    pauseReasons: [],
    lastTickAt: 1_000,
    startedAt: 1_000,
    isYouTube: true,
    ...overrides,
  };
}

describe('timerState', () => {
  it('advances remainingMs accurately while running', () => {
    const start = makeSession();
    const res = advanceSession(start, 21_000);
    assert.equal(res.changed, true);
    assert.equal(res.transitionedToDue, false);
    assert.equal(res.session.remainingMs, 40_000);
    assert.equal(res.session.lastTickAt, 21_000);
    assert.equal(res.session.status, 'running');
  });

  it('pauses cleanly, flushes elapsed time, and ignores further time while paused', () => {
    const start = makeSession();
    const paused = setPauseReason(start, 'tab_inactive', true, 11_000);
    assert.equal(paused.session.remainingMs, 50_000);
    assert.equal(paused.session.status, 'paused');
    assert.equal(paused.session.lastTickAt, null);
    assert.equal(getNextExpiryMs(paused.session), null);

    // 5 minutes later while tab is inactive
    const stillPaused = advanceSession(paused.session, 311_000);
    assert.equal(stillPaused.session.remainingMs, 50_000);
    assert.equal(stillPaused.session.status, 'paused');

    // Return to tab -> resumes from exact remaining time
    const resumed = setPauseReason(stillPaused.session, 'tab_inactive', false, 311_000);
    assert.equal(resumed.session.remainingMs, 50_000);
    assert.equal(resumed.session.status, 'running');
    assert.equal(resumed.session.lastTickAt, 311_000);
  });

  it('stays paused until all pause reasons are cleared', () => {
    const start = makeSession();
    const s1 = setPauseReason(start, 'tab_inactive', true, 1_000).session;
    const s2 = setPauseReason(s1, 'window_unfocused', true, 2_000).session;
    const s3 = setPauseReason(s2, 'tab_inactive', false, 5_000).session;
    assert.equal(s3.status, 'paused');
    assert.equal(s3.lastTickAt, null);
    assert.deepEqual(s3.pauseReasons, ['window_unfocused']);

    const s4 = setPauseReason(s3, 'window_unfocused', false, 9_000).session;
    assert.equal(s4.status, 'running');
    assert.equal(s4.lastTickAt, 9_000);
    assert.equal(s4.remainingMs, 60_000);
  });

  it('transitions to reminder_due when focus duration reaches zero', () => {
    const start = makeSession({ remainingMs: 5_000, lastTickAt: 10_000 });
    const expired = advanceSession(start, 16_000);
    assert.equal(expired.transitionedToDue, true);
    assert.equal(expired.session.phase, 'reminder_due');
    assert.equal(expired.session.status, 'expired');
    assert.equal(expired.session.remainingMs, 0);
    assert.equal(expired.session.lastTickAt, null);
  });

  it('pauses and resumes reminder_wait countdown using active-tab time', () => {
    const snoozed = makeSession({
      phase: 'reminder_wait',
      status: 'snoozed',
      remainingMs: 0,
      reminderRemainingMs: 15_000,
      lastTickAt: 1_000,
    });

    const paused = setPauseReason(snoozed, 'page_hidden', true, 6_000);
    assert.equal(paused.session.reminderRemainingMs, 10_000);
    assert.equal(paused.session.status, 'paused');
    assert.equal(paused.session.phase, 'reminder_wait');

    const resumed = setPauseReason(paused.session, 'page_hidden', false, 66_000);
    assert.equal(resumed.session.reminderRemainingMs, 10_000);
    assert.equal(resumed.session.status, 'snoozed');

    const dueAgain = advanceSession(resumed.session, 76_000);
    assert.equal(dueAgain.transitionedToDue, true);
    assert.equal(dueAgain.session.phase, 'reminder_due');
    assert.equal(dueAgain.session.status, 'expired');
  });

  it('computes smooth display remaining time while running and freezes when paused', () => {
    const running = makeSession({ remainingMs: 30_000, lastTickAt: 1_000 });
    assert.equal(getDisplayRemainingMs(running, 4_500), 26_500);

    const paused = setPauseReason(running, 'youtube_educational', true, 4_500).session;
    assert.equal(getDisplayRemainingMs(paused, 99_000), 26_500);
  });

  it('repeats reminder_wait indefinitely on snoozeSession until acknowledged', () => {
    const due = makeSession({
      phase: 'reminder_due',
      status: 'expired',
      remainingMs: 0,
      reminderIntervalMs: 300_000,
      reminderRemainingMs: 0,
      lastTickAt: null,
    });

    const snooze1 = snoozeSession(due, 100_000);
    assert.equal(snooze1.phase, 'reminder_wait');
    assert.equal(snooze1.status, 'snoozed');
    assert.equal(snooze1.reminderRemainingMs, 300_000);
    assert.equal(snooze1.lastTickAt, 100_000);

    const due2 = advanceSession(snooze1, 400_000);
    assert.equal(due2.transitionedToDue, true);
    assert.equal(due2.session.phase, 'reminder_due');

    const snooze2 = snoozeSession(due2.session, 405_000);
    assert.equal(snooze2.phase, 'reminder_wait');
    assert.equal(snooze2.reminderRemainingMs, 300_000);
  });

  it('guards against backward clock jumps and self-heals null lastTickAt', () => {
    const start = makeSession({ remainingMs: 40_000, lastTickAt: 50_000 });
    const backward = advanceSession(start, 10_000);
    assert.equal(backward.session.remainingMs, 40_000);
    assert.equal(backward.session.lastTickAt, 10_000);

    const missingTick = makeSession({ remainingMs: 40_000, lastTickAt: null });
    const healed = advanceSession(missingTick, 100_000);
    assert.equal(healed.changed, true);
    assert.equal(healed.session.lastTickAt, 100_000);
    assert.equal(healed.session.remainingMs, 40_000);
  });

  it('snoozeSession stays paused if pause reasons are already active', () => {
    const duePaused = makeSession({
      phase: 'reminder_due',
      status: 'expired',
      pauseReasons: ['tab_inactive'],
      lastTickAt: null,
    });
    const snoozed = snoozeSession(duePaused, 50_000);
    assert.equal(snoozed.phase, 'reminder_wait');
    assert.equal(snoozed.status, 'paused');
    assert.equal(snoozed.lastTickAt, null);
    assert.equal(isCounting(snoozed), false);
    assert.equal(deriveStatus('reminder_due', ['tab_inactive']), 'expired');
  });

  it('keeps setPauseReason idempotent for duplicate add/remove', () => {
    const start = makeSession();
    const paused = setPauseReason(start, 'page_hidden', true, 11_000).session;
    const dupAdd = setPauseReason(paused, 'page_hidden', true, 20_000);
    assert.deepEqual(dupAdd.session.pauseReasons, ['page_hidden']);
    assert.equal(dupAdd.session.remainingMs, 50_000);

    const dupRemove = setPauseReason(start, 'page_hidden', false, 11_000);
    assert.deepEqual(dupRemove.session.pauseReasons, []);
    assert.equal(dupRemove.session.remainingMs, 50_000);
  });
});
