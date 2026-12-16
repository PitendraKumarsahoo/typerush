import React, { useState } from 'react';
import { Award, CheckCircle2, Lock, Target } from 'lucide-react';
import { ACHIEVEMENTS, DAILY_MISSIONS } from '../data/catalog';
import type { DailyChallengeProgress, UserProfile } from '../types/game';

interface ChallengesViewProps {
  profile: UserProfile | null;
  dailyProgress: DailyChallengeProgress | null;
  isGuest: boolean;
  onClaimMission: (missionId: string) => Promise<void>;
  onSignIn: () => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  profile,
  dailyProgress,
  isGuest,
  onClaimMission,
  onSignIn,
}) => {
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unlockedSet = new Set(profile?.unlockedAchievementIds || []);

  const handleClaim = async (missionId: string) => {
    if (isGuest) {
      onSignIn();
      return;
    }
    setClaimingId(missionId);
    setErrorMsg(null);
    try {
      await onClaimMission(missionId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to claim reward.');
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Daily Missions & Achievements
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
          Every reward unlocks only after genuine completed races or drills satisfy its exact requirement.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Daily Missions */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-orange-400" />
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Today's Missions
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DAILY_MISSIONS.map((m) => {
            const currentVal = dailyProgress ? dailyProgress[m.metric] || 0 : 0;
            const pct = Math.min(100, Math.round((currentVal / m.target) * 100));
            const completed = currentVal >= m.target;
            const claimed = dailyProgress?.claimedMissionIds?.includes(m.id) || false;

            return (
              <div
                key={m.id}
                className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>+{m.xpReward} XP · +{m.coinReward} Coins</span>
                    <span className="font-mono tabular-nums">
                      {Math.min(Math.round(currentVal), m.target)} / {m.target}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {m.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{m.description}</p>
                </div>

                <div className="space-y-3">
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${completed ? 'bg-emerald-500' : 'bg-orange-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {claimed ? (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Reward Claimed
                    </div>
                  ) : completed ? (
                    <button
                      type="button"
                      disabled={claimingId === m.id}
                      onClick={() => handleClaim(m.id)}
                      className="w-full py-2 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
                    >
                      {claimingId === m.id ? 'Claiming...' : 'Claim Reward'}
                    </button>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400">In Progress</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Career Achievements */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Career Achievements ({unlockedSet.size} / {ACHIEVEMENTS.length})
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-2xl border p-5 space-y-3 ${
                  unlocked
                    ? 'bg-white dark:bg-[#0F1522] border-amber-500/40'
                    : 'bg-white/60 dark:bg-[#0F1522]/60 border-slate-200 dark:border-slate-800 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                    {ach.category} · {ach.requirementLabel}
                  </span>
                  {unlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-500" />
                  )}
                </div>

                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {ach.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{ach.description}</p>
                </div>

                <div className="text-xs font-mono text-amber-400">
                  Reward: +{ach.xpReward} XP · +{ach.coinReward} Coins
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
