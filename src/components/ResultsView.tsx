import React from 'react';
import { Award, CheckCircle2, Flame, RotateCcw, TrendingUp } from 'lucide-react';
import { ACHIEVEMENTS, VEHICLE_CATALOG } from '../data/catalog';
import type { RaceSessionRecord } from '../types/game';

interface ResultsViewProps {
  session: RaceSessionRecord;
  previousBestWpm: number;
  newlyUnlockedAchievementIds: string[];
  isGuest: boolean;
  onRaceAgain: () => void;
  onPracticeMistakes: (words: string[]) => void;
  onHarderLevel: () => void;
  onBackHome: () => void;
  onSignIn: () => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  session,
  previousBestWpm,
  newlyUnlockedAchievementIds,
  isGuest,
  onRaceAgain,
  onPracticeMistakes,
  onHarderLevel,
  onBackHome,
  onSignIn,
}) => {
  const vehicle = VEHICLE_CATALOG.find((v) => v.id === session.vehicleId);
  const isNewPersonalBest = session.netWpm > 0 && session.netWpm >= previousBestWpm && previousBestWpm > 0;

  const timeline = session.wpmTimeline.length > 0 ? session.wpmTimeline : [session.netWpm];
  const maxWpm = Math.max(40, ...timeline);
  const chartW = 640;
  const chartH = 180;
  const points = timeline
    .map((val, idx) => {
      const x = timeline.length === 1 ? chartW / 2 : (idx / (timeline.length - 1)) * (chartW - 24) + 12;
      const y = chartH - 18 - (val / maxWpm) * (chartH - 36);
      return `${x},${y}`;
    })
    .join(' ');

  const areaPoints =
    timeline.length > 1
      ? `12,${chartH - 18} ${points} ${chartW - 12},${chartH - 18}`
      : '';

  const headline =
    session.outcome === 'win'
      ? 'VICTORY AT THE LINE'
      : session.outcome === 'loss'
      ? '2ND PLACE FINISH'
      : 'SESSION COMPLETE';

  const badgeTone =
    session.outcome === 'win'
      ? 'text-emerald-400'
      : session.outcome === 'loss'
      ? 'text-amber-400'
      : 'text-cyan-400';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Outcome Header */}
      <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className={`text-sm font-bold tracking-wider uppercase ${badgeTone}`}>
              {session.mode === 'race' ? `${vehicle?.name || 'Racer'} vs ${session.opponentName}` : `Practice · ${session.textCategory}`}
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
              {headline}
            </h1>
            {isNewPersonalBest && (
              <div className="inline-flex items-center gap-1.5 mt-2 text-sm font-semibold text-amber-400">
                <Flame className="w-4 h-4" />
                New Personal Best Speed ({session.netWpm} WPM)
              </div>
            )}
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">XP Earned</div>
              <div className="font-mono text-2xl font-bold text-cyan-400 tabular-nums">
                +{session.xpEarned}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">Coins Earned</div>
              <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                +{session.coinsEarned}
              </div>
            </div>
          </div>
        </div>

        {/* Guest Save Prompt */}
        {isGuest && (
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Sign in with Google to save your race history, XP, coins, garage unlocks, and leaderboard rank.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-xs whitespace-nowrap"
            >
              Sign In to Save Progress
            </button>
          </div>
        )}
      </div>

      {/* Core Typing Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Net Speed', val: `${session.netWpm} WPM`, highlight: 'text-orange-500' },
          { label: 'Gross Speed', val: `${session.grossWpm} WPM`, highlight: 'text-slate-900 dark:text-white' },
          { label: 'Accuracy', val: `${session.accuracy}%`, highlight: 'text-emerald-400' },
          { label: 'Finish Time', val: `${session.completionTimeSeconds}s`, highlight: 'text-slate-900 dark:text-white' },
          { label: 'Characters / Min', val: `${session.cpm} CPM`, highlight: 'text-cyan-400' },
          { label: 'Consistency', val: `${session.consistency}%`, highlight: 'text-slate-900 dark:text-white' },
          { label: 'Words (OK / Err)', val: `${session.correctWords} / ${session.incorrectWords}`, highlight: 'text-slate-900 dark:text-white' },
          { label: 'Char Errors', val: `${session.errorCount}`, highlight: 'text-red-400' },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className={`font-mono text-2xl font-bold tabular-nums mt-1 ${item.highlight}`}>
              {item.val}
            </div>
          </div>
        ))}
      </div>

      {/* Speed Over Time Graph & Difficult Words */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-orange-400" />
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Speed Over Time
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              Peak: {Math.max(...timeline)} WPM
            </span>
          </div>

          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-44">
            <defs>
              <linearGradient id="speedFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F97316" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <line x1="12" y1={chartH - 18} x2={chartW - 12} y2={chartH - 18} stroke="#334155" strokeWidth="1" />
            <line x1="12" y1={chartH / 2} x2={chartW - 12} y2={chartH / 2} stroke="#1E293B" strokeDasharray="4 4" strokeWidth="1" />
            {areaPoints && <polygon points={areaPoints} fill="url(#speedFill)" />}
            {timeline.length > 1 ? (
              <polyline
                fill="none"
                stroke="#F97316"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
            ) : (
              <circle cx={chartW / 2} cy={chartH / 2} r="5" fill="#F97316" />
            )}
          </svg>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-3">
              Mistyped Words
            </h2>
            {session.mistypedWords.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Zero word errors recorded.
              </div>
            ) : (
              <div className="flex flex-wrap gap-x-3 gap-y-2 text-sm font-mono text-red-400">
                {session.mistypedWords.map((w, i) => (
                  <span key={`${w}-${i}`}>{w}</span>
                ))}
              </div>
            )}
          </div>

          {newlyUnlockedAchievementIds.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                <Award className="w-4 h-4" />
                Unlocked Achievements
              </div>
              {newlyUnlockedAchievementIds.map((id) => {
                const def = ACHIEVEMENTS.find((a) => a.id === id);
                return (
                  <div key={id} className="text-sm font-medium text-slate-200">
                    {def?.title || id}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onRaceAgain}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4" />
          Race Again
        </button>
        <button
          type="button"
          onClick={() => onPracticeMistakes(session.mistypedWords)}
          className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition-colors whitespace-nowrap"
        >
          Practice My Mistakes
        </button>
        <button
          type="button"
          onClick={onHarderLevel}
          className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm transition-colors whitespace-nowrap"
        >
          Try a Harder Level
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm transition-colors whitespace-nowrap"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
};
