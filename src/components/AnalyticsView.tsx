import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { VEHICLE_CATALOG } from '../data/catalog';
import type { RaceSessionRecord, UserProfile } from '../types/game';

interface AnalyticsViewProps {
  profile: UserProfile | null;
  races: RaceSessionRecord[];
  isGuest: boolean;
  onStartRace: () => void;
  onSignIn: () => void;
}

type RangeFilter = 'day' | 'week' | 'month';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  profile,
  races,
  isGuest,
  onStartRace,
  onSignIn,
}) => {
  const [range, setRange] = useState<RangeFilter>('week');

  const filteredRaces = useMemo(() => {
    const now = Date.now();
    const cutoff =
      range === 'day'
        ? now - 86400000
        : range === 'week'
        ? now - 7 * 86400000
        : now - 30 * 86400000;
    return [...races]
      .filter((r) => !r.createdAtMs || r.createdAtMs >= cutoff)
      .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  }, [races, range]);

  const vehicleUsage = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of filteredRaces) {
      counts[r.vehicleId] = (counts[r.vehicleId] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([id, count]) => ({
        id,
        name: VEHICLE_CATALOG.find((v) => v.id === id)?.name || id,
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [filteredRaces]);

  const weakChars = useMemo(() => {
    const counts = profile?.charMistakeCounts || {};
    return Object.entries(counts)
      .filter(([, c]) => c > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [profile?.charMistakeCounts]);

  const totalTimeFormatted = useMemo(() => {
    const sec = profile?.totalTimeSeconds || 0;
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}m ${rem}s`;
  }, [profile?.totalTimeSeconds]);

  const chartW = 540;
  const chartH = 160;

  const renderLineChart = (values: number[], color: string, maxCap?: number) => {
    if (values.length === 0) return null;
    const maxVal = maxCap || Math.max(40, ...values);
    const pts = values
      .map((val, idx) => {
        const x = values.length === 1 ? chartW / 2 : (idx / (values.length - 1)) * (chartW - 24) + 12;
        const y = chartH - 18 - (val / maxVal) * (chartH - 36);
        return `${x},${y}`;
      })
      .join(' ');
    return (
      <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-40">
        <line x1="12" y1={chartH - 18} x2={chartW - 12} y2={chartH - 18} stroke="#334155" strokeWidth="1" />
        <line x1="12" y1={chartH / 2} x2={chartW - 12} y2={chartH / 2} stroke="#1E293B" strokeDasharray="4 4" strokeWidth="1" />
        {values.length > 1 ? (
          <polyline fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={pts} />
        ) : (
          <circle cx={chartW / 2} cy={chartH / 2} r="5" fill={color} />
        )}
      </svg>
    );
  };

  if (isGuest || !profile || races.length === 0) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            My Progress Analytics
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
            Detailed speed progression, accuracy trends, and weak-key diagnostics from real completed runs.
          </p>
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <BarChart3 className="w-10 h-10 text-slate-500 mx-auto" />
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {isGuest ? 'Sign In to Track Long-Term Telemetry' : 'No Sessions Recorded Yet'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            {isGuest
              ? 'Analytics charts never fabricate placeholder data. Sign in with Google and finish races to track your WPM curve, accuracy, and weak letters.'
              : 'Complete at least one race or practice drill to populate your WPM trend, accuracy curve, vehicle usage, and mistake map.'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            {isGuest ? (
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm"
              >
                Sign In with Google
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartRace}
                className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm"
              >
                Start First Race
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const winsCount = filteredRaces.filter((r) => r.outcome === 'win').length;
  const lossesCount = filteredRaces.filter((r) => r.outcome === 'loss').length;
  const practiceCount = filteredRaces.filter((r) => r.mode === 'practice').length;

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            My Progress Analytics
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
            Every metric below is computed strictly from your verified saved sessions.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
          {[
            { id: 'day', label: '24 Hours' },
            { id: 'week', label: '7 Days' },
            { id: 'month', label: '30 Days' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRange(f.id as RangeFilter)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                range === f.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Career KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Personal Best', val: `${profile.bestWpm} WPM` },
          { label: 'Average Speed', val: `${profile.avgWpm} WPM` },
          { label: 'Average Accuracy', val: `${profile.avgAccuracy}%` },
          { label: 'Total Typing Time', val: totalTimeFormatted },
          { label: 'Characters Typed', val: profile.totalCharsTyped.toLocaleString() },
          { label: 'Total Sessions', val: `${profile.totalRaces}` },
          { label: 'Current Streak', val: `${profile.currentStreak} days` },
          { label: 'Longest Streak', val: `${profile.longestStreak} days` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {kpi.val}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              WPM Progression
            </h2>
            <span className="text-xs font-mono text-orange-400">{filteredRaces.length} runs</span>
          </div>
          {filteredRaces.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-sm text-slate-500">
              No sessions in this timeframe.
            </div>
          ) : (
            renderLineChart(filteredRaces.map((r) => r.netWpm), '#F97316')
          )}
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Accuracy Trend
            </h2>
            <span className="text-xs font-mono text-emerald-400">0–100%</span>
          </div>
          {filteredRaces.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-sm text-slate-500">
              No sessions in this timeframe.
            </div>
          ) : (
            renderLineChart(filteredRaces.map((r) => r.accuracy), '#10B981', 100)
          )}
        </div>
      </div>

      {/* Outcomes, Vehicle Usage, and Mistyped Chars */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Session Breakdown
          </h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Race Wins</span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">{winsCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Race Losses</span>
              <span className="font-mono font-bold text-amber-400 tabular-nums">{lossesCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Practice Drills</span>
              <span className="font-mono font-bold text-cyan-400 tabular-nums">{practiceCount}</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Vehicle Usage
          </h2>
          {vehicleUsage.length === 0 ? (
            <p className="text-sm text-slate-500">No vehicle runs in this timeframe.</p>
          ) : (
            <div className="space-y-2.5">
              {vehicleUsage.slice(0, 5).map((v) => (
                <div key={v.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{v.name}</span>
                    <span className="font-mono text-slate-400 tabular-nums">{v.count} runs</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-orange-500"
                      style={{ width: `${Math.round((v.count / Math.max(1, filteredRaces.length)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Frequently Mistyped Keys
          </h2>
          {weakChars.length === 0 ? (
            <p className="text-sm text-slate-500">No character errors logged yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {weakChars.map(([ch, count]) => (
                <div
                  key={ch}
                  className="px-3 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-center"
                >
                  <div className="font-mono text-base font-bold text-red-400">
                    {ch === ' ' ? 'SPACE' : ch}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">{count}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
