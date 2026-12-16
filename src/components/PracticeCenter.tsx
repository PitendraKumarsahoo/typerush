import React, { useMemo, useState } from 'react';
import { Brain, Play } from 'lucide-react';
import { VEHICLE_CATALOG } from '../data/catalog';
import type {
  PracticeCategory,
  PracticeMode,
  RaceConfig,
  UserProfile,
} from '../types/game';

interface PracticeCenterProps {
  profile: UserProfile | null;
  onStartPractice: (config: RaceConfig) => void;
}

const PRACTICE_CATEGORIES: { id: PracticeCategory; label: string; desc: string }[] = [
  { id: 'adaptive', label: 'Adaptive Weak Keys', desc: 'Targets your slowest & mistyped letters' },
  { id: 'beginner', label: 'Beginner Typing', desc: 'Lowercase flow with zero symbols' },
  { id: 'home-row', label: 'Home Row Practice', desc: 'Anchor ASDF JKL; muscle memory' },
  { id: 'letters', label: 'Individual Letters', desc: 'Full alphabet reach & rare keys' },
  { id: 'common-words', label: 'Common English Words', desc: 'High-frequency vocabulary sprints' },
  { id: 'difficult-words', label: 'Difficult Words', desc: 'Awkward bigrams & complex spelling' },
  { id: 'sentences', label: 'Sentences', desc: 'Natural punctuation & cadence' },
  { id: 'paragraphs', label: 'Paragraphs', desc: 'Sustained multi-sentence flow' },
  { id: 'numbers', label: 'Numbers & Splits', desc: 'Top-row digits and telemetry units' },
  { id: 'punctuation', label: 'Punctuation Drills', desc: 'Quotes, brackets, dashes & symbols' },
  { id: 'coding', label: 'Coding Practice', desc: 'TypeScript syntax & camelCase flow' },
  { id: 'custom', label: 'Custom Text', desc: 'Paste any passage you want to drill' },
];

const PRACTICE_MODES: { id: PracticeMode; label: string; desc: string }[] = [
  { id: 'free', label: 'Free Typing', desc: 'Untimed steady rhythm' },
  { id: 'timed', label: 'Timed Drill', desc: '30s / 60s / 120s sprint' },
  { id: 'word-count', label: 'Word Count', desc: 'Fixed 25 or 50 words' },
  { id: 'accuracy', label: 'Accuracy Challenge', desc: 'Aim for 95%+ precision' },
  { id: 'speed', label: 'Speed Challenge', desc: 'Short burst velocity' },
  { id: 'endurance', label: 'Endurance Run', desc: 'Extended 120s stamina test' },
];

export const PracticeCenter: React.FC<PracticeCenterProps> = ({ profile, onStartPractice }) => {
  const [category, setCategory] = useState<PracticeCategory>('adaptive');
  const [mode, setMode] = useState<PracticeMode>('timed');
  const [durationSeconds, setDurationSeconds] = useState<number>(60);
  const [wordCount, setWordCount] = useState<number>(25);
  const [customText, setCustomText] = useState<string>('');

  const weakLetters = useMemo(() => {
    const counts = profile?.charMistakeCounts || {};
    return Object.entries(counts)
      .filter(([ch, n]) => /^[a-zA-Z]$/.test(ch) && n > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [profile?.charMistakeCounts]);

  const activeVehicle =
    VEHICLE_CATALOG.find((v) => v.id === profile?.selectedVehicleId) || VEHICLE_CATALOG[0];

  const handleLaunch = () => {
    const effectiveDuration =
      mode === 'endurance' ? 120 : mode === 'free' ? 300 : durationSeconds;
    onStartPractice({
      mode: 'practice',
      vehicleCategory: activeVehicle.category,
      vehicleId: activeVehicle.id,
      difficulty: category === 'beginner' || category === 'home-row' ? 'beginner' : 'medium',
      customCpuWpm: 0,
      opponentType: 'solo',
      durationSeconds: effectiveDuration,
      textCategory: category,
      practiceMode: mode,
      customText: category === 'custom' ? customText : undefined,
      wordCountTarget: mode === 'word-count' ? wordCount : undefined,
      accuracyMin: mode === 'accuracy' ? 95 : undefined,
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Practice Center
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
          Structured touch-typing training, adaptive weak-key drills, and targeted speed or accuracy runs.
        </p>
      </div>

      {/* Adaptive Telemetry Insight */}
      <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-400">
            <Brain className="w-4 h-4" />
            Adaptive Weakness Engine
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {weakLetters.length > 0
              ? 'Your Recorded Mistake Hotspots'
              : 'Calibration Ready'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {weakLetters.length > 0
              ? 'Select Adaptive Weak Keys below to practice words weighted heavily toward the characters you miss most.'
              : 'Complete a few races or practice runs so the adaptive engine can identify your exact weak characters.'}
          </p>
        </div>

        {weakLetters.length > 0 && (
          <div className="flex items-center gap-2.5">
            {weakLetters.map(([ch, count]) => (
              <div
                key={ch}
                className="w-12 h-14 rounded-xl border border-red-500/30 bg-red-500/10 flex flex-col items-center justify-center"
              >
                <span className="font-mono text-lg font-bold text-red-400 uppercase">{ch}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">{count}x</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Practice Categories */}
        <div className="lg:col-span-8 bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            1. Choose Training Dataset
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {PRACTICE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  category === cat.id
                    ? 'border-orange-500 bg-orange-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold text-sm text-slate-900 dark:text-white">{cat.label}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{cat.desc}</div>
              </button>
            ))}
          </div>

          {category === 'custom' && (
            <textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              rows={4}
              placeholder="Paste custom text, technical documentation, or prose to practice..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm font-mono focus:outline-none focus:border-orange-500"
            />
          )}
        </div>

        {/* Practice Mode & Start */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            2. Training Mode
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {PRACTICE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  mode === m.id
                    ? 'border-orange-500 bg-orange-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold text-xs text-slate-900 dark:text-white">{m.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{m.desc}</div>
              </button>
            ))}
          </div>

          {(mode === 'timed' || mode === 'speed') && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Duration
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[30, 60, 120].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setDurationSeconds(s)}
                    className={`py-2 text-xs font-mono font-semibold rounded-lg border ${
                      durationSeconds === s
                        ? 'border-orange-500 bg-orange-500 text-slate-950'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    {s}s
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'word-count' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Target Words
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[15, 25, 50].map((wc) => (
                  <button
                    key={wc}
                    type="button"
                    onClick={() => setWordCount(wc)}
                    className={`py-2 text-xs font-mono font-semibold rounded-lg border ${
                      wordCount === wc
                        ? 'border-orange-500 bg-orange-500 text-slate-950'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    {wc} words
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={category === 'custom' && customText.trim().length < 10}
            onClick={handleLaunch}
            className="w-full py-3.5 px-5 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-display text-xl font-extrabold tracking-wide inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-5 h-5 fill-current" />
            START PRACTICE
          </button>
        </div>
      </div>
    </div>
  );
};
