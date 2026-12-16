import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  ACHIEVEMENTS,
  computeLevelFromXp,
  computeRankFromLevel,
  DAILY_MISSIONS,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_SETTINGS,
  VEHICLE_CATALOG,
} from '../data/catalog';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  DailyChallengeProgress,
  LeaderboardEntry,
  RaceSessionRecord,
  UserProfile,
  UserSettings,
  VehicleCustomization,
} from '../types/game';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(): string {
  const d = new Date(Date.now() - 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'id';
}

export async function ensureUserAccount(user: User): Promise<{
  profile: UserProfile;
  settings: UserSettings;
}> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');

  let profile: UserProfile | null = null;
  let settings: UserSettings = { ...DEFAULT_SETTINGS };

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
    } else {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Racer').slice(0, 60);
      const initialProfile: UserProfile = {
        uid,
        displayName,
        photoURL: (user.photoURL || '').slice(0, 512),
        rankTitle: 'Paddock Rookie',
        level: 1,
        xp: 0,
        coins: 0,
        totalRaces: 0,
        wins: 0,
        losses: 0,
        bestWpm: 0,
        avgWpm: 0,
        avgAccuracy: 0,
        totalCharsTyped: 0,
        totalTimeSeconds: 0,
        currentStreak: 0,
        longestStreak: 0,
        selectedVehicleId: 'car-apex-gt',
        ownedVehicleIds: ['car-apex-gt', 'train-passenger', 'bike-strada', 'bus-city'],
        vehicleCustomizations: {
          'car-apex-gt': { ...DEFAULT_CUSTOMIZATION },
        },
        unlockedAchievementIds: [],
        charMistakeCounts: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, initialProfile);
      profile = initialProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  try {
    const privSnap = await getDoc(privateRef);
    if (privSnap.exists()) {
      const data = privSnap.data() as { settings?: Partial<UserSettings> };
      settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
    } else {
      await setDoc(privateRef, {
        uid,
        email: (user.email || '').slice(0, 160),
        settings: DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private/account`);
  }

  return { profile: profile!, settings };
}

export async function loadUserRaces(uid: string): Promise<RaceSessionRecord[]> {
  const path = `users/${uid}/races`;
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(150));
    const snap = await getDocs(q);
    const items: RaceSessionRecord[] = snap.docs.map((d) => {
      const data = d.data() as RaceSessionRecord & { createdAt?: Timestamp };
      const createdAtMs =
        data.createdAt && typeof (data.createdAt as Timestamp).toMillis === 'function'
          ? (data.createdAt as Timestamp).toMillis()
          : Date.now();
      return { ...data, createdAtMs };
    });
    return items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadDailyChallenge(uid: string, dateKey = getTodayDateKey()): Promise<DailyChallengeProgress> {
  const path = `users/${uid}/dailyChallenges/${dateKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'dailyChallenges', dateKey));
    if (snap.exists()) {
      return snap.data() as DailyChallengeProgress;
    }
    return {
      dateKey,
      userId: uid,
      racesCompleted: 0,
      bestWpmToday: 0,
      bestAccuracyToday: 0,
      practiceSecondsToday: 0,
      accuracyChallengesCompleted: 0,
      claimedMissionIds: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('bestWpm', '>=', 0),
      orderBy('bestWpm', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as LeaderboardEntry & { updatedAt?: Timestamp };
      const updatedAtMs =
        data.updatedAt && typeof (data.updatedAt as Timestamp).toMillis === 'function'
          ? (data.updatedAt as Timestamp).toMillis()
          : Date.now();
      return { ...data, updatedAtMs };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCompletedSession(params: {
  uid: string;
  profile: UserProfile;
  session: Omit<RaceSessionRecord, 'id' | 'userId' | 'createdAt' | 'createdAtMs'>;
  mistakeDeltas: Record<string, number>;
  isAccuracyChallenge?: boolean;
}): Promise<{
  savedRace: RaceSessionRecord;
  updatedProfile: UserProfile;
  newlyUnlockedAchievements: string[];
  dailyProgress: DailyChallengeProgress;
}> {
  const { uid, profile, session, mistakeDeltas, isAccuracyChallenge } = params;
  const raceId = sanitizeId(`race_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const racePath = `users/${uid}/races/${raceId}`;

  const clampedRace: RaceSessionRecord = {
    id: raceId,
    userId: uid,
    mode: session.mode,
    vehicleId: sanitizeId(session.vehicleId).slice(0, 64),
    vehicleCategory: session.vehicleCategory,
    opponentType: session.opponentType,
    opponentName: session.opponentName.slice(0, 60) || 'Solo',
    difficulty: session.difficulty.slice(0, 32),
    durationSeconds: Math.min(3600, Math.max(5, Math.round(session.durationSeconds))),
    textCategory: session.textCategory.slice(0, 48),
    outcome: session.outcome,
    netWpm: Math.min(320, Math.max(0, Number(session.netWpm.toFixed(1)))),
    grossWpm: Math.min(350, Math.max(0, Number(session.grossWpm.toFixed(1)))),
    accuracy: Math.min(100, Math.max(0, Number(session.accuracy.toFixed(1)))),
    cpm: Math.min(1750, Math.max(0, Math.round(session.cpm))),
    consistency: Math.min(100, Math.max(0, Math.round(session.consistency))),
    correctChars: Math.max(0, Math.round(session.correctChars)),
    incorrectChars: Math.max(0, Math.round(session.incorrectChars)),
    correctWords: Math.max(0, Math.round(session.correctWords)),
    incorrectWords: Math.max(0, Math.round(session.incorrectWords)),
    errorCount: Math.max(0, Math.round(session.errorCount)),
    completionTimeSeconds: Math.min(3600, Math.max(0.5, Number(session.completionTimeSeconds.toFixed(2)))),
    xpEarned: Math.min(5000, Math.max(0, Math.round(session.xpEarned))),
    coinsEarned: Math.min(2500, Math.max(0, Math.round(session.coinsEarned))),
    wpmTimeline: session.wpmTimeline.slice(0, 120).map((n) => Math.min(350, Math.max(0, Math.round(n)))),
    mistypedWords: session.mistypedWords.slice(0, 20).map((w) => w.slice(0, 40)),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'races', raceId), clampedRace);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, racePath);
  }

  // Update career totals & streaks
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  let nextStreak = profile.currentStreak || 0;
  if (profile.lastRaceDate !== today) {
    if (profile.lastRaceDate === yesterday) {
      nextStreak += 1;
    } else {
      nextStreak = 1;
    }
  }
  const nextLongestStreak = Math.max(profile.longestStreak || 0, nextStreak);

  const prevTotalRaces = profile.totalRaces || 0;
  const nextTotalRaces = prevTotalRaces + 1;
  const nextWins = (profile.wins || 0) + (clampedRace.outcome === 'win' ? 1 : 0);
  const nextLosses = (profile.losses || 0) + (clampedRace.outcome === 'loss' ? 1 : 0);
  const nextBestWpm = Math.max(profile.bestWpm || 0, clampedRace.netWpm);
  const nextAvgWpm = Number(
    (((profile.avgWpm || 0) * prevTotalRaces + clampedRace.netWpm) / nextTotalRaces).toFixed(1),
  );
  const nextAvgAccuracy = Number(
    (((profile.avgAccuracy || 0) * prevTotalRaces + clampedRace.accuracy) / nextTotalRaces).toFixed(1),
  );

  // Merge character mistake counts (keep bounded <= 80 keys)
  const mergedMistakes: Record<string, number> = { ...(profile.charMistakeCounts || {}) };
  for (const [ch, count] of Object.entries(mistakeDeltas)) {
    const safeKey = ch.slice(0, 1);
    if (safeKey && Object.keys(mergedMistakes).length < 80) {
      mergedMistakes[safeKey] = (mergedMistakes[safeKey] || 0) + count;
    } else if (safeKey && safeKey in mergedMistakes) {
      mergedMistakes[safeKey] += count;
    }
  }

  let nextXp = (profile.xp || 0) + clampedRace.xpEarned;
  let nextCoins = (profile.coins || 0) + clampedRace.coinsEarned;

  // Evaluate achievement unlocks (no duplicate rewards)
  const ownedSet = new Set(profile.ownedVehicleIds || ['car-apex-gt']);
  const unlockedSet = new Set(profile.unlockedAchievementIds || []);
  const newlyUnlocked: string[] = [];

  const checkAchievement = (id: string, condition: boolean) => {
    if (condition && !unlockedSet.has(id)) {
      unlockedSet.add(id);
      newlyUnlocked.push(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) {
        nextXp += def.xpReward;
        nextCoins += def.coinReward;
      }
    }
  };

  checkAchievement('first-race', nextTotalRaces >= 1);
  checkAchievement('speed-starter', clampedRace.netWpm >= 20);
  checkAchievement('club-30', nextBestWpm >= 30);
  checkAchievement('club-50', nextBestWpm >= 50);
  checkAchievement('club-80', nextBestWpm >= 80);
  checkAchievement('elite-100', nextBestWpm >= 100);
  checkAchievement('accuracy-master', clampedRace.accuracy >= 97);
  checkAchievement('perfect-accuracy', clampedRace.accuracy >= 100);
  checkAchievement('five-wins', nextWins >= 5);
  checkAchievement('seven-day-streak', nextLongestStreak >= 7);
  checkAchievement('typing-champion', nextWins >= 20 && nextBestWpm >= 70);
  checkAchievement('garage-collector', ownedSet.size >= 6);

  // Also check milestone vehicle unlocks!
  for (const v of VEHICLE_CATALOG) {
    if (ownedSet.has(v.id) || !v.unlockRequirement) continue;
    const req = v.unlockRequirement;
    let met = false;
    if (req.type === 'races' && nextTotalRaces >= req.value) met = true;
    if (req.type === 'wins' && nextWins >= req.value) met = true;
    if (req.type === 'wpm' && nextBestWpm >= req.value) met = true;
    if (req.type === 'accuracy' && clampedRace.accuracy >= req.value) met = true;
    if (met && ownedSet.size < 24) {
      ownedSet.add(v.id);
    }
  }

  const nextLevel = computeLevelFromXp(nextXp);
  const nextRankTitle = computeRankFromLevel(nextLevel);

  const profilePatch = {
    rankTitle: nextRankTitle,
    level: nextLevel,
    xp: nextXp,
    coins: nextCoins,
    totalRaces: nextTotalRaces,
    wins: nextWins,
    losses: nextLosses,
    bestWpm: nextBestWpm,
    avgWpm: nextAvgWpm,
    avgAccuracy: nextAvgAccuracy,
    totalCharsTyped: (profile.totalCharsTyped || 0) + clampedRace.correctChars,
    totalTimeSeconds: (profile.totalTimeSeconds || 0) + Math.round(clampedRace.completionTimeSeconds),
    currentStreak: nextStreak,
    longestStreak: nextLongestStreak,
    lastRaceDate: today,
    ownedVehicleIds: Array.from(ownedSet).slice(0, 24),
    unlockedAchievementIds: Array.from(unlockedSet).slice(0, 40),
    charMistakeCounts: mergedMistakes,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', uid), profilePatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  // Update Daily Challenge progress
  const existingDaily = await loadDailyChallenge(uid, today);
  const updatedDaily: DailyChallengeProgress = {
    dateKey: today,
    userId: uid,
    racesCompleted: existingDaily.racesCompleted + (clampedRace.mode === 'race' ? 1 : 0),
    bestWpmToday: Math.max(existingDaily.bestWpmToday, clampedRace.netWpm),
    bestAccuracyToday: Math.max(existingDaily.bestAccuracyToday, clampedRace.accuracy),
    practiceSecondsToday:
      existingDaily.practiceSecondsToday +
      (clampedRace.mode === 'practice' ? Math.round(clampedRace.completionTimeSeconds) : 0),
    accuracyChallengesCompleted:
      existingDaily.accuracyChallengesCompleted + (isAccuracyChallenge ? 1 : 0),
    claimedMissionIds: existingDaily.claimedMissionIds || [],
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'dailyChallenges', today), updatedDaily);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/dailyChallenges/${today}`);
  }

  // Sync public leaderboard
  const leaderboardEntry: Record<string, unknown> = {
    uid,
    displayName: profile.displayName.slice(0, 60),
    photoURL: (profile.photoURL || '').slice(0, 512),
    bestWpm: nextBestWpm,
    avgAccuracy: nextAvgAccuracy,
    wins: nextWins,
    totalRaces: nextTotalRaces,
    level: nextLevel,
    selectedVehicleId: profile.selectedVehicleId,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leaderboard', uid), leaderboardEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${uid}`);
  }

  const updatedProfile: UserProfile = {
    ...profile,
    ...profilePatch,
  };

  return {
    savedRace: { ...clampedRace, createdAtMs: Date.now() },
    updatedProfile,
    newlyUnlockedAchievements: newlyUnlocked,
    dailyProgress: updatedDaily,
  };
}

export async function claimDailyMission(params: {
  uid: string;
  profile: UserProfile;
  dailyProgress: DailyChallengeProgress;
  missionId: string;
}): Promise<{ updatedProfile: UserProfile; updatedDaily: DailyChallengeProgress }> {
  const { uid, profile, dailyProgress, missionId } = params;
  const mission = DAILY_MISSIONS.find((m) => m.id === missionId);
  if (!mission) throw new Error('Unknown mission.');
  if (dailyProgress.claimedMissionIds.includes(missionId)) {
    return { updatedProfile: profile, updatedDaily: dailyProgress };
  }

  const currentVal = dailyProgress[mission.metric] || 0;
  if (currentVal < mission.target) {
    throw new Error('Mission target not reached yet.');
  }

  const nextClaimed = [...dailyProgress.claimedMissionIds, missionId].slice(0, 10);
  const nextXp = profile.xp + mission.xpReward;
  const nextCoins = profile.coins + mission.coinReward;
  const nextLevel = computeLevelFromXp(nextXp);
  const nextRankTitle = computeRankFromLevel(nextLevel);

  try {
    await updateDoc(doc(db, 'users', uid, 'dailyChallenges', dailyProgress.dateKey), {
      claimedMissionIds: nextClaimed,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', uid), {
      xp: nextXp,
      coins: nextCoins,
      level: nextLevel,
      rankTitle: nextRankTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return {
    updatedProfile: {
      ...profile,
      xp: nextXp,
      coins: nextCoins,
      level: nextLevel,
      rankTitle: nextRankTitle,
    },
    updatedDaily: {
      ...dailyProgress,
      claimedMissionIds: nextClaimed,
    },
  };
}

export async function purchaseOrSelectVehicle(params: {
  uid: string;
  profile: UserProfile;
  vehicleId: string;
  action: 'buy' | 'select';
}): Promise<UserProfile> {
  const { uid, profile, vehicleId, action } = params;
  const spec = VEHICLE_CATALOG.find((v) => v.id === vehicleId);
  if (!spec) throw new Error('Vehicle not found.');

  const owned = new Set(profile.ownedVehicleIds || []);
  let nextCoins = profile.coins;
  const nextCustomizations = { ...(profile.vehicleCustomizations || {}) };

  if (action === 'buy') {
    if (!owned.has(vehicleId)) {
      if (profile.coins < spec.priceCoins) {
        throw new Error(`Need ${spec.priceCoins} coins to purchase ${spec.name}.`);
      }
      nextCoins -= spec.priceCoins;
      owned.add(vehicleId);
      if (!nextCustomizations[vehicleId]) {
        nextCustomizations[vehicleId] = {
          ...DEFAULT_CUSTOMIZATION,
          paint: spec.defaultPaint,
        };
      }
    }
  } else if (!owned.has(vehicleId)) {
    throw new Error('Unlock or purchase this vehicle first.');
  }

  const nextOwned = Array.from(owned).slice(0, 24);
  const patch = {
    coins: nextCoins,
    selectedVehicleId: vehicleId,
    ownedVehicleIds: nextOwned,
    vehicleCustomizations: nextCustomizations,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', uid), patch);
    if (profile.totalRaces > 0) {
      await updateDoc(doc(db, 'leaderboard', uid), {
        selectedVehicleId: vehicleId,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return {
    ...profile,
    coins: nextCoins,
    selectedVehicleId: vehicleId,
    ownedVehicleIds: nextOwned,
    vehicleCustomizations: nextCustomizations,
  };
}

export async function saveVehicleCustomization(params: {
  uid: string;
  profile: UserProfile;
  vehicleId: string;
  customization: VehicleCustomization;
}): Promise<UserProfile> {
  const { uid, profile, vehicleId, customization } = params;
  const nextCustomizations = {
    ...(profile.vehicleCustomizations || {}),
    [vehicleId]: customization,
  };

  try {
    await updateDoc(doc(db, 'users', uid), {
      vehicleCustomizations: nextCustomizations,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return {
    ...profile,
    vehicleCustomizations: nextCustomizations,
  };
}

export async function saveUserSettings(uid: string, settings: UserSettings): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'account'), {
      settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/account`);
  }
}

export async function updateDisplayName(uid: string, profile: UserProfile, displayName: string): Promise<UserProfile> {
  const trimmed = displayName.trim().slice(0, 60);
  if (!trimmed) throw new Error('Display name cannot be empty.');
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: trimmed,
      updatedAt: serverTimestamp(),
    });
    if (profile.totalRaces > 0) {
      await updateDoc(doc(db, 'leaderboard', uid), {
        displayName: trimmed,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
  return { ...profile, displayName: trimmed };
}
