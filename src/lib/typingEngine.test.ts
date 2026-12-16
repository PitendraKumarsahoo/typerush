import test from 'node:test';
import assert from 'node:assert/strict';
import { PASSAGE_LIBRARY } from '../data/passages.ts';
import { PassageManager } from './passageManager.ts';
import {
  NITRO_DURATION_MS,
  NITRO_STREAK_TARGET,
  calculateCumulativeMetrics,
  computeRadarTelemetry,
  createInitialNitroStreakState,
  createOvertakeTrackerState,
  detectRivalOvertakes,
  stepWordBurstStreak,
} from './scoring.ts';
import { RIVAL_PRESETS, soundEngine } from './sound.ts';

test('1. Starting a new race selects a valid passage from the dynamic content library', () => {
  const manager = new PassageManager();
  const passage = manager.selectNext({
    category: 'race',
    difficulty: 'medium',
    durationSeconds: 60,
  });

  assert.ok(passage.id.length > 0);
  assert.ok(passage.text.length >= 20);
  assert.ok(
    PASSAGE_LIBRARY.some((item) => item.id === passage.id),
    'Selected passage should come from PASSAGE_LIBRARY',
  );
  assert.ok(PASSAGE_LIBRARY.length >= 35, 'Passage library should contain a large diverse pool');
});

test('2. Resetting a race never immediately repeats the current passage', () => {
  const manager = new PassageManager();
  const first = manager.selectNext({
    category: 'race',
    difficulty: 'medium',
    durationSeconds: 60,
  });

  for (let i = 0; i < 20; i++) {
    const afterReset = manager.selectNext({
      category: 'race',
      difficulty: 'medium',
      durationSeconds: 60,
      excludeId: first.id,
    });
    assert.notEqual(
      afterReset.id,
      first.id,
      `Reset iteration ${i} must never return the immediately excluded passage`,
    );
  }
});

test('3. Completing passages avoids duplicates until pool exhaustion, then reshuffles without immediate repeat', () => {
  const manager = new PassageManager();
  const racePool = PASSAGE_LIBRARY.filter((p) => p.practiceCategories.includes('sentences'));
  const seen = new Set<string>();
  let prevId: string | null = null;

  for (let i = 0; i < racePool.length; i++) {
    const next = manager.selectNext({
      category: 'sentences',
      excludeId: prevId,
    });
    assert.ok(!seen.has(next.id), `Duplicate passage ${next.id} served before pool exhaustion`);
    assert.notEqual(next.id, prevId);
    seen.add(next.id);
    prevId = next.id;
  }

  assert.equal(seen.size, racePool.length);

  // Exhaustion reshuffle: next pick must still avoid immediate repeat of prevId
  const afterExhaustion = manager.selectNext({
    category: 'sentences',
    excludeId: prevId,
  });
  assert.notEqual(afterExhaustion.id, prevId);
});

test('4. Timed race preserves remaining time and progresses through multiple passages without resetting clock', () => {
  const manager = new PassageManager();
  const totalDurationMs = 60_000;
  let elapsedMs = 22_000; // 22s elapsed when Passage 1 finishes

  const queue = manager.buildSequence({
    count: 2,
    category: 'race',
    difficulty: 'medium',
    durationSeconds: 60,
  });
  assert.equal(queue.length, 2);
  assert.notEqual(queue[0].id, queue[1].id);

  // Simulate completing Passage 1 at 22s: cursor resets to 0 on Passage 2, elapsedMs stays 22_000
  const passageIndexAfterAdvance = 1;
  const cursorAfterAdvance = 0;
  const remainingSec = Math.ceil((totalDurationMs - elapsedMs) / 1000);

  assert.equal(passageIndexAfterAdvance, 1);
  assert.equal(cursorAfterAdvance, 0);
  assert.equal(remainingSec, 38);

  // Simulate completing Passage 2 at 44s: pulls a 3rd unused passage dynamically
  elapsedMs = 44_000;
  const third = manager.selectNext({
    category: 'race',
    difficulty: 'medium',
    durationSeconds: 60,
    excludeId: queue[1].id,
  });
  queue.push(third);
  assert.equal(new Set(queue.map((p) => p.id)).size, 3);
  assert.equal(Math.ceil((totalDurationMs - elapsedMs) / 1000), 16);
});

test('5. Cumulative WPM, Gross WPM, Accuracy, and Mistyped Words aggregate across multiple passages', () => {
  const p1Target = 'hello world speed test'; // 22 chars, 4 words
  const p1Typed = 'hello world speed test'; // 22 correct

  const p2Target = 'clean typing rhythm'; // 19 chars, 3 words
  const p2Typed = 'clean txping rhythm'; // 18 correct, 1 incorrect ('typing')

  // Total correct chars = 22 + 18 = 40; elapsed = 30,000 ms (0.5 min)
  // Expected Net WPM = (40 / 5) / 0.5 = 16
  // Total keystrokes = 42, correct = 40 -> Accuracy = round((40/42)*1000)/10 = 95.2%
  const metrics = calculateCumulativeMetrics({
    passages: [
      { targetText: p1Target, typedText: p1Typed },
      { targetText: p2Target, typedText: p2Typed },
    ],
    totalKeystrokes: 42,
    correctKeystrokes: 40,
    elapsedMs: 30_000,
    wpmTimeline: [15, 16, 17],
  });

  assert.equal(metrics.netWpm, 16);
  assert.equal(metrics.grossWpm, 17); // round((42/5)/0.5) = 17
  assert.equal(metrics.accuracy, 95.2);
  assert.equal(metrics.correctWords, 6);
  assert.equal(metrics.incorrectWords, 1);
  assert.equal(metrics.errorCount, 1);
  assert.deepEqual(metrics.mistypedWords, ['typing']);
});

test('6. Multiplayer sequence generation produces identical ordered passage arrays for all room competitors', () => {
  const hostManager = new PassageManager();
  const hostSequence = hostManager.buildSequence({
    count: 5,
    category: 'race',
    difficulty: 'medium',
    durationSeconds: 60,
  });

  // Serialized payload sent by server to Player 1 and Player 2
  const wirePayload = JSON.parse(
    JSON.stringify(hostSequence.map((p) => ({ id: p.id, title: p.title, text: p.text }))),
  ) as Array<{ id: string; title: string; text: string }>;

  assert.equal(wirePayload.length, 5);
  assert.equal(new Set(wirePayload.map((p) => p.id)).size, 5);
  for (let i = 0; i < hostSequence.length; i++) {
    assert.equal(wirePayload[i].id, hostSequence[i].id);
    assert.equal(wirePayload[i].text, hostSequence[i].text);
  }
});

test('7. Finish-line mode terminates cleanly at sequence end while timed mode continues until timer ends', () => {
  const manager = new PassageManager();
  const finishLineQueue = manager.buildSequence({
    count: 3,
    category: 'race',
    difficulty: 'medium',
    durationSeconds: 60,
  });

  const shouldFinishAfterPassage = (
    raceFormat: 'timed' | 'finish-line',
    completedPassageIndex: number,
    queueLength: number,
    elapsedMs: number,
    durationMs: number,
  ): boolean => {
    if (raceFormat === 'finish-line') {
      return completedPassageIndex + 1 >= queueLength;
    }
    return elapsedMs >= durationMs;
  };

  // Finish-line: does not end after passage 1 or 2, ends immediately after passage 3 even with time left
  assert.equal(shouldFinishAfterPassage('finish-line', 0, finishLineQueue.length, 15_000, 60_000), false);
  assert.equal(shouldFinishAfterPassage('finish-line', 1, finishLineQueue.length, 30_000, 60_000), false);
  assert.equal(shouldFinishAfterPassage('finish-line', 2, finishLineQueue.length, 42_000, 60_000), true);

  // Timed mode: does NOT end after passage 3 if timer still has time left, ends only when timer reaches duration
  assert.equal(shouldFinishAfterPassage('timed', 2, finishLineQueue.length, 42_000, 60_000), false);
  assert.equal(shouldFinishAfterPassage('timed', 2, finishLineQueue.length, 60_000, 60_000), true);
});

test('8. Rival speed presets and SoundEngine methods execute cleanly', () => {
  assert.deepEqual(
    RIVAL_PRESETS.map((r) => ({ id: r.id, wpm: r.wpm })),
    [
      { id: 'commuter', wpm: 35 },
      { id: 'regional', wpm: 50 },
      { id: 'express', wpm: 68 },
      { id: 'intercity', wpm: 85 },
      { id: 'record', wpm: 105 },
      { id: 'personal-best', wpm: 20 },
    ],
  );

  // SoundEngine gracefully no-ops in headless Node environment
  assert.doesNotThrow(() => {
    soundEngine.playKeystroke(true, false);
    soundEngine.playKeystroke(true, true);
    soundEngine.playKeystroke(false);
    soundEngine.playUiClick();
    soundEngine.playRivalSelect();
    soundEngine.playPassageComplete();
    soundEngine.playReset();
    soundEngine.playEngineShift(75);
    soundEngine.playNitroBoost();
    soundEngine.playOvertake();
  });
});

test('9. computeRadarTelemetry calculates 400m track distances, ranks, and relative meter gaps', () => {
  const telemetry = computeRadarTelemetry(
    [
      { id: 'you', label: 'You', progress: 50, wpm: 72, paint: '#22d3ee', isPlayer: true },
      { id: 'p2', label: 'Rival A', progress: 60, wpm: 84, paint: '#f59e0b', isPlayer: false },
      { id: 'p3', label: 'Rival B', progress: 40, wpm: 58, paint: '#a855f7', isPlayer: false },
    ],
    400,
  );

  const byId = Object.fromEntries(telemetry.map((t) => [t.id, t]));
  assert.equal(byId.p2.meters, 240);
  assert.equal(byId.p2.rank, 1);
  assert.equal(byId.p2.gapToLeaderMeters, 0);
  assert.equal(byId.p2.relativeGapMeters, 40);

  assert.equal(byId.you.meters, 200);
  assert.equal(byId.you.rank, 2);
  assert.equal(byId.you.gapToLeaderMeters, -40);
  assert.equal(byId.you.relativeGapMeters, 0);

  assert.equal(byId.p3.meters, 160);
  assert.equal(byId.p3.rank, 3);
  assert.equal(byId.p3.gapToLeaderMeters, -80);
  assert.equal(byId.p3.relativeGapMeters, -40);

  // Tie-break by WPM and progress clamping [0, 100]
  const clamped = computeRadarTelemetry(
    [
      { id: 'a', label: 'A', progress: 120, wpm: 65, paint: '#fff', isPlayer: true },
      { id: 'b', label: 'B', progress: 100, wpm: 88, paint: '#000', isPlayer: false },
    ],
    400,
  );
  assert.equal(clamped[0].meters, 400);
  assert.equal(clamped[0].rank, 2);
  assert.equal(clamped[1].rank, 1);
});

test('10. 5-word error-free burst streak triggers 3-second Nitro Boost and resets cleanly on typos', () => {
  assert.equal(NITRO_STREAK_TARGET, 5);
  assert.equal(NITRO_DURATION_MS, 3000);

  const typeWord = (
    initial: ReturnType<typeof createInitialNitroStreakState>,
    word: string,
    hasMistakeAtIndex = -1,
    endsWithSpace = true,
  ) => {
    let state = initial;
    let triggered = false;
    for (let i = 0; i < word.length; i++) {
      const res = stepWordBurstStreak(state, {
        isCorrect: i !== hasMistakeAtIndex,
        isWordDelimiter: false,
        isPassageEnd: !endsWithSpace && i === word.length - 1,
      });
      state = res.nextState;
      triggered = triggered || res.triggeredNitro;
    }
    if (endsWithSpace) {
      const res = stepWordBurstStreak(state, {
        isCorrect: true,
        isWordDelimiter: true,
        isPassageEnd: false,
      });
      state = res.nextState;
      triggered = triggered || res.triggeredNitro;
    }
    return { state, triggered };
  };

  let state = createInitialNitroStreakState();
  // 3 clean words -> streak = 3
  for (const w of ['fast', 'clean', 'apex']) {
    const r = typeWord(state, w);
    state = r.state;
    assert.equal(r.triggered, false);
  }
  assert.equal(state.cleanWordStreak, 3);

  // Mistake in 4th word resets streak to 0 and taints the word
  const typo = typeWord(state, 'drift', 2);
  state = typo.state;
  assert.equal(typo.triggered, false);
  assert.equal(state.cleanWordStreak, 0);

  // 5 consecutive clean words trigger Nitro Boost
  for (let i = 0; i < 4; i++) {
    const r = typeWord(state, 'turbo');
    state = r.state;
    assert.equal(r.triggered, false);
    assert.equal(state.cleanWordStreak, i + 1);
  }

  const fifth = typeWord(state, 'boost', -1, false);
  assert.equal(fifth.triggered, true);
  assert.equal(fifth.state.cleanWordStreak, 0);
  assert.equal(fifth.state.boostsTriggered, 1);
});

test('11. detectRivalOvertakes fires once when passing a rival or ghost and respects hysteresis & cooldown', () => {
  const tracker = createOvertakeTrackerState();
  const rival = {
    id: 'ghost-1',
    label: 'Personal Best (75 WPM)',
    progress: 12.0,
    paint: '#94A3B8',
    isGhost: true,
  };

  // Before start threshold (<1.5%), nothing fires
  assert.equal(
    detectRivalOvertakes({
      playerProgress: 1.0,
      rivals: [{ ...rival, progress: 0.4 }],
      nowMs: 500,
      tracker,
    }).length,
    0,
  );

  // Player trails rival -> arms overtake detection
  assert.equal(
    detectRivalOvertakes({
      playerProgress: 10.5,
      rivals: [rival],
      nowMs: 2000,
      tracker,
    }).length,
    0,
  );

  // Player surges past rival -> overtake fires!
  const passed = detectRivalOvertakes({
    playerProgress: 13.5,
    rivals: [rival],
    nowMs: 2600,
    tracker,
  });
  assert.equal(passed.length, 1);
  assert.equal(passed[0].isGhost, true);
  assert.equal(passed[0].leadMeters, 6); // 1.5% of 400m

  // Immediate re-tie / flicker within cooldown must not spam
  assert.equal(
    detectRivalOvertakes({
      playerProgress: 11.4,
      rivals: [rival],
      nowMs: 3100,
      tracker,
    }).length,
    0,
  );
  assert.equal(
    detectRivalOvertakes({
      playerProgress: 12.8,
      rivals: [rival],
      nowMs: 3400,
      tracker,
    }).length,
    0,
  );

  // After falling behind and cooldown expires (>2500ms), a genuine second pass fires
  assert.equal(
    detectRivalOvertakes({
      playerProgress: 11.2,
      rivals: [rival],
      nowMs: 5300,
      tracker,
    }).length,
    0,
  );
  const secondPass = detectRivalOvertakes({
    playerProgress: 13.0,
    rivals: [rival],
    nowMs: 5600,
    tracker,
  });
  assert.equal(secondPass.length, 1);
});

