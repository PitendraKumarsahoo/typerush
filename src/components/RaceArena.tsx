import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Flame, Radar, RotateCcw, ShieldAlert, Volume2, VolumeX, Zap } from 'lucide-react';
import { ASSETS, DEFAULT_CUSTOMIZATION, DIFFICULTY_PROFILES, VEHICLE_CATALOG } from '../data/catalog';
import { sessionPassageManager } from '../lib/passageManager';
import {
  NITRO_DURATION_MS,
  NITRO_STREAK_TARGET,
  calculateCumulativeMetrics,
  calculateRewards,
  computeRadarTelemetry,
  createInitialNitroStreakState,
  createOvertakeTrackerState,
  detectRivalOvertakes,
  stepWordBurstStreak,
} from '../lib/scoring';
import { soundEngine, RIVAL_PRESETS } from '../lib/sound';
import type {
  MultiplayerRoomState,
  PracticeCategory,
  RaceConfig,
  RaceSessionRecord,
  TypingPassage,
  UserProfile,
  UserSettings,
} from '../types/game';
import { OvertakeBanner, type OvertakeNotification } from './OvertakeBanner';
import { VehicleArt } from './VehicleArt';

const QUICK_TEXT_MODES: { id: PracticeCategory | 'race'; label: string }[] = [
  { id: 'common-words', label: 'Words' },
  { id: 'race', label: 'Prose' },
  { id: 'coding', label: 'Code' },
  { id: 'adaptive', label: 'Weak Keys' },
];

interface RaceArenaProps {
  config: RaceConfig;
  initialPassages: TypingPassage[];
  profile: UserProfile | null;
  settings: UserSettings;
  previousBestTimeline?: number[];
  multiplayerRoom?: MultiplayerRoomState | null;
  localPlayerId?: string;
  onSendMultiplayerProgress?: (payload: {
    progress: number;
    correctChars: number;
    netWpm: number;
    accuracy: number;
    finished: boolean;
  }) => void;
  onComplete: (result: {
    session: Omit<RaceSessionRecord, 'id' | 'userId' | 'createdAt' | 'createdAtMs'>;
    mistakeDeltas: Record<string, number>;
    isAccuracyChallenge?: boolean;
  }) => void;
  onExit: () => void;
  onToggleSound: () => void;
}

type RacePhase = 'countdown' | 'racing' | 'finished';

interface CompletedPassageEntry {
  passageId: string;
  targetText: string;
  typedText: string;
  correctChars: number;
  incorrectChars: number;
}

export const RaceArena: React.FC<RaceArenaProps> = ({
  config,
  initialPassages,
  profile,
  settings,
  previousBestTimeline,
  multiplayerRoom,
  localPlayerId,
  onSendMultiplayerProgress,
  onComplete,
  onExit,
  onToggleSound,
}) => {
  const isFinishLineRace =
    (config.mode === 'race' && config.raceFormat === 'finish-line') ||
    (config.mode === 'practice' && config.practiceMode === 'word-count');

  const isUnlimitedTimed =
    !isFinishLineRace &&
    (config.mode === 'race' ||
      config.practiceMode === 'timed' ||
      config.practiceMode === 'speed' ||
      config.practiceMode === 'accuracy' ||
      config.practiceMode === 'endurance' ||
      config.practiceMode === 'free');

  const [activeTextCategory, setActiveTextCategory] = useState<PracticeCategory | 'race'>(
    config.textCategory,
  );
  const [activeRivalId, setActiveRivalId] = useState<string>(
    config.rivalPresetId || (config.opponentType === 'ghost' ? 'personal-best' : ''),
  );

  const [passageQueue, setPassageQueue] = useState<TypingPassage[]>(() => {
    if (initialPassages.length > 0) return initialPassages;
    return [
      sessionPassageManager.selectNext({
        category: config.textCategory,
        difficulty: config.difficulty,
        durationSeconds: config.durationSeconds,
        customText: config.customText,
        charMistakeCounts: profile?.charMistakeCounts,
      }),
    ];
  });
  const [passageIndex, setPassageIndex] = useState<number>(0);
  const [completedSegments, setCompletedSegments] = useState<CompletedPassageEntry[]>([]);
  const [passageTransitioning, setPassageTransitioning] = useState(false);

  const [phase, setPhase] = useState<RacePhase>(
    multiplayerRoom?.status === 'racing' ? 'racing' : 'countdown',
  );
  const [countdown, setCountdown] = useState<number>(
    multiplayerRoom ? multiplayerRoom.countdownValue : 3,
  );
  const [typedChars, setTypedChars] = useState<string[]>([]);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [opponentProgress, setOpponentProgress] = useState(0);
  const [opponentWpm, setOpponentWpm] = useState(0);
  const [wpmTimeline, setWpmTimeline] = useState<number[]>([]);
  const [isFocused, setIsFocused] = useState(true);
  const [nitroStreak, setNitroStreak] = useState(0);
  const [nitroRemainingMs, setNitroRemainingMs] = useState(0);
  const [nitroBonusChars, setNitroBonusChars] = useState(0);
  const [overtakeBanner, setOvertakeBanner] = useState<OvertakeNotification | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const passageContainerRef = useRef<HTMLDivElement>(null);
  const activeCharRef = useRef<HTMLSpanElement>(null);
  const startTimeRef = useRef<number | null>(null);
  const lastSampleSecRef = useRef<number>(0);
  const lastMilestoneRef = useRef<number>(0);
  const mistakeMapRef = useRef<Record<string, number>>({});
  const finishedRef = useRef(false);
  const lastMpSentRef = useRef(0);
  const nitroStateRef = useRef(createInitialNitroStreakState());
  const nitroUntilRef = useRef(0);
  const nitroBonusCharsRef = useRef(0);
  const overtakeTrackerRef = useRef(createOvertakeTrackerState());
  const overtakeSeqRef = useRef(0);

  // Mutable refs for timer loop stability
  const typedCharsRef = useRef<string[]>([]);
  const passageQueueRef = useRef<TypingPassage[]>(passageQueue);
  const passageIndexRef = useRef<number>(passageIndex);
  const completedSegmentsRef = useRef<CompletedPassageEntry[]>(completedSegments);
  const totalKeystrokesRef = useRef(0);
  const correctKeystrokesRef = useRef(0);
  const wpmTimelineRef = useRef<number[]>([]);
  const opponentProgressRef = useRef(0);

  typedCharsRef.current = typedChars;
  passageQueueRef.current = passageQueue;
  passageIndexRef.current = passageIndex;
  completedSegmentsRef.current = completedSegments;
  totalKeystrokesRef.current = totalKeystrokes;
  correctKeystrokesRef.current = correctKeystrokes;
  wpmTimelineRef.current = wpmTimeline;
  opponentProgressRef.current = opponentProgress;

  const currentPassage = passageQueue[passageIndex] || passageQueue[0];

  const targetText = useMemo(() => {
    const raw = currentPassage.text.trim();
    if (
      config.mode === 'practice' &&
      config.practiceMode === 'word-count' &&
      config.wordCountTarget &&
      passageIndex === 0
    ) {
      return raw.split(' ').slice(0, config.wordCountTarget).join(' ');
    }
    return raw;
  }, [currentPassage.text, config.mode, config.practiceMode, config.wordCountTarget, passageIndex]);

  const targetTextRef = useRef(targetText);
  targetTextRef.current = targetText;

  const personalBestWpm = profile?.bestWpm && profile.bestWpm > 0 ? profile.bestWpm : 20;

  const playerVehicle = useMemo(
    () => VEHICLE_CATALOG.find((v) => v.id === config.vehicleId) || VEHICLE_CATALOG[0],
    [config.vehicleId],
  );
  const playerCustomization = useMemo(
    () =>
      profile?.vehicleCustomizations?.[playerVehicle.id] || {
        ...DEFAULT_CUSTOMIZATION,
        paint: playerVehicle.defaultPaint,
      },
    [profile, playerVehicle],
  );

  const opponentSpec = useMemo(() => {
    if (config.opponentType === 'multiplayer') {
      return {
        label: 'Multiplayer Rival',
        targetWpm: 0,
        category: playerVehicle.category,
        paint: '#06B6D4',
      };
    }

    const chosenPreset = RIVAL_PRESETS.find((r) => r.id === activeRivalId);
    if (chosenPreset) {
      const presetWpm = chosenPreset.isPersonalBest ? personalBestWpm : chosenPreset.wpm;
      return {
        label: `${chosenPreset.label} (${presetWpm} WPM)`,
        targetWpm: presetWpm,
        category: playerVehicle.category,
        paint: chosenPreset.isPersonalBest ? '#94A3B8' : '#EF4444',
      };
    }

    if (config.opponentType === 'ghost') {
      const ghostTimeline = previousBestTimeline && previousBestTimeline.length > 0 ? previousBestTimeline : [personalBestWpm];
      const avgGhost = Math.round(ghostTimeline.reduce((a, b) => a + b, 0) / ghostTimeline.length);
      return {
        label: `Personal Best (${avgGhost || personalBestWpm} WPM)`,
        targetWpm: avgGhost || personalBestWpm,
        category: playerVehicle.category,
        paint: '#94A3B8',
      };
    }
    const diff = DIFFICULTY_PROFILES[config.difficulty];
    const targetWpm = config.difficulty === 'custom' ? config.customCpuWpm : diff.cpuWpm;
    return {
      label: config.rivalLabel ? `${config.rivalLabel} (${targetWpm} WPM)` : `${diff.cpuName} (${targetWpm} WPM)`,
      targetWpm,
      category: playerVehicle.category,
      paint: '#EF4444',
    };
  }, [config, activeRivalId, personalBestWpm, playerVehicle, previousBestTimeline]);

  // Total finish-line character target (used in Finish-Line Sprint or as distance benchmark in Timed Race)
  const finishLineTotalChars = useMemo(() => {
    if (isFinishLineRace) {
      return passageQueue.reduce((sum, p, idx) => {
        if (
          config.mode === 'practice' &&
          config.practiceMode === 'word-count' &&
          config.wordCountTarget &&
          idx === 0
        ) {
          return sum + p.text.trim().split(' ').slice(0, config.wordCountTarget).join(' ').length;
        }
        return sum + p.text.trim().length;
      }, 0);
    }
    // Timed Race benchmark distance scales smoothly to opponent/duration so track progress feels accurate
    const oppWpm = opponentSpec.targetWpm > 0 ? opponentSpec.targetWpm : 60;
    const expectedOppChars = ((oppWpm * 5) / 60) * config.durationSeconds;
    return Math.max(250, Math.round(expectedOppChars * 1.1));
  }, [isFinishLineRace, passageQueue, config, opponentSpec.targetWpm]);

  // Current passage correct/incorrect + cumulative session totals
  const currentPassageCorrect = useMemo(() => {
    let count = 0;
    for (let i = 0; i < typedChars.length; i++) {
      if (typedChars[i] === targetText[i]) count += 1;
    }
    return count;
  }, [typedChars, targetText]);

  const currentPassageIncorrect = typedChars.length - currentPassageCorrect;

  const completedCorrectTotal = useMemo(
    () => completedSegments.reduce((s, seg) => s + seg.correctChars, 0),
    [completedSegments],
  );
  const completedIncorrectTotal = useMemo(
    () => completedSegments.reduce((s, seg) => s + seg.incorrectChars, 0),
    [completedSegments],
  );

  const cumulativeCorrectChars = completedCorrectTotal + currentPassageCorrect;
  const cumulativeIncorrectChars = completedIncorrectTotal + currentPassageIncorrect;
  const cumulativeTypedChars = cumulativeCorrectChars + cumulativeIncorrectChars;

  const isNitroActive = nitroRemainingMs > 0;

  const playerProgress = useMemo(() => {
    if (finishLineTotalChars <= 0) return 0;
    const bonus = config.mode === 'race' && !isFinishLineRace ? nitroBonusChars : 0;
    return Math.min(100, ((cumulativeCorrectChars + bonus) / finishLineTotalChars) * 100);
  }, [cumulativeCorrectChars, nitroBonusChars, finishLineTotalChars, config.mode, isFinishLineRace]);

  const liveNetWpm = useMemo(() => {
    if (elapsedMs < 400) return 0;
    const mins = elapsedMs / 60000;
    return Math.min(320, Math.max(0, Math.round(cumulativeCorrectChars / 5 / mins)));
  }, [cumulativeCorrectChars, elapsedMs]);

  const liveAccuracy = useMemo(() => {
    if (totalKeystrokes === 0) return 100;
    return Math.round((correctKeystrokes / totalKeystrokes) * 1000) / 10;
  }, [correctKeystrokes, totalKeystrokes]);

  const finishRace = useCallback(
    (
      finalElapsedMs: number,
      allSegments: CompletedPassageEntry[],
      activeTyped: string[],
      activeTarget: string,
      finalTotalKeys: number,
      finalCorrectKeys: number,
      finalOppProg?: number,
    ) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setPhase('finished');

      const combinedPassages = [
        ...allSegments.map((s) => ({ typedText: s.typedText, targetText: s.targetText })),
        ...(activeTyped.length > 0
          ? [{ typedText: activeTyped.join(''), targetText: activeTarget }]
          : []),
      ];

      const finalCorrect =
        allSegments.reduce((s, seg) => s + seg.correctChars, 0) +
        activeTyped.reduce((acc, ch, i) => (ch === activeTarget[i] ? acc + 1 : acc), 0);
      const finalIncorrect =
        allSegments.reduce((s, seg) => s + seg.incorrectChars, 0) +
        (activeTyped.length -
          activeTyped.reduce((acc, ch, i) => (ch === activeTarget[i] ? acc + 1 : acc), 0));

      const mins = Math.max(finalElapsedMs / 60000, 1 / 60);
      const fallbackWpm = Math.min(320, Math.max(0, Math.round(finalCorrect / 5 / mins)));
      const timeline = wpmTimelineRef.current.length > 0 ? wpmTimelineRef.current : [fallbackWpm];

      const metrics = calculateCumulativeMetrics({
        passages: combinedPassages,
        totalKeystrokes: finalTotalKeys,
        correctKeystrokes: finalCorrectKeys,
        elapsedMs: Math.max(500, finalElapsedMs),
        wpmTimeline: timeline,
      });

      const finalBoostBonus =
        config.mode === 'race' && !isFinishLineRace ? nitroBonusCharsRef.current : 0;
      const finalProg = Math.min(
        100,
        ((finalCorrect + finalBoostBonus) / Math.max(1, finishLineTotalChars)) * 100,
      );
      const oppProgressFinal = finalOppProg ?? opponentProgressRef.current;

      let outcome: 'win' | 'loss' | 'completed' = 'completed';
      if (config.mode === 'race') {
        if (config.opponentType === 'multiplayer' && multiplayerRoom) {
          const me = multiplayerRoom.players.find((p) => p.playerId === localPlayerId);
          const rivals = multiplayerRoom.players.filter((p) => p.playerId !== localPlayerId);
          if (me?.placement != null) {
            outcome = me.placement === 1 ? 'win' : 'loss';
          } else if (config.raceFormat === 'timed') {
            const bestRivalChars = rivals.reduce(
              (max, p) => Math.max(max, p.correctChars ?? 0),
              0,
            );
            outcome = finalCorrect >= bestRivalChars ? 'win' : 'loss';
          } else {
            const bestRival = rivals.reduce((max, p) => Math.max(max, p.progress), 0);
            outcome = finalProg >= bestRival ? 'win' : 'loss';
          }
        } else if (config.opponentType !== 'solo') {
          outcome = finalProg >= oppProgressFinal ? 'win' : 'loss';
        }
      }

      if (outcome === 'win') soundEngine.playVictory();
      else if (outcome === 'loss') soundEngine.playDefeat();
      else soundEngine.playVictory();

      const diffMult = DIFFICULTY_PROFILES[config.difficulty]?.xpMultiplier || 1;
      const rewards = calculateRewards({
        netWpm: metrics.netWpm,
        accuracy: metrics.accuracy,
        outcome,
        xpMultiplier: diffMult,
        mode: config.mode,
      });

      if (config.opponentType === 'multiplayer' && onSendMultiplayerProgress) {
        onSendMultiplayerProgress({
          progress: Number(finalProg.toFixed(1)),
          correctChars: finalCorrect,
          netWpm: metrics.netWpm,
          accuracy: metrics.accuracy,
          finished: true,
        });
      }

      onComplete({
        session: {
          mode: config.mode,
          vehicleId: playerVehicle.id,
          vehicleCategory: playerVehicle.category,
          opponentType: activeRivalId === 'personal-best' ? 'ghost' : config.opponentType,
          opponentName:
            config.mode === 'practice'
              ? `Practice · ${activeTextCategory}`
              : opponentSpec.label,
          difficulty: config.difficulty,
          durationSeconds: config.durationSeconds,
          textCategory: activeTextCategory,
          outcome,
          netWpm: metrics.netWpm,
          grossWpm: metrics.grossWpm,
          accuracy: metrics.accuracy,
          cpm: metrics.cpm,
          consistency: metrics.consistency,
          correctChars: finalCorrect,
          incorrectChars: finalIncorrect,
          correctWords: metrics.correctWords,
          incorrectWords: metrics.incorrectWords,
          errorCount: metrics.errorCount,
          completionTimeSeconds: Number((finalElapsedMs / 1000).toFixed(2)),
          xpEarned: rewards.xpEarned,
          coinsEarned: rewards.coinsEarned,
          wpmTimeline: timeline,
          mistypedWords: metrics.mistypedWords,
        },
        mistakeDeltas: { ...mistakeMapRef.current },
        isAccuracyChallenge:
          config.mode === 'practice' &&
          config.practiceMode === 'accuracy' &&
          metrics.accuracy >= (config.accuracyMin || 95),
      });
    },
    [
      finishLineTotalChars,
      config,
      activeRivalId,
      activeTextCategory,
      multiplayerRoom,
      localPlayerId,
      playerVehicle,
      opponentSpec.label,
      onComplete,
      onSendMultiplayerProgress,
    ],
  );

  // Seamless passage progression when user finishes the current passage
  const advanceToNextPassage = useCallback(
    (
      justTyped: string[],
      currentTarget: string,
      nextTotalKeys: number,
      nextCorrectKeys: number,
    ) => {
      let segCorrect = 0;
      for (let i = 0; i < justTyped.length; i++) {
        if (justTyped[i] === currentTarget[i]) segCorrect += 1;
      }
      const segIncorrect = justTyped.length - segCorrect;

      const newEntry: CompletedPassageEntry = {
        passageId: passageQueueRef.current[passageIndexRef.current]?.id || 'passage',
        targetText: currentTarget,
        typedText: justTyped.join(''),
        correctChars: segCorrect,
        incorrectChars: segIncorrect,
      };

      const nextCompleted = [...completedSegmentsRef.current, newEntry];
      const nextIdx = passageIndexRef.current + 1;

      // In Finish-Line Race, finishing the final queued passage immediately wins/ends the race!
      if (isFinishLineRace && nextIdx >= passageQueueRef.current.length) {
        const nowElapsed = startTimeRef.current ? Date.now() - startTimeRef.current : elapsedMs;
        setCompletedSegments(nextCompleted);
        finishRace(
          nowElapsed,
          nextCompleted,
          [],
          currentTarget,
          nextTotalKeys,
          nextCorrectKeys,
          opponentProgressRef.current,
        );
        return;
      }

      // In Unlimited Timed mode (or if queued passages run low), pull a fresh unused passage dynamically
      if (nextIdx >= passageQueueRef.current.length) {
        const currentId = passageQueueRef.current[passageIndexRef.current]?.id;
        const fresh = sessionPassageManager.selectNext({
          category: activeTextCategory,
          difficulty: config.difficulty,
          durationSeconds: config.durationSeconds,
          excludeId: currentId,
          customText: config.customText,
          charMistakeCounts: profile?.charMistakeCounts,
        });
        const nextQueue = [...passageQueueRef.current, fresh];
        passageQueueRef.current = nextQueue;
        setPassageQueue(nextQueue);
      }

      soundEngine.playPassageComplete();
      completedSegmentsRef.current = nextCompleted;
      passageIndexRef.current = nextIdx;
      typedCharsRef.current = [];

      setPassageTransitioning(true);
      setCompletedSegments(nextCompleted);
      setPassageIndex(nextIdx);
      setTypedChars([]);

      if (passageContainerRef.current) {
        passageContainerRef.current.scrollTop = 0;
      }
      setTimeout(() => setPassageTransitioning(false), 160);
    },
    [
      isFinishLineRace,
      elapsedMs,
      finishRace,
      activeTextCategory,
      config.difficulty,
      config.durationSeconds,
      config.customText,
      profile?.charMistakeCounts,
    ],
  );

  // Sync multiplayer countdown, race start, and server-authoritative finish
  useEffect(() => {
    if (config.opponentType !== 'multiplayer' || !multiplayerRoom) return;
    if (multiplayerRoom.status === 'countdown') {
      setPhase('countdown');
      setCountdown(multiplayerRoom.countdownValue);
      soundEngine.playCountdownBeep(multiplayerRoom.countdownValue);
    } else if (multiplayerRoom.status === 'racing' && phase !== 'racing' && !finishedRef.current) {
      setPhase('racing');
      setCountdown(0);
      startTimeRef.current = Date.now();
      soundEngine.playStartHorn();
      setTimeout(() => inputRef.current?.focus(), 50);
    } else if (multiplayerRoom.status === 'finished' && !finishedRef.current) {
      const elapsedNow = startTimeRef.current
        ? Date.now() - startTimeRef.current
        : config.durationSeconds * 1000;
      finishRace(
        elapsedNow,
        completedSegmentsRef.current,
        typedCharsRef.current,
        targetTextRef.current,
        totalKeystrokesRef.current,
        correctKeystrokesRef.current,
      );
    }
  }, [config.opponentType, config.durationSeconds, multiplayerRoom, phase, finishRace]);

  // Solo / CPU / Ghost countdown timer
  useEffect(() => {
    if (config.opponentType === 'multiplayer') return;
    if (phase !== 'countdown') return;

    soundEngine.playCountdownBeep(3);
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setPhase('racing');
          startTimeRef.current = Date.now();
          soundEngine.playStartHorn();
          setTimeout(() => inputRef.current?.focus(), 40);
          return 0;
        }
        soundEngine.playCountdownBeep(prev - 1);
        return prev - 1;
      });
    }, 850);

    return () => clearInterval(timer);
  }, [phase, config.opponentType]);

  // High-resolution race loop (Timer + CPU/Ghost Opponent + WPM timeline sampling)
  useEffect(() => {
    if (phase !== 'racing') return;

    const interval = setInterval(() => {
      if (!startTimeRef.current || finishedRef.current) return;
      const now = Date.now();
      const elapsed = now - startTimeRef.current;
      setElapsedMs(elapsed);

      const nitroLeft = Math.max(0, nitroUntilRef.current - now);
      setNitroRemainingMs((prev) => (prev === nitroLeft ? prev : nitroLeft));

      const activeTyped = typedCharsRef.current;
      const activeTarget = targetTextRef.current;
      let activeCorrect = 0;
      for (let i = 0; i < activeTyped.length; i++) {
        if (activeTyped[i] === activeTarget[i]) activeCorrect += 1;
      }
      const totalCorrectNow =
        completedSegmentsRef.current.reduce((s, seg) => s + seg.correctChars, 0) + activeCorrect;

      const progressPctNow = Math.min(
        100,
        (totalCorrectNow / Math.max(1, finishLineTotalChars)) * 100,
      );
      const milestone = Math.floor(progressPctNow / 25);
      if (milestone > lastMilestoneRef.current && milestone >= 1 && milestone <= 3) {
        lastMilestoneRef.current = milestone;
        const minsNow = Math.max(elapsed / 60000, 1 / 60);
        const wpmNow = Math.min(320, Math.round(totalCorrectNow / 5 / minsNow));
        soundEngine.playEngineShift(wpmNow);
      }

      const sec = Math.floor(elapsed / 1000);
      if (sec > lastSampleSecRef.current) {
        lastSampleSecRef.current = sec;
        const mins = Math.max(elapsed / 60000, 1 / 60);
        const sampleWpm = Math.min(320, Math.round(totalCorrectNow / 5 / mins));
        setWpmTimeline((prev) => [...prev.slice(-119), sampleWpm]);
      }

      let oppPct = opponentProgressRef.current;
      if (config.mode === 'race' && config.opponentType !== 'multiplayer' && config.opponentType !== 'solo') {
        const elapsedSec = elapsed / 1000;
        let oppWpmNow = opponentSpec.targetWpm;
        if (
          (config.opponentType === 'ghost' || activeRivalId === 'personal-best') &&
          previousBestTimeline &&
          previousBestTimeline.length > 0 &&
          activeRivalId !== 'personal-best'
        ) {
          const idx = Math.min(previousBestTimeline.length - 1, Math.floor(elapsedSec));
          oppWpmNow = previousBestTimeline[idx] || opponentSpec.targetWpm;
        } else {
          const ramp = Math.min(1, elapsedSec / 1.5);
          const wave = 1 + Math.sin(elapsedSec * 0.9) * 0.04;
          oppWpmNow = opponentSpec.targetWpm * ramp * wave;
        }
        setOpponentWpm(Math.round(oppWpmNow));

        const charsPerSec = (opponentSpec.targetWpm * 5) / 60;
        const expectedChars = charsPerSec * elapsedSec * Math.min(1, (elapsedSec + 0.3) / 1.2);
        oppPct = Math.min(100, (expectedChars / Math.max(1, finishLineTotalChars)) * 100);
        opponentProgressRef.current = oppPct;
        setOpponentProgress(oppPct);

        if (isFinishLineRace && oppPct >= 100) {
          finishRace(
            elapsed,
            completedSegmentsRef.current,
            activeTyped,
            activeTarget,
            totalKeystrokesRef.current,
            correctKeystrokesRef.current,
            oppPct,
          );
          return;
        }
      }

      // Timed race or timed practice expiration check
      if (isUnlimitedTimed && config.practiceMode !== 'free' && elapsed >= config.durationSeconds * 1000) {
        finishRace(
          config.durationSeconds * 1000,
          completedSegmentsRef.current,
          activeTyped,
          activeTarget,
          totalKeystrokesRef.current,
          correctKeystrokesRef.current,
          oppPct,
        );
      }
    }, 80);

    return () => clearInterval(interval);
  }, [
    phase,
    config.mode,
    config.opponentType,
    config.durationSeconds,
    config.practiceMode,
    opponentSpec.targetWpm,
    previousBestTimeline,
    finishLineTotalChars,
    isFinishLineRace,
    isUnlimitedTimed,
    finishRace,
  ]);

  // Send multiplayer progress throttled (~160ms)
  useEffect(() => {
    if (config.opponentType !== 'multiplayer' || phase !== 'racing' || !onSendMultiplayerProgress) return;
    const now = Date.now();
    if (now - lastMpSentRef.current < 160) return;
    lastMpSentRef.current = now;
    onSendMultiplayerProgress({
      progress: Number(playerProgress.toFixed(1)),
      correctChars: cumulativeCorrectChars,
      netWpm: liveNetWpm,
      accuracy: liveAccuracy,
      finished: false,
    });
  }, [
    config.opponentType,
    phase,
    playerProgress,
    cumulativeCorrectChars,
    liveNetWpm,
    liveAccuracy,
    onSendMultiplayerProgress,
  ]);

  // Auto-scroll active character smoothly into view
  useEffect(() => {
    if (activeCharRef.current && passageContainerRef.current) {
      const charEl = activeCharRef.current;
      const box = passageContainerRef.current;
      const charTop = charEl.offsetTop;
      const boxHeight = box.clientHeight;
      if (charTop > box.scrollTop + boxHeight * 0.62 || charTop < box.scrollTop + 20) {
        box.scrollTo({
          top: Math.max(0, charTop - boxHeight * 0.35),
          behavior: settings.animationsEnabled ? 'smooth' : 'auto',
        });
      }
    }
  }, [typedChars.length, passageIndex, settings.animationsEnabled]);

  // SMART RESET: Always loads a brand-new unused passage (excluding the current one) and resets all session state cleanly
  const resetArenaWithCategory = useCallback(
    (nextCategory: PracticeCategory | 'race', playDefaultResetSound = true) => {
      finishedRef.current = false;
      startTimeRef.current = null;
      lastSampleSecRef.current = 0;
      lastMilestoneRef.current = 0;
      mistakeMapRef.current = {};
      nitroStateRef.current = createInitialNitroStreakState();
      nitroUntilRef.current = 0;
      nitroBonusCharsRef.current = 0;
      overtakeTrackerRef.current = createOvertakeTrackerState();

      if (playDefaultResetSound) {
        soundEngine.playReset();
      }

      const currentId = passageQueueRef.current[passageIndexRef.current]?.id || null;
      const newCount = isFinishLineRace ? Math.max(2, initialPassages.length || 3) : 2;
      const freshSequence = sessionPassageManager.buildSequence({
        count: newCount,
        category: nextCategory,
        difficulty: config.difficulty,
        durationSeconds: config.durationSeconds,
        excludeFirstId: currentId,
        customText: nextCategory === 'custom' ? config.customText : undefined,
        charMistakeCounts: profile?.charMistakeCounts,
      });

      passageQueueRef.current = freshSequence;
      passageIndexRef.current = 0;
      completedSegmentsRef.current = [];
      typedCharsRef.current = [];
      totalKeystrokesRef.current = 0;
      correctKeystrokesRef.current = 0;
      wpmTimelineRef.current = [];
      opponentProgressRef.current = 0;

      setPassageQueue(freshSequence);
      setPassageIndex(0);
      setCompletedSegments([]);
      setTypedChars([]);
      setTotalKeystrokes(0);
      setCorrectKeystrokes(0);
      setElapsedMs(0);
      setOpponentProgress(0);
      setOpponentWpm(0);
      setWpmTimeline([]);
      setNitroStreak(0);
      setNitroRemainingMs(0);
      setNitroBonusChars(0);
      setOvertakeBanner(null);
      setCountdown(3);
      setPhase('countdown');

      if (inputRef.current) {
        inputRef.current.value = '';
      }
      if (passageContainerRef.current) {
        passageContainerRef.current.scrollTop = 0;
      }
    },
    [
      isFinishLineRace,
      initialPassages.length,
      config.difficulty,
      config.durationSeconds,
      config.customText,
      profile?.charMistakeCounts,
    ],
  );

  const handleSmartReset = useCallback(() => {
    resetArenaWithCategory(activeTextCategory, true);
  }, [resetArenaWithCategory, activeTextCategory]);

  const handleQuickTextModeChange = (nextCategory: PracticeCategory | 'race') => {
    soundEngine.playUiClick();
    setActiveTextCategory(nextCategory);
    resetArenaWithCategory(nextCategory, false);
  };

  const handleRivalChange = (nextRivalId: string) => {
    soundEngine.playRivalSelect();
    setActiveRivalId(nextRivalId);
    if (typedCharsRef.current.length > 0 || completedSegmentsRef.current.length > 0) {
      resetArenaWithCategory(activeTextCategory, false);
    }
  };

  const applyNitroKeystroke = useCallback(
    (isCorrect: boolean, isWordDelimiter: boolean, isPassageEnd: boolean) => {
      if (config.mode !== 'race') return;

      const { nextState, triggeredNitro } = stepWordBurstStreak(nitroStateRef.current, {
        isCorrect,
        isWordDelimiter,
        isPassageEnd,
      });
      nitroStateRef.current = nextState;
      setNitroStreak(nextState.cleanWordStreak);

      const now = Date.now();
      if (triggeredNitro) {
        nitroUntilRef.current = now + NITRO_DURATION_MS;
        setNitroRemainingMs(NITRO_DURATION_MS);
        soundEngine.playNitroBoost();
        if (!isFinishLineRace) {
          nitroBonusCharsRef.current += 6;
          setNitroBonusChars(nitroBonusCharsRef.current);
        }
      } else if (isCorrect && now < nitroUntilRef.current && !isFinishLineRace) {
        nitroBonusCharsRef.current += 0.4;
        setNitroBonusChars(nitroBonusCharsRef.current);
      }
    },
    [config.mode, isFinishLineRace],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (phase !== 'racing' || finishedRef.current) return;

    if (e.key === 'Tab' || (e.key === ' ' && e.target === document.body)) {
      e.preventDefault();
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (config.mode === 'race' && typedCharsRef.current.length > 0) {
        const cur = nitroStateRef.current;
        if (cur.currentWordLength === 0) {
          // Backspacing across a word boundary resets burst streak so spaces cannot be farmed
          nitroStateRef.current = {
            ...cur,
            cleanWordStreak: 0,
            currentWordDirty: true,
          };
          setNitroStreak(0);
        } else {
          nitroStateRef.current = {
            ...cur,
            currentWordLength: Math.max(0, cur.currentWordLength - 1),
          };
        }
      }
      setTypedChars((prev) => prev.slice(0, -1));
      return;
    }

    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();

    const idx = typedCharsRef.current.length;
    if (idx >= targetText.length) return;

    const expected = targetText[idx];
    const isCorrect = e.key === expected;

    const nextTyped = [...typedCharsRef.current, e.key];
    const nextTotal = totalKeystrokesRef.current + 1;
    const nextCorrectKeys = correctKeystrokesRef.current + (isCorrect ? 1 : 0);

    if (!isCorrect) {
      mistakeMapRef.current[expected] = (mistakeMapRef.current[expected] || 0) + 1;
    }

    soundEngine.playKeystroke(isCorrect, expected === ' ');
    applyNitroKeystroke(isCorrect, expected === ' ', nextTyped.length >= targetText.length);

    typedCharsRef.current = nextTyped;
    totalKeystrokesRef.current = nextTotal;
    correctKeystrokesRef.current = nextCorrectKeys;

    setTypedChars(nextTyped);
    setTotalKeystrokes(nextTotal);
    setCorrectKeystrokes(nextCorrectKeys);

    // Passage completed: automatically advance to the next passage (or end Finish-Line race)
    if (nextTyped.length >= targetText.length) {
      advanceToNextPassage(nextTyped, targetText, nextTotal, nextCorrectKeys);
    }
  };

  const handleMobileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    e.target.value = '';
    if (!val || phase !== 'racing' || finishedRef.current) return;

    let nextTyped = [...typedCharsRef.current];
    let nextTotal = totalKeystrokesRef.current;
    let nextCorrectKeys = correctKeystrokesRef.current;

    for (const ch of val) {
      if (nextTyped.length >= targetText.length) break;
      const expected = targetText[nextTyped.length];
      const ok = ch === expected;
      if (!ok) {
        mistakeMapRef.current[expected] = (mistakeMapRef.current[expected] || 0) + 1;
      }
      nextTyped.push(ch);
      nextTotal += 1;
      if (ok) nextCorrectKeys += 1;
      soundEngine.playKeystroke(ok, expected === ' ');
      applyNitroKeystroke(ok, expected === ' ', nextTyped.length >= targetText.length);
    }

    typedCharsRef.current = nextTyped;
    totalKeystrokesRef.current = nextTotal;
    correctKeystrokesRef.current = nextCorrectKeys;

    setTypedChars(nextTyped);
    setTotalKeystrokes(nextTotal);
    setCorrectKeystrokes(nextCorrectKeys);

    if (nextTyped.length >= targetText.length) {
      advanceToNextPassage(nextTyped, targetText, nextTotal, nextCorrectKeys);
    }
  };

  const remainingSeconds =
    config.practiceMode === 'free' || isFinishLineRace
      ? Math.floor(elapsedMs / 1000)
      : Math.max(0, Math.ceil((config.durationSeconds * 1000 - elapsedMs) / 1000));

  const positionText =
    config.mode === 'practice'
      ? 'Training Run'
      : config.opponentType === 'multiplayer' && multiplayerRoom
      ? (() => {
          const sorted = [...multiplayerRoom.players].sort((a, b) => b.progress - a.progress);
          const rank = sorted.findIndex((p) => p.playerId === localPlayerId) + 1;
          return rank > 0 ? `#${rank} of ${sorted.length}` : '1st';
        })()
      : playerProgress >= opponentProgress
      ? '1st Place'
      : '2nd Place';

  const passageFontClass =
    settings.typingFontSize === 'xl'
      ? 'text-2xl md:text-[30px] leading-[1.7]'
      : settings.typingFontSize === 'md'
      ? 'text-lg md:text-xl leading-[1.7]'
      : 'text-xl md:text-2xl leading-[1.7]';

  const activeLanes = useMemo(() => {
    if (config.opponentType === 'multiplayer' && multiplayerRoom) {
      return multiplayerRoom.players.map((p) => ({
        id: p.playerId,
        label: p.playerId === localPlayerId ? `${p.displayName} (You)` : p.displayName,
        progress: p.playerId === localPlayerId ? playerProgress : p.progress,
        wpm: p.playerId === localPlayerId ? liveNetWpm : p.netWpm,
        category:
          VEHICLE_CATALOG.find((v) => v.id === p.vehicleId)?.category || playerVehicle.category,
        paint: p.paintColor,
        isPlayer: p.playerId === localPlayerId,
      }));
    }

    const lanes = [
      {
        id: 'player',
        label: `${profile?.displayName || 'You'} · ${playerVehicle.name}`,
        progress: playerProgress,
        wpm: liveNetWpm,
        category: playerVehicle.category,
        paint: playerCustomization.paint,
        isPlayer: true,
      },
    ];

    if (config.mode === 'race' && config.opponentType !== 'solo') {
      lanes.push({
        id: 'opponent',
        label: opponentSpec.label,
        progress: opponentProgress,
        wpm: opponentWpm,
        category: opponentSpec.category,
        paint: opponentSpec.paint,
        isPlayer: false,
      });
    }

    return lanes;
  }, [
    config.opponentType,
    config.mode,
    multiplayerRoom,
    localPlayerId,
    playerProgress,
    liveNetWpm,
    playerVehicle,
    profile?.displayName,
    playerCustomization.paint,
    opponentSpec,
    opponentProgress,
    opponentWpm,
  ]);

  const TRACK_METERS = 400;
  const radarTelemetry = useMemo(
    () =>
      computeRadarTelemetry(
        activeLanes.map((l) => ({
          id: l.id,
          label: l.label,
          progress: l.progress,
          wpm: l.wpm,
          paint: l.paint,
          isPlayer: l.isPlayer,
        })),
        TRACK_METERS,
      ),
    [activeLanes],
  );

  const sortedRadar = useMemo(
    () => [...radarTelemetry].sort((a, b) => a.rank - b.rank),
    [radarTelemetry],
  );

  // Detect rival and ghost overtakes and trigger spring-physics notification banner
  useEffect(() => {
    if (phase !== 'racing' || config.mode !== 'race' || config.opponentType === 'solo') return;

    const isGhostMode =
      config.opponentType === 'ghost' || activeRivalId === 'personal-best';
    const rivals = activeLanes
      .filter((l) => !l.isPlayer)
      .map((l) => ({
        id: l.id,
        label: l.label,
        progress: l.progress,
        paint: l.paint,
        isGhost: isGhostMode,
      }));

    if (rivals.length === 0) return;

    const events = detectRivalOvertakes({
      playerProgress,
      rivals,
      nowMs: Date.now(),
      tracker: overtakeTrackerRef.current,
      trackLengthMeters: TRACK_METERS,
    });

    if (events.length > 0) {
      const latest = events[events.length - 1];
      const playerRank =
        sortedRadar.find((r) => r.isPlayer)?.rank ?? 1;
      overtakeSeqRef.current += 1;
      setOvertakeBanner({
        id: overtakeSeqRef.current,
        rivalName: latest.rivalLabel.split('·')[0].split('(')[0].trim(),
        paint: latest.paint,
        isGhost: latest.isGhost,
        leadMeters: latest.leadMeters,
        newRank: playerRank,
        wpm: liveNetWpm,
      });
      soundEngine.playOvertake();
    }
  }, [
    phase,
    config.mode,
    config.opponentType,
    activeRivalId,
    activeLanes,
    playerProgress,
    sortedRadar,
    liveNetWpm,
  ]);

  const handleDismissOvertake = useCallback((id: number) => {
    setOvertakeBanner((prev) => (prev?.id === id ? null : prev));
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Top Arena Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Exit Arena
          </button>

          {config.opponentType !== 'multiplayer' && (
            <div
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800"
              role="group"
              aria-label="Passage text category"
            >
              {QUICK_TEXT_MODES.map((tab) => {
                const isSelected =
                  tab.id === 'race'
                    ? activeTextCategory === 'race' ||
                      activeTextCategory === 'sentences' ||
                      activeTextCategory === 'paragraphs'
                    : activeTextCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleQuickTextModeChange(tab.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden xl:flex items-center gap-2">
            <span>{currentPassage.title}</span>
            <span aria-hidden="true">·</span>
            <span>{isFinishLineRace ? 'Finish-Line Sprint' : 'Timed Continuous'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {config.mode === 'race' && config.opponentType !== 'multiplayer' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-medium whitespace-nowrap">Rival:</span>
              <select
                value={activeRivalId}
                onChange={(e) => handleRivalChange(e.target.value)}
                aria-label="Select rival pace"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-orange-500 cursor-pointer"
              >
                {!activeRivalId && (
                  <option value="">
                    {DIFFICULTY_PROFILES[config.difficulty].label} (
                    {config.difficulty === 'custom'
                      ? config.customCpuWpm
                      : DIFFICULTY_PROFILES[config.difficulty].cpuWpm}{' '}
                    WPM)
                  </option>
                )}
                {RIVAL_PRESETS.map((preset) => {
                  const displayWpm = preset.isPersonalBest ? personalBestWpm : preset.wpm;
                  return (
                    <option key={preset.id} value={preset.id}>
                      {preset.label} ({displayWpm} WPM)
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={() => {
              const turningOn = !settings.soundEnabled;
              onToggleSound();
              if (turningOn) {
                soundEngine.enabled = true;
                soundEngine.playUiClick();
              }
            }}
            aria-label={settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
            title={settings.soundEnabled ? 'Sound effects on (click to mute)' : 'Sound effects muted (click to enable)'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-orange-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {config.opponentType !== 'multiplayer' && (
            <button
              type="button"
              onClick={handleSmartReset}
              title="Reset race with a brand-new passage"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Live Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {config.practiceMode === 'free' || isFinishLineRace ? 'Elapsed' : 'Time Left'}
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
            {remainingSeconds}s
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Session Speed</div>
          <div className="font-mono text-2xl font-bold text-orange-500 tabular-nums mt-0.5">
            {liveNetWpm} <span className="text-xs font-normal text-slate-400">WPM</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Accuracy</div>
          <div className="font-mono text-2xl font-bold text-emerald-500 tabular-nums mt-0.5">
            {liveAccuracy}%
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Typed</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-0.5">
            <span className="text-emerald-500">{cumulativeCorrectChars}</span>
            <span className="text-slate-500 mx-1">/</span>
            <span className="text-red-400">{cumulativeIncorrectChars} err</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Track Distance</div>
          <div className="font-mono text-2xl font-bold text-cyan-400 tabular-nums mt-0.5">
            {Math.round(playerProgress)}%
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">Position</div>
          <div className="font-display text-2xl font-bold text-amber-400 tracking-wide mt-0.5">
            {positionText}
          </div>
        </div>
      </div>

      {/* Cinematic Racing Track */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0B101B]">
        <img
          src={ASSETS.trackBanner}
          alt="Midnight racing straightaway"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#080B12]/70 via-[#0B101B]/80 to-[#080B12]/90 pointer-events-none" />

        {phase === 'countdown' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-[2px]">
            <p className="text-xs font-semibold tracking-widest text-orange-400 uppercase mb-1">
              Drivers Ready
            </p>
            <div className="font-display text-7xl md:text-8xl font-extrabold text-white tabular-nums">
              {countdown > 0 ? countdown : 'GO!'}
            </div>
          </div>
        )}

        {/* Spring-Physics Overtake Notification Banner */}
        <div className="absolute top-3 right-3 md:top-4 md:right-4 z-30 pointer-events-none">
          <OvertakeBanner
            notification={overtakeBanner}
            animationsEnabled={settings.animationsEnabled}
            onDismiss={handleDismissOvertake}
          />
        </div>

        <div className="relative z-10 p-5 md:p-6 space-y-4">
          {/* Race Track Header + Minimap Radar Widget */}
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 px-4 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-400">
              <div className="flex items-center gap-2 text-slate-200 font-semibold">
                <Radar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>TRACK RADAR</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-400 font-normal">0m – {TRACK_METERS}m</span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {config.mode === 'race' && (
                  <div
                    className={`flex items-center gap-2.5 px-2.5 py-1 rounded-lg border transition-colors ${
                      isNitroActive
                        ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.22)]'
                        : 'border-slate-800 bg-slate-900/90 text-slate-300'
                    }`}
                    aria-label="Nitro burst streak meter"
                  >
                    {isNitroActive ? (
                      <>
                        <Flame className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span className="font-bold tracking-wider text-cyan-200">
                          NITRO {(nitroRemainingMs / 1000).toFixed(1)}s
                        </span>
                        <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-400 to-sky-200 transition-all duration-75"
                            style={{
                              width: `${Math.min(100, (nitroRemainingMs / NITRO_DURATION_MS) * 100)}%`,
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="text-[11px] font-semibold text-slate-300">
                          BURST {nitroStreak}/{NITRO_STREAK_TARGET}
                        </span>
                        <div className="flex items-center gap-1" aria-hidden="true">
                          {Array.from({ length: NITRO_STREAK_TARGET }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`w-2.5 h-1.5 rounded-xs transition-colors ${
                                idx < nitroStreak ? 'bg-cyan-400' : 'bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold">
                  <Flag className="w-3.5 h-3.5" />
                  {isFinishLineRace ? 'FINISH LINE' : 'TIMED SECTOR'}
                </span>
              </div>
            </div>

            {/* Linear Track Minimap Radar Rail */}
            <div
              className="relative h-7 rounded-lg bg-slate-900/95 border border-slate-800 overflow-hidden"
              aria-label="Race track minimap radar"
            >
              {/* Distance sector grid lines (100m, 200m, 300m) */}
              {[25, 50, 75].map((pct) => (
                <div
                  key={pct}
                  className="absolute top-0 bottom-0 w-px bg-slate-800 pointer-events-none"
                  style={{ left: `${pct}%` }}
                />
              ))}
              <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-px bg-slate-700/70 pointer-events-none" />

              {/* Active racer radar markers */}
              {radarTelemetry.map((r) => {
                const shortTag = r.isPlayer ? 'YOU' : `P${r.rank}`;
                return (
                  <div
                    key={r.id}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-100 ease-out flex items-center gap-1"
                    style={{
                      left: `${Math.min(95, Math.max(5, r.progress))}%`,
                      zIndex: r.isPlayer ? 20 : 10,
                    }}
                    title={`${r.label}: ${r.meters}m`}
                  >
                    <span
                      className={`w-3 h-3 rounded-full border ${
                        r.isPlayer ? 'border-white ring-2 ring-orange-400/50' : 'border-slate-950'
                      }`}
                      style={{ backgroundColor: r.paint }}
                    />
                    <span
                      className={`text-[10px] font-mono font-bold tracking-tight px-1 rounded bg-slate-950/85 ${
                        r.isPlayer ? 'text-orange-400' : 'text-slate-300'
                      }`}
                    >
                      {shortTag}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Live Relative Gap Distances in Meters Between All Active Racers */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-mono tabular-nums text-slate-300">
              {sortedRadar.map((r, idx) => {
                const secondMeters = sortedRadar[1]?.meters ?? r.meters;
                const leadDelta = r.meters - secondMeters;
                const shortName = r.label.split('·')[0].split('(')[0].trim();

                let gapLabel = '';
                if (sortedRadar.length > 1) {
                  if (idx === 0) {
                    gapLabel = leadDelta > 0 ? `+${leadDelta}m lead` : 'EVEN (0m)';
                  } else {
                    const vsLeader = `${r.gapToLeaderMeters}m`;
                    const vsPlayer =
                      !r.isPlayer && sortedRadar[0] && !sortedRadar[0].isPlayer
                        ? ` (${r.relativeGapMeters >= 0 ? '+' : ''}${r.relativeGapMeters}m vs you)`
                        : '';
                    gapLabel = `${vsLeader}${vsPlayer}`;
                  }
                }

                return (
                  <div key={r.id} className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: r.paint }}
                    />
                    <span className={r.isPlayer ? 'text-orange-400 font-semibold' : 'text-slate-300'}>
                      #{r.rank} {shortName}
                    </span>
                    <span className="text-slate-400">{r.meters}m</span>
                    {gapLabel && (
                      <span
                        className={
                          idx === 0
                            ? 'text-emerald-400 font-semibold'
                            : r.relativeGapMeters < 0
                            ? 'text-cyan-400'
                            : 'text-rose-400'
                        }
                      >
                        {gapLabel}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            {activeLanes.map((lane) => {
              const boostingLane = lane.isPlayer && isNitroActive;
              return (
                <div
                  key={lane.id}
                  className={`relative rounded-xl border px-4 py-3 overflow-hidden transition-all duration-200 ${
                    boostingLane
                      ? 'border-cyan-400/75 bg-slate-950/90 shadow-[0_0_26px_rgba(34,211,238,0.22)]'
                      : 'border-slate-800/90 bg-slate-950/75'
                  }`}
                >
                  {boostingLane && (
                    <div
                      className="absolute inset-0 pointer-events-none opacity-35"
                      style={{
                        backgroundImage:
                          'linear-gradient(90deg, transparent 0%, rgba(34,211,238,0.22) 50%, rgba(56,189,248,0.08) 100%)',
                      }}
                    />
                  )}
                  <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-px border-t border-dashed border-slate-700/80 pointer-events-none" />
                  <div
                    className="absolute right-6 top-0 bottom-0 w-2 opacity-60 pointer-events-none"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(0deg, #fff 0px, #fff 6px, #0f172a 6px, #0f172a 12px)',
                    }}
                  />

                  <div className="flex items-center justify-between text-xs mb-1 relative z-10">
                    <span className={lane.isPlayer ? 'font-semibold text-orange-400 flex items-center gap-2' : 'font-medium text-slate-300'}>
                      <span>{lane.label}</span>
                      {boostingLane && (
                        <span className="font-mono text-[10px] font-bold tracking-wider uppercase text-cyan-300">
                          NITRO ACTIVE
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {lane.wpm} WPM · {Math.round(lane.progress)}%
                    </span>
                  </div>

                  <div className="relative h-14 w-full">
                    <div
                      className="absolute top-0 bottom-0 flex items-center transition-transform duration-100 ease-out will-change-transform"
                      style={{
                        left: `calc(${Math.min(88, lane.progress * 0.88)}%)`,
                      }}
                    >
                      <VehicleArt
                        category={lane.category}
                        customization={
                          lane.isPlayer
                            ? playerCustomization
                            : { paint: lane.paint, decal: 'racing-stripe', wheels: 'carbon-aero', effect: 'amber-exhaust' }
                        }
                        isMoving={phase === 'racing' && lane.wpm > 0}
                        isBoosting={boostingLane}
                        speedRatio={Math.min(1, lane.wpm / 100)}
                        className="w-28 md:w-36 h-12 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Typing Passage Box (4th child inside main arena) */}
      <div
        onClick={() => inputRef.current?.focus()}
        className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1522] p-6 md:p-8 cursor-text select-none"
      >
        <input
          ref={inputRef}
          type="text"
          value=""
          onChange={handleMobileInput}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Typing input field"
          className="absolute opacity-0 w-1 h-1 pointer-events-none"
        />

        {/* Passage Progression Header (semantic <header> keeps passageContainerRef as div:nth-of-type(1)) */}
        <header className="mb-4 pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <span>
              {isFinishLineRace
                ? `Passage ${passageIndex + 1} of ${passageQueue.length}`
                : `Passage ${passageIndex + 1} of session`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{currentPassage.title}</span>
          </div>
          <div className="font-mono tabular-nums flex items-center gap-3">
            <span>Completed: {completedSegments.length}</span>
            <span aria-hidden="true">·</span>
            <span>Session Chars: {cumulativeTypedChars}</span>
          </div>
        </header>

        {!isFocused && phase === 'racing' && (
          <p className="mb-4 flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Typing input unfocused — click anywhere on the passage to continue racing.
            </span>
            <span className="text-xs font-semibold">Click to focus</span>
          </p>
        )}

        {/* div:nth-of-type(1) — Passage Text Viewport */}
        <div
          key={currentPassage.id}
          ref={passageContainerRef}
          className={`font-mono ${passageFontClass} min-h-[176px] max-h-[248px] overflow-y-auto pr-2 tracking-tight transition-opacity duration-150 ${
            passageTransitioning ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {targetText.split('').map((char, idx) => {
            const typed = typedChars[idx];
            const isCurrent = idx === typedChars.length;
            let charClass = 'text-slate-400 dark:text-slate-500';
            if (typed !== undefined) {
              charClass =
                typed === char
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-500 bg-red-500/15 rounded-xs underline decoration-red-500';
            }

            const cursorClass =
              isCurrent && phase === 'racing'
                ? settings.cursorStyle === 'block'
                  ? 'bg-orange-500 text-slate-950 rounded-xs'
                  : settings.cursorStyle === 'underline'
                  ? 'border-b-2 border-orange-400 text-slate-900 dark:text-white'
                  : 'border-l-2 border-orange-400 text-slate-900 dark:text-white -ml-[1px] pl-[1px]'
                : '';

            return (
              <span
                key={idx}
                ref={isCurrent ? activeCharRef : undefined}
                className={`${charClass} ${cursorClass}`}
              >
                {char}
              </span>
            );
          })}
        </div>

        <footer className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {isFinishLineRace
              ? 'Finish every passage in the sequence before your rival crosses the line.'
              : 'Finish this passage to load the next automatically until the timer hits zero.'}
          </span>
          <span className="font-mono tabular-nums">
            Passage: {typedChars.length} / {targetText.length} chars
          </span>
        </footer>
      </div>
    </div>
  );
};
