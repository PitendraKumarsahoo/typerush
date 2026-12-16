export type VehicleCategory = 'car' | 'train' | 'bike' | 'bus';

export type DifficultyLevel = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert' | 'custom';

export type OpponentType = 'cpu' | 'ghost' | 'multiplayer' | 'solo';

export type NavTab =
  | 'home'
  | 'race'
  | 'practice'
  | 'challenges'
  | 'garage'
  | 'leaderboard'
  | 'progress'
  | 'profile'
  | 'settings';

export type PracticeCategory =
  | 'beginner'
  | 'home-row'
  | 'letters'
  | 'difficult-words'
  | 'common-words'
  | 'sentences'
  | 'paragraphs'
  | 'numbers'
  | 'punctuation'
  | 'coding'
  | 'adaptive'
  | 'custom';

export type PracticeMode =
  | 'free'
  | 'timed'
  | 'word-count'
  | 'accuracy'
  | 'speed'
  | 'endurance';

export interface VehicleCustomization {
  paint: string;
  decal: 'none' | 'racing-stripe' | 'apex-chevrons' | 'checkered-tail' | 'number-88';
  wheels: 'alloy-5' | 'carbon-aero' | 'gold-forged' | 'turbine';
  effect: 'none' | 'amber-exhaust' | 'cyan-nitro' | 'heat-shimmer';
}

export interface VehicleSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  tier: string;
  description: string;
  topSpeedLabel: string;
  handlingLabel: string;
  priceCoins: number;
  unlockRequirement?: {
    type: 'starter' | 'races' | 'wins' | 'wpm' | 'accuracy';
    value: number;
    label: string;
  };
  defaultPaint: string;
  studioImage?: string;
}

export interface TypingPassage {
  id: string;
  title: string;
  category: PracticeCategory | 'race';
  difficulty: DifficultyLevel;
  text: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  coinReward: number;
  category: 'speed' | 'accuracy' | 'milestone' | 'streak';
  requirementLabel: string;
}

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  target: number;
  xpReward: number;
  coinReward: number;
  metric: 'racesCompleted' | 'bestWpmToday' | 'bestAccuracyToday' | 'practiceSecondsToday' | 'accuracyChallengesCompleted';
}

export interface UserSettings {
  theme: 'dark' | 'light';
  soundEnabled: boolean;
  animationsEnabled: boolean;
  typingFontSize: 'md' | 'lg' | 'xl';
  cursorStyle: 'block' | 'underline' | 'bar';
  language: 'en-US' | 'en-GB' | 'code';
  showKeyboardHints: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  rankTitle: string;
  level: number;
  xp: number;
  coins: number;
  totalRaces: number;
  wins: number;
  losses: number;
  bestWpm: number;
  avgWpm: number;
  avgAccuracy: number;
  totalCharsTyped: number;
  totalTimeSeconds: number;
  currentStreak: number;
  longestStreak: number;
  lastRaceDate?: string;
  selectedVehicleId: string;
  ownedVehicleIds: string[];
  vehicleCustomizations: Record<string, VehicleCustomization>;
  unlockedAchievementIds: string[];
  charMistakeCounts?: Record<string, number>;
  charSpeedStats?: Record<string, number>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RaceSessionRecord {
  id: string;
  userId: string;
  mode: 'race' | 'practice';
  vehicleId: string;
  vehicleCategory: VehicleCategory;
  opponentType: OpponentType;
  opponentName: string;
  difficulty: string;
  durationSeconds: number;
  textCategory: string;
  outcome: 'win' | 'loss' | 'completed';
  netWpm: number;
  grossWpm: number;
  accuracy: number;
  cpm: number;
  consistency: number;
  correctChars: number;
  incorrectChars: number;
  correctWords: number;
  incorrectWords: number;
  errorCount: number;
  completionTimeSeconds: number;
  xpEarned: number;
  coinsEarned: number;
  wpmTimeline: number[];
  mistypedWords: string[];
  createdAtMs?: number;
  createdAt?: unknown;
}

export interface DailyChallengeProgress {
  dateKey: string;
  userId: string;
  racesCompleted: number;
  bestWpmToday: number;
  bestAccuracyToday: number;
  practiceSecondsToday: number;
  accuracyChallengesCompleted: number;
  claimedMissionIds: string[];
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL?: string;
  bestWpm: number;
  avgAccuracy: number;
  wins: number;
  totalRaces: number;
  level: number;
  selectedVehicleId: string;
  isPublic: boolean;
  updatedAtMs?: number;
}

export interface RaceConfig {
  mode: 'race' | 'practice';
  raceFormat?: 'timed' | 'finish-line';
  vehicleCategory: VehicleCategory;
  vehicleId: string;
  difficulty: DifficultyLevel;
  customCpuWpm: number;
  rivalPresetId?: string;
  rivalLabel?: string;
  opponentType: OpponentType;
  durationSeconds: number;
  textCategory: PracticeCategory | 'race';
  practiceMode?: PracticeMode;
  customText?: string;
  passageId?: string;
  wordCountTarget?: number;
  accuracyMin?: number;
}

export interface MultiplayerPlayer {
  playerId: string;
  displayName: string;
  vehicleId: string;
  paintColor: string;
  ready: boolean;
  progress: number;
  correctChars?: number;
  netWpm: number;
  accuracy: number;
  finished: boolean;
  finishTimeMs: number | null;
  placement: number | null;
  connected: boolean;
}

export interface PassageSummary {
  id: string;
  title: string;
  text: string;
}

export interface MultiplayerRoomState {
  code: string;
  hostId: string;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  raceFormat: 'timed' | 'finish-line';
  maxPlayers: number;
  textCategory?: string;
  durationSeconds: number;
  passageId: string;
  passageText: string;
  passageTitle: string;
  passageSequence: PassageSummary[];
  countdownValue: number;
  startedAt: number | null;
  players: MultiplayerPlayer[];
}
