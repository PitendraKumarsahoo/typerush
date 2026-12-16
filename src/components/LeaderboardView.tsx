import React, { useMemo, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import { VEHICLE_CATALOG } from '../data/catalog';
import type { LeaderboardEntry } from '../types/game';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  currentUid?: string;
  onRefresh: () => void;
}

type Timeframe = 'global' | 'weekly' | 'monthly';
type Metric = 'bestWpm' | 'avgAccuracy' | 'wins';

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  entries,
  loading,
  currentUid,
  onRefresh,
}) => {
  const [timeframe, setTimeframe] = useState<Timeframe>('global');
  const [metric, setMetric] = useState<Metric>('bestWpm');

  const filtered = useMemo(() => {
    const now = Date.now();
    const cutoff =
      timeframe === 'weekly'
        ? now - 7 * 86400000
        : timeframe === 'monthly'
        ? now - 30 * 86400000
        : 0;

    return entries
      .filter((e) => e.totalRaces > 0 && (cutoff === 0 || (e.updatedAtMs || 0) >= cutoff))
      .sort((a, b) => {
        if (metric === 'avgAccuracy') return b.avgAccuracy - a.avgAccuracy || b.bestWpm - a.bestWpm;
        if (metric === 'wins') return b.wins - a.wins || b.bestWpm - a.bestWpm;
        return b.bestWpm - a.bestWpm;
      });
  }, [entries, timeframe, metric]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Driver Standings
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
            Verified competitive rankings sourced strictly from completed account sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Standings
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
          {[
            { id: 'global', label: 'Global' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTimeframe(t.id as Timeframe)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                timeframe === t.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
          {[
            { id: 'bestWpm', label: 'Highest WPM' },
            { id: 'avgAccuracy', label: 'Best Accuracy' },
            { id: 'wins', label: 'Most Wins' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMetric(m.id as Metric)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                metric === m.id
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table or Empty State */}
      <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <Trophy className="w-8 h-8 text-slate-500 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              No Qualifying Drivers Yet
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Sign in and finish a race to publish your verified speed and accuracy telemetry to the standings.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Rank</th>
                  <th className="py-3.5 px-4 font-medium">Driver</th>
                  <th className="py-3.5 px-4 font-medium">Vehicle</th>
                  <th className="py-3.5 px-4 font-medium text-right">Best WPM</th>
                  <th className="py-3.5 px-4 font-medium text-right">Accuracy</th>
                  <th className="py-3.5 px-4 font-medium text-right">Wins</th>
                  <th className="py-3.5 px-5 font-medium text-right">Races</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {filtered.map((entry, idx) => {
                  const vehicle = VEHICLE_CATALOG.find((v) => v.id === entry.selectedVehicleId);
                  const isSelf = currentUid && entry.uid === currentUid;
                  return (
                    <tr
                      key={entry.uid}
                      className={isSelf ? 'bg-orange-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'}
                    >
                      <td className="py-3.5 px-5 font-mono font-bold tabular-nums text-slate-700 dark:text-slate-300">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {entry.displayName} {isSelf ? '(You)' : ''}
                        <span className="ml-2 text-xs font-normal text-slate-500">Lv.{entry.level}</span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {vehicle?.name || entry.selectedVehicleId}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-orange-400 tabular-nums">
                        {entry.bestWpm}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-400">
                        {entry.avgAccuracy}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {entry.wins}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {entry.totalRaces}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
