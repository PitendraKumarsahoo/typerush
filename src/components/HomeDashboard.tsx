import React, { useMemo } from 'react';
import { ArrowRight, Flame, Play, Target, Trophy, Zap } from 'lucide-react';
import {
  ASSETS,
  DAILY_MISSIONS,
  DEFAULT_CUSTOMIZATION,
  VEHICLE_CATALOG,
  xpForNextLevel,
} from '../data/catalog';
import type {
  DailyChallengeProgress,
  NavTab,
  RaceSessionRecord,
  UserProfile,
} from '../types/game';
import { VehicleArt } from './VehicleArt';

interface HomeDashboardProps {
  profile: UserProfile | null;
  races: RaceSessionRecord[];
  dailyProgress: DailyChallengeProgress | null;
  isGuest: boolean;
  onStartRace: () => void;
  onImproveSpeed: () => void;
  onNavigate: (tab: NavTab) => void;
  onSignIn: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  profile,
  races,
  dailyProgress,
  isGuest,
  onStartRace,
  onImproveSpeed,
  onNavigate,
  onSignIn,
}) => {
  const activeVehicle = useMemo(() => {
    const id = profile?.selectedVehicleId || 'car-apex-gt';
    return VEHICLE_CATALOG.find((v) => v.id === id) || VEHICLE_CATALOG[0];
  }, [profile?.selectedVehicleId]);

  const activeCustomization =
    profile?.vehicleCustomizations?.[activeVehicle.id] || {
      ...DEFAULT_CUSTOMIZATION,
      paint: activeVehicle.defaultPaint,
    };

  const weeklyBars = useMemo(() => {
    const days: { label: string; dateKey: string; avgWpm: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayRaces = races.filter((r) => {
        if (!r.createdAtMs) return false;
        const rd = new Date(r.createdAtMs);
        const rKey = `${rd.getFullYear()}-${String(rd.getMonth() + 1).padStart(2, '0')}-${String(rd.getDate()).padStart(2, '0')}`;
        return rKey === key;
      });
      const avg =
        dayRaces.length > 0
          ? Math.round(dayRaces.reduce((s, r) => s + r.netWpm, 0) / dayRaces.length)
          : 0;
      days.push({ label, dateKey: key, avgWpm: avg, count: dayRaces.length });
    }
    return days;
  }, [races]);

  const maxWeekWpm = Math.max(40, ...weeklyBars.map((b) => b.avgWpm));
  const recentRaces = races.slice(0, 5);
  const firstMission = DAILY_MISSIONS[0];
  const missionCurrent = dailyProgress ? dailyProgress[firstMission.metric] || 0 : 0;

  const recommendedNext = useMemo(() => {
    if (!profile || profile.totalRaces === 0) {
      return {
        title: 'Complete Your First Qualifier Race',
        desc: 'Take the Apex GT-S onto the track against a Beginner or Easy CPU rival to establish your baseline WPM.',
        actionLabel: 'Enter First Race',
        onClick: onStartRace,
      };
    }
    if (profile.avgAccuracy < 94) {
      return {
        title: 'Precision & Mistake Drill',
        desc: `Your average accuracy is ${profile.avgAccuracy}%. Sharpening accuracy above 95% will unlock higher sustained race speed.`,
        actionLabel: 'Open Adaptive Practice',
        onClick: onImproveSpeed,
      };
    }
    return {
      title: 'Push Your Personal Best',
      desc: `Your current best is ${profile.bestWpm} WPM. Challenge a tougher CPU bracket or Practice Ghost to break your record.`,
      actionLabel: 'Set Up Race',
      onClick: onStartRace,
    };
  }, [profile, onStartRace, onImproveSpeed]);

  const level = profile?.level || 1;
  const xp = profile?.xp || 0;
  const prevThreshold = (level - 1) * (level - 1) * 100;
  const nextThreshold = xpForNextLevel(level);
  const levelProgressPct = Math.min(
    100,
    Math.max(0, Math.round(((xp - prevThreshold) / Math.max(1, nextThreshold - prevThreshold)) * 100)),
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Main Hero Showdown */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0B101B]">
        <img
          src={ASSETS.heroShowdown}
          alt="Two racing cars lined up at a floodlit night starting grid"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080B12] via-[#080B12]/85 to-[#080B12]/35" />

        <div className="relative z-10 p-7 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="text-sm font-semibold text-orange-400 tracking-wide">
              {isGuest
                ? 'Welcome to TYPE RUSH · Race Your Fingers. Rule The Road.'
                : `Welcome back, ${profile?.displayName} · ${profile?.rankTitle} (Level ${level})`}
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.05]">
              Your Keyboard. Your Engine. Your Victory.
            </h1>

            <p className="text-base md:text-lg text-slate-300 max-w-xl leading-relaxed">
              Turn every keystroke into speed. Train smarter. Race faster. Real typing velocity and precision drive your vehicle straight to the checkered flag.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStartRace}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display text-xl font-extrabold tracking-wide transition-colors whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                START RACING
              </button>

              <button
                type="button"
                onClick={onImproveSpeed}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-slate-600 bg-slate-950/60 hover:bg-slate-900 text-white font-semibold text-sm transition-colors whitespace-nowrap"
              >
                IMPROVE MY SPEED
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Garage Rig Preview */}
          <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active Vehicle</span>
              <button
                type="button"
                onClick={() => onNavigate('garage')}
                className="text-orange-400 hover:text-orange-300 font-semibold"
              >
                Open Garage
              </button>
            </div>

            <div className="flex justify-center py-2">
              <VehicleArt
                category={activeVehicle.category}
                customization={activeCustomization}
                isMoving
                speedRatio={0.65}
                className="w-56 h-24"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-display text-2xl font-bold text-white">{activeVehicle.name}</div>
                <div className="text-xs text-slate-400">
                  {activeVehicle.tier} · {activeVehicle.topSpeedLabel}
                </div>
              </div>
              {!isGuest && (
                <div className="text-right">
                  <div className="text-xs text-slate-400">XP Level {level}</div>
                  <div className="font-mono text-sm font-bold text-cyan-400 tabular-nums">
                    {xp.toLocaleString()} XP
                  </div>
                </div>
              )}
            </div>

            {!isGuest && (
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-orange-500 transition-all"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            )}

            {isGuest && (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors"
              >
                Sign In with Google to Save Career & Ranks
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Driver Career Telemetry Strip (Real Account Values Only) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Average Speed', value: profile ? `${profile.avgWpm} WPM` : '0 WPM', color: 'text-orange-400' },
          { label: 'Personal Best', value: profile ? `${profile.bestWpm} WPM` : '0 WPM', color: 'text-amber-400' },
          { label: 'Accuracy', value: profile ? `${profile.avgAccuracy}%` : '0%', color: 'text-emerald-400' },
          { label: 'Total Races', value: profile ? `${profile.totalRaces}` : '0', color: 'text-slate-900 dark:text-white' },
          { label: 'Wins / Losses', value: profile ? `${profile.wins}W - ${profile.losses}L` : '0W - 0L', color: 'text-cyan-400' },
          { label: 'Daily Streak', value: profile ? `${profile.currentStreak} days` : '0 days', color: 'text-slate-900 dark:text-white' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
            <div className={`font-mono text-2xl font-bold tabular-nums mt-1 ${stat.color}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </section>

      {/* Action Grid: Daily Challenge + Weekly Graph + Recommended */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Performance Graph */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Weekly Speed Telemetry
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Average net WPM recorded across the last 7 days
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-semibold text-orange-400 hover:text-orange-300"
            >
              Full Analytics
            </button>
          </div>

          {races.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-center border border-dashed border-slate-300 dark:border-slate-800 rounded-xl p-6">
              <Zap className="w-6 h-6 text-slate-500 mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No verified races recorded yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Complete your first race or practice drill to plot real daily WPM bars here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
              {weeklyBars.map((bar) => {
                const heightPct = bar.avgWpm > 0 ? Math.max(12, Math.round((bar.avgWpm / maxWeekWpm) * 100)) : 4;
                return (
                  <div key={bar.dateKey} className="flex flex-col items-center h-full justify-end gap-2">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {bar.avgWpm > 0 ? bar.avgWpm : '-'}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          bar.avgWpm > 0 ? 'bg-orange-500' : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{bar.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Daily Challenge & Recommended Next */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Daily Typing Challenge
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('challenges')}
                className="text-xs font-semibold text-orange-400 hover:text-orange-300"
              >
                View All
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-white">
                <span>{firstMission.title}</span>
                <span className="font-mono text-xs text-amber-400 tabular-nums">
                  {Math.min(missionCurrent, firstMission.target)} / {firstMission.target}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {firstMission.description} (+{firstMission.xpReward} XP, +{firstMission.coinReward} coins)
              </p>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 mt-3 overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.min(100, (missionCurrent / firstMission.target) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
              <Target className="w-4 h-4" />
              Recommended Next Step
            </div>
            <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {recommendedNext.title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {recommendedNext.desc}
            </p>
            <button
              type="button"
              onClick={recommendedNext.onClick}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors"
            >
              {recommendedNext.actionLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Race History */}
      <section className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Recent Race History
          </h2>
          {races.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-semibold text-orange-400 hover:text-orange-300"
            >
              View All Sessions
            </button>
          )}
        </div>

        {recentRaces.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No completed sessions yet. Launch a race or practice drill to start building your verified telemetry log.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Mode / Matchup</th>
                  <th className="py-2.5 px-4 font-medium">Outcome</th>
                  <th className="py-2.5 px-4 font-medium text-right">Net WPM</th>
                  <th className="py-2.5 px-4 font-medium text-right">Accuracy</th>
                  <th className="py-2.5 pl-4 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {recentRaces.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-200">
                      {r.opponentName}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold uppercase ${
                          r.outcome === 'win'
                            ? 'text-emerald-400'
                            : r.outcome === 'loss'
                            ? 'text-amber-400'
                            : 'text-cyan-400'
                        }`}
                      >
                        {r.outcome}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-orange-400 tabular-nums">
                      {r.netWpm}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {r.accuracy}%
                    </td>
                    <td className="py-3 pl-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {r.completionTimeSeconds}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
