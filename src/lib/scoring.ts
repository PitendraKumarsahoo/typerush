import type { PracticeCategory, TypingPassage } from '../types/game';
import { TYPING_PASSAGES } from '../data/catalog';

export interface TypingMetricsInput {
  correctChars: number;
  incorrectChars: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  elapsedMs: number;
  wpmTimeline: number[];
  typedText: string;
  targetText: string;
}

export interface TypingMetricsResult {
  grossWpm: number;
  netWpm: number;
  accuracy: number;
  cpm: number;
  consistency: number;
  correctWords: number;
  incorrectWords: number;
  errorCount: number;
  mistypedWords: string[];
}

export function calculateTypingMetrics(input: TypingMetricsInput): TypingMetricsResult {
  const elapsedMinutes = Math.max(input.elapsedMs / 60000, 1 / 60);
  const grossWpm = Math.min(350, Math.round((input.totalKeystrokes / 5) / elapsedMinutes));
  const rawNet = (input.correctChars / 5) / elapsedMinutes;
  const netWpm = Math.min(320, Math.max(0, Math.round(rawNet)));
  const accuracy =
    input.totalKeystrokes > 0
      ? Math.round(((input.correctKeystrokes / input.totalKeystrokes) * 100) * 10) / 10
      : 100;
  const cpm = Math.min(1750, Math.round(input.correctChars / elapsedMinutes));

  // Consistency via coefficient of variation across timeline samples
  let consistency = 100;
  const samples = input.wpmTimeline.filter((v) => v > 0);
  if (samples.length >= 2) {
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    if (mean > 0) {
      const variance =
        samples.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / samples.length;
      const cv = Math.sqrt(variance) / mean;
      consistency = Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
    }
  }

  // Word accuracy breakdown + difficult words extraction
  const targetWords = input.targetText.split(' ');
  const typedSlice = input.typedText;
  let cursor = 0;
  let correctWords = 0;
  let incorrectWords = 0;
  const mistypedSet = new Set<string>();

  for (let i = 0; i < targetWords.length; i++) {
    const targetWord = targetWords[i];
    if (cursor >= typedSlice.length) break;
    const endIdx = Math.min(typedSlice.length, cursor + targetWord.length);
    const actualWord = typedSlice.slice(cursor, endIdx);
    const fullyReached = endIdx - cursor === targetWord.length;

    if (fullyReached) {
      if (actualWord === targetWord) {
        correctWords += 1;
      } else {
        incorrectWords += 1;
        mistypedSet.add(targetWord);
      }
    } else if (actualWord !== targetWord.slice(0, actualWord.length)) {
      incorrectWords += 1;
      mistypedSet.add(targetWord);
    }

    cursor += targetWord.length + 1;
  }

  return {
    grossWpm,
    netWpm,
    accuracy,
    cpm,
    consistency,
    correctWords,
    incorrectWords,
    errorCount: input.incorrectChars,
    mistypedWords: Array.from(mistypedSet).slice(0, 12),
  };
}

export function calculateRewards(params: {
  netWpm: number;
  accuracy: number;
  outcome: 'win' | 'loss' | 'completed';
  xpMultiplier: number;
  mode: 'race' | 'practice';
}): { xpEarned: number; coinsEarned: number } {
  const baseXp = Math.max(15, Math.round(params.netWpm * 0.8 + params.accuracy * 0.4));
  const winBonusXp = params.outcome === 'win' ? 45 : params.outcome === 'completed' ? 15 : 10;
  const modeFactor = params.mode === 'race' ? 1.15 : 0.9;
  const xpEarned = Math.min(
    1200,
    Math.max(15, Math.round((baseXp + winBonusXp) * params.xpMultiplier * modeFactor)),
  );

  const baseCoins = Math.max(8, Math.round(params.netWpm * 0.45 + (params.accuracy >= 95 ? 15 : 5)));
  const winBonusCoins = params.outcome === 'win' ? 30 : params.outcome === 'completed' ? 10 : 5;
  const coinsEarned = Math.min(
    600,
    Math.max(8, Math.round((baseCoins + winBonusCoins) * modeFactor)),
  );

  return { xpEarned, coinsEarned };
}

/**
 * Generates an adaptive typing drill targeting the player's weakest characters
 * based on recorded mistake telemetry (inspired by Keybr).
 */
export function buildAdaptivePassage(
  charMistakeCounts: Record<string, number> = {},
): TypingPassage {
  const entries = Object.entries(charMistakeCounts)
    .filter(([ch, count]) => /^[a-zA-Z]$/.test(ch) && count > 0)
    .sort((a, b) => b[1] - a[1]);

  const weakLetters = entries.slice(0, 4).map(([ch]) => ch.toLowerCase());

  const wordBank = [
    'accelerate', 'aerodynamic', 'alignment', 'apex', 'asphalt', 'balance', 'braking',
    'cadence', 'caliper', 'carbon', 'chamber', 'chassis', 'chicane', 'circuit', 'clutch',
    'cockpit', 'compound', 'cornering', 'cruising', 'dashboard', 'downforce', 'drifting',
    'dynamic', 'efficiency', 'endurance', 'engine', 'equinox', 'exhaust', 'express',
    'flexibility', 'flywheel', 'formula', 'friction', 'fulcrum', 'gearbox', 'gradient',
    'gridlock', 'handling', 'horizon', 'hydraulic', 'ignition', 'impulse', 'inertia',
    'injector', 'interval', 'junction', 'kaleidoscope', 'keyboard', 'kinetic', 'labyrinth',
    'laptime', 'leverage', 'lightning', 'locomotive', 'magnetic', 'maneuver', 'maximum',
    'mechanics', 'midnight', 'momentum', 'navigation', 'nitrous', 'overdrive', 'paddock',
    'parallel', 'pendulum', 'phantom', 'precision', 'prototype', 'qualifier', 'quantum',
    'quickstep', 'reflexes', 'resonance', 'rhythm', 'sector', 'sequence', 'shimmer',
    'slipstream', 'spectrum', 'splitter', 'sprint', 'stability', 'strategy', 'superbike',
    'suspension', 'symmetry', 'telemetry', 'throttle', 'titanium', 'torque', 'traction',
    'trajectory', 'turbine', 'velocity', 'vibration', 'victory', 'vortex', 'windtunnel',
    'xylophone', 'zenith', 'zephyr', 'zigzag',
  ];

  let selectedWords: string[];
  if (weakLetters.length > 0) {
    const scored = wordBank
      .map((word) => {
        const hits = weakLetters.reduce(
          (acc, ch) => acc + (word.includes(ch) ? 1 : 0),
          0,
        );
        return { word, hits };
      })
      .sort((a, b) => b.hits - a.hits);
    selectedWords = scored.slice(0, 26).map((item) => item.word);
  } else {
    selectedWords = wordBank.slice(0, 24);
  }

  return {
    id: 'adaptive-drill',
    title:
      weakLetters.length > 0
        ? `Adaptive Focus: ${weakLetters.map((c) => c.toUpperCase()).join(', ')}`
        : 'Adaptive Baseline Calibration',
    category: 'adaptive',
    difficulty: 'medium',
    text: selectedWords.join(' '),
  };
}

export interface PassageRecordInput {
  typedText: string;
  targetText: string;
}

export function calculateCumulativeMetrics(params: {
  passages: PassageRecordInput[];
  totalKeystrokes: number;
  correctKeystrokes: number;
  elapsedMs: number;
  wpmTimeline: number[];
}): TypingMetricsResult {
  let correctChars = 0;
  let incorrectChars = 0;
  let correctWords = 0;
  let incorrectWords = 0;
  const mistypedSet = new Set<string>();

  for (const seg of params.passages) {
    const len = Math.min(seg.typedText.length, seg.targetText.length);
    for (let i = 0; i < len; i++) {
      if (seg.typedText[i] === seg.targetText[i]) correctChars += 1;
      else incorrectChars += 1;
    }

    const targetWords = seg.targetText.split(' ');
    let cursor = 0;
    for (let i = 0; i < targetWords.length; i++) {
      const targetWord = targetWords[i];
      if (cursor >= seg.typedText.length) break;
      const endIdx = Math.min(seg.typedText.length, cursor + targetWord.length);
      const actualWord = seg.typedText.slice(cursor, endIdx);
      const fullyReached = endIdx - cursor === targetWord.length;

      if (fullyReached) {
        if (actualWord === targetWord) {
          correctWords += 1;
        } else {
          incorrectWords += 1;
          mistypedSet.add(targetWord);
        }
      } else if (actualWord !== targetWord.slice(0, actualWord.length)) {
        incorrectWords += 1;
        mistypedSet.add(targetWord);
      }

      cursor += targetWord.length + 1;
    }
  }

  const elapsedMinutes = Math.max(params.elapsedMs / 60000, 1 / 60);
  const grossWpm = Math.min(350, Math.round((params.totalKeystrokes / 5) / elapsedMinutes));
  const netWpm = Math.min(320, Math.max(0, Math.round((correctChars / 5) / elapsedMinutes)));
  const accuracy =
    params.totalKeystrokes > 0
      ? Math.round(((params.correctKeystrokes / params.totalKeystrokes) * 100) * 10) / 10
      : 100;
  const cpm = Math.min(1750, Math.round(correctChars / elapsedMinutes));

  let consistency = 100;
  const samples = params.wpmTimeline.filter((v) => v > 0);
  if (samples.length >= 2) {
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    if (mean > 0) {
      const variance =
        samples.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / samples.length;
      const cv = Math.sqrt(variance) / mean;
      consistency = Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
    }
  }

  return {
    grossWpm,
    netWpm,
    accuracy,
    cpm,
    consistency,
    correctWords,
    incorrectWords,
    errorCount: incorrectChars,
    mistypedWords: Array.from(mistypedSet).slice(0, 12),
  };
}

export function selectPassageForConfig(params: {
  category: PracticeCategory | 'race';
  customText?: string;
  passageId?: string;
  charMistakeCounts?: Record<string, number>;
}): TypingPassage {
  if (params.category === 'custom' && params.customText && params.customText.trim().length >= 10) {
    return {
      id: 'custom-passage',
      title: 'Custom Text Session',
      category: 'custom',
      difficulty: 'custom',
      text: params.customText.trim().replace(/\s+/g, ' '),
    };
  }

  if (params.category === 'adaptive') {
    return buildAdaptivePassage(params.charMistakeCounts);
  }

  if (params.passageId) {
    const exact = TYPING_PASSAGES.find((p) => p.id === params.passageId);
    if (exact) return exact;
  }

  const matching = TYPING_PASSAGES.filter((p) => p.category === params.category);
  const pool = matching.length > 0 ? matching : TYPING_PASSAGES.filter((p) => p.category === 'race');
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Repeats or extends a passage cleanly when timed mode requires longer text than one loop.
 */
export function ensurePassageLength(text: string, minChars = 900): string {
  const clean = text.trim();
  if (clean.length >= minChars) return clean;
  let result = clean;
  while (result.length < minChars) {
    result += ' ' + clean;
  }
  return result;
}

export interface RadarRacerInput {
  id: string;
  label: string;
  progress: number;
  wpm: number;
  paint: string;
  isPlayer: boolean;
}

export interface RadarRacerTelemetry extends RadarRacerInput {
  meters: number;
  relativeGapMeters: number;
  gapToLeaderMeters: number;
  rank: number;
}

/**
 * Computes live track distance in meters and relative gaps between all active racers.
 */
export function computeRadarTelemetry(
  racers: RadarRacerInput[],
  trackLengthMeters = 400,
): RadarRacerTelemetry[] {
  if (racers.length === 0) return [];

  const withMeters = racers.map((r) => {
    const clampedPct = Math.max(0, Math.min(100, r.progress));
    return {
      ...r,
      progress: clampedPct,
      meters: Math.round((clampedPct / 100) * trackLengthMeters),
    };
  });

  const sortedByMeters = [...withMeters].sort((a, b) =>
    b.meters !== a.meters ? b.meters - a.meters : b.wpm - a.wpm,
  );
  const leaderMeters = sortedByMeters[0]?.meters ?? 0;
  const player = withMeters.find((r) => r.isPlayer);
  const playerMeters = player?.meters ?? leaderMeters;

  return withMeters.map((r) => {
    const rank = sortedByMeters.findIndex((s) => s.id === r.id) + 1;
    return {
      ...r,
      meters: r.meters,
      relativeGapMeters: r.meters - playerMeters,
      gapToLeaderMeters: r.meters - leaderMeters,
      rank,
    };
  });
}

export const NITRO_STREAK_TARGET = 5;
export const NITRO_DURATION_MS = 3000;

export interface NitroStreakState {
  cleanWordStreak: number;
  currentWordDirty: boolean;
  currentWordLength: number;
  boostsTriggered: number;
}

export function createInitialNitroStreakState(): NitroStreakState {
  return {
    cleanWordStreak: 0,
    currentWordDirty: false,
    currentWordLength: 0,
    boostsTriggered: 0,
  };
}

/**
 * Advances the 5-word error-free burst streak on each typed character.
 * Any mistyped character resets the streak to 0 and taints the current word.
 */
export function stepWordBurstStreak(
  state: NitroStreakState,
  input: { isCorrect: boolean; isWordDelimiter: boolean; isPassageEnd: boolean },
): { nextState: NitroStreakState; triggeredNitro: boolean } {
  if (!input.isCorrect) {
    return {
      nextState: {
        cleanWordStreak: 0,
        currentWordDirty: !input.isWordDelimiter,
        currentWordLength: input.isWordDelimiter ? 0 : state.currentWordLength + 1,
        boostsTriggered: state.boostsTriggered,
      },
      triggeredNitro: false,
    };
  }

  const nextWordLen = input.isWordDelimiter ? state.currentWordLength : state.currentWordLength + 1;
  const completedWord = (input.isWordDelimiter || input.isPassageEnd) && nextWordLen > 0;

  if (!completedWord) {
    return {
      nextState: {
        cleanWordStreak: state.cleanWordStreak,
        currentWordDirty: state.currentWordDirty,
        currentWordLength: input.isWordDelimiter ? 0 : nextWordLen,
        boostsTriggered: state.boostsTriggered,
      },
      triggeredNitro: false,
    };
  }

  if (state.currentWordDirty) {
    return {
      nextState: {
        cleanWordStreak: 0,
        currentWordDirty: false,
        currentWordLength: 0,
        boostsTriggered: state.boostsTriggered,
      },
      triggeredNitro: false,
    };
  }

  const nextStreak = state.cleanWordStreak + 1;
  if (nextStreak >= NITRO_STREAK_TARGET) {
    return {
      nextState: {
        cleanWordStreak: 0,
        currentWordDirty: false,
        currentWordLength: 0,
        boostsTriggered: state.boostsTriggered + 1,
      },
      triggeredNitro: true,
    };
  }

  return {
    nextState: {
      cleanWordStreak: nextStreak,
      currentWordDirty: false,
      currentWordLength: 0,
      boostsTriggered: state.boostsTriggered,
    },
    triggeredNitro: false,
  };
}

export interface OvertakeTrackerState {
  armedBehind: Record<string, boolean>;
  lastOvertakeMs: Record<string, number>;
}

export interface OvertakeEvent {
  rivalId: string;
  rivalLabel: string;
  paint: string;
  isGhost: boolean;
  leadMeters: number;
}

export function createOvertakeTrackerState(): OvertakeTrackerState {
  return {
    armedBehind: {},
    lastOvertakeMs: {},
  };
}

/**
 * Detects when the player passes any rival or ghost racer after trailing them,
 * using hysteresis and per-rival cooldown to avoid flickering when tied.
 */
export function detectRivalOvertakes(params: {
  playerProgress: number;
  rivals: Array<{
    id: string;
    label: string;
    progress: number;
    paint: string;
    isGhost: boolean;
  }>;
  nowMs: number;
  tracker: OvertakeTrackerState;
  trackLengthMeters?: number;
  cooldownMs?: number;
}): OvertakeEvent[] {
  const {
    playerProgress,
    rivals,
    nowMs,
    tracker,
    trackLengthMeters = 400,
    cooldownMs = 2500,
  } = params;

  if (playerProgress < 1.5) return [];

  const events: OvertakeEvent[] = [];

  for (const rival of rivals) {
    const gapPct = rival.progress - playerProgress;

    if (gapPct >= 0.35) {
      tracker.armedBehind[rival.id] = true;
      continue;
    }

    const passedPct = playerProgress - rival.progress;
    const lastMs = tracker.lastOvertakeMs[rival.id] ?? -Infinity;

    if (tracker.armedBehind[rival.id] && passedPct >= 0.2 && nowMs - lastMs >= cooldownMs) {
      tracker.armedBehind[rival.id] = false;
      tracker.lastOvertakeMs[rival.id] = nowMs;
      events.push({
        rivalId: rival.id,
        rivalLabel: rival.label,
        paint: rival.paint,
        isGhost: rival.isGhost,
        leadMeters: Math.max(1, Math.round((passedPct / 100) * trackLengthMeters)),
      });
    }
  }

  return events;
}


