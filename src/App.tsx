import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Award,
  BarChart3,
  Car,
  Dumbbell,
  Flag,
  Home,
  LogIn,
  Menu,
  Settings as SettingsIcon,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { ChallengesView } from './components/ChallengesView';
import { GarageView } from './components/GarageView';
import { HomeDashboard } from './components/HomeDashboard';
import { LeaderboardView } from './components/LeaderboardView';
import { PracticeCenter } from './components/PracticeCenter';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { RaceArena } from './components/RaceArena';
import { RaceSetup } from './components/RaceSetup';
import { ResultsView } from './components/ResultsView';
import { DEFAULT_CUSTOMIZATION, DEFAULT_SETTINGS, VEHICLE_CATALOG } from './data/catalog';
import { auth, logOut, signInWithGoogle, testConnection } from './lib/firebase';
import { sessionPassageManager } from './lib/passageManager';
import { soundEngine } from './lib/sound';
import {
  claimDailyMission,
  ensureUserAccount,
  loadDailyChallenge,
  loadLeaderboard,
  loadUserRaces,
  purchaseOrSelectVehicle,
  saveCompletedSession,
  saveUserSettings,
  saveVehicleCustomization,
  updateDisplayName,
} from './lib/storage';
import type {
  DailyChallengeProgress,
  DifficultyLevel,
  LeaderboardEntry,
  MultiplayerRoomState,
  NavTab,
  PracticeCategory,
  RaceConfig,
  RaceSessionRecord,
  TypingPassage,
  UserProfile,
  UserSettings,
  VehicleCustomization,
} from './types/game';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'race', label: 'Play Race', icon: Flag },
  { id: 'practice', label: 'Practice', icon: Dumbbell },
  { id: 'challenges', label: 'Challenges', icon: Award },
  { id: 'garage', label: 'Garage', icon: Car },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'progress', label: 'My Progress', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

const DIFFICULTY_ORDER: DifficultyLevel[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];

export default function App() {
  const [initialRoomCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('room');
    const cleaned = raw ? raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : '';
    return cleaned.length >= 4 ? cleaned : null;
  });
  const [activeTab, setActiveTab] = useState<NavTab>(() => (initialRoomCode ? 'race' : 'home'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [races, setRaces] = useState<RaceSessionRecord[]>([]);
  const [dailyProgress, setDailyProgress] = useState<DailyChallengeProgress | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  // Active Race / Results State
  const [activeRaceConfig, setActiveRaceConfig] = useState<RaceConfig | null>(null);
  const [activePassages, setActivePassages] = useState<TypingPassage[]>([]);
  const [latestResult, setLatestResult] = useState<{
    session: RaceSessionRecord;
    prevBest: number;
    unlockedIds: string[];
  } | null>(null);

  // Multiplayer WebSocket State
  const wsRef = useRef<WebSocket | null>(null);
  const [multiplayerRoom, setMultiplayerRoom] = useState<MultiplayerRoomState | null>(null);
  const [multiplayerError, setMultiplayerError] = useState<string | null>(null);
  const guestPlayerIdRef = useRef(`guest_${Math.random().toString(36).slice(2, 8)}`);
  const localPlayerId = firebaseUser?.uid || guestPlayerIdRef.current;

  const activeRaceConfigRef = useRef(activeRaceConfig);
  const localPlayerIdRef = useRef(localPlayerId);
  const selectedVehicleIdRef = useRef(profile?.selectedVehicleId);
  const prevRoomPlayerCountRef = useRef(0);
  activeRaceConfigRef.current = activeRaceConfig;
  localPlayerIdRef.current = localPlayerId;
  selectedVehicleIdRef.current = profile?.selectedVehicleId;

  // Apply theme, sound, and reduced-motion classes
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (!settings.animationsEnabled) {
      root.classList.add('reduce-motion');
    } else {
      root.classList.remove('reduce-motion');
    }
    soundEngine.enabled = settings.soundEnabled;
  }, [settings]);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const rows = await loadLeaderboard();
      setLeaderboard(rows);
    } catch {
      // Errors logged via handleFirestoreError
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  // Boot connection check + Auth listener
  useEffect(() => {
    testConnection();
    refreshLeaderboard();

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const [{ profile: loadedProfile, settings: loadedSettings }, userRaces, daily] =
            await Promise.all([
              ensureUserAccount(user),
              loadUserRaces(user.uid),
              loadDailyChallenge(user.uid),
            ]);
          setProfile(loadedProfile);
          setSettings(loadedSettings);
          setRaces(userRaces);
          setDailyProgress(daily);
        } catch (err) {
          setAuthBanner(err instanceof Error ? err.message : 'Unable to sync account data.');
        }
      } else {
        setProfile(null);
        setRaces([]);
        setDailyProgress(null);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, [refreshLeaderboard]);

  const handleSignIn = async () => {
    setAuthBanner(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthBanner(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setActiveTab('home');
  };

  const startSession = useCallback(
    (config: RaceConfig, customPassageOverride?: TypingPassage) => {
      const passages = customPassageOverride
        ? [customPassageOverride]
        : config.passageId
        ? [
            sessionPassageManager.selectNext({
              category: config.textCategory,
              difficulty: config.difficulty,
              durationSeconds: config.durationSeconds,
              passageId: config.passageId,
              customText: config.customText,
              charMistakeCounts: profile?.charMistakeCounts,
            }),
          ]
        : sessionPassageManager.buildSequence({
            count: config.mode === 'race' && config.raceFormat === 'finish-line' ? 3 : 2,
            category: config.textCategory,
            difficulty: config.difficulty,
            durationSeconds: config.durationSeconds,
            customText: config.customText,
            charMistakeCounts: profile?.charMistakeCounts,
          });
      setLatestResult(null);
      setActiveRaceConfig(config);
      setActivePassages(passages);
    },
    [profile?.charMistakeCounts],
  );

  // WebSocket setup for Multiplayer
  const ensureSocket = useCallback((): Promise<WebSocket> => {
    return new Promise((resolve, reject) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        resolve(wsRef.current);
        return;
      }
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => resolve(socket);
      socket.onerror = () => reject(new Error('Could not connect to multiplayer race server.'));

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'room:error') {
            setMultiplayerError(msg.message || 'Multiplayer error');
            return;
          }
          if (msg.type === 'room:joined' || msg.type === 'room:state') {
            setMultiplayerError(null);
            const room = msg.room as MultiplayerRoomState;
            if (room.status === 'waiting' && room.players.length > prevRoomPlayerCountRef.current) {
              soundEngine.playUiClick();
            }
            prevRoomPlayerCountRef.current = room.players.length;
            setMultiplayerRoom(room);

            if ((room.status === 'countdown' || room.status === 'racing') && !activeRaceConfigRef.current) {
              const myEntry = room.players.find((p) => p.playerId === localPlayerIdRef.current);
              const vehId = myEntry?.vehicleId || selectedVehicleIdRef.current || 'car-apex-gt';
              const vehSpec = VEHICLE_CATALOG.find((v) => v.id === vehId);
              const seq: TypingPassage[] =
                room.passageSequence && room.passageSequence.length > 0
                  ? room.passageSequence.map((p) => ({
                      id: p.id,
                      title: p.title,
                      category: 'race',
                      difficulty: 'medium',
                      text: p.text,
                    }))
                  : [
                      {
                        id: room.passageId,
                        title: room.passageTitle,
                        category: 'race',
                        difficulty: 'medium',
                        text: room.passageText,
                      },
                    ];

              setLatestResult(null);
              setActiveRaceConfig({
                mode: 'race',
                raceFormat: room.raceFormat || 'timed',
                vehicleCategory: vehSpec?.category || 'car',
                vehicleId: vehId,
                difficulty: 'medium',
                customCpuWpm: 60,
                opponentType: 'multiplayer',
                durationSeconds: room.durationSeconds,
                textCategory: (room.textCategory as PracticeCategory | 'race') || 'race',
              });
              setActivePassages(seq);
            }
          }
        } catch {
          // ignore malformed messages
        }
      };

      socket.onclose = () => {
        if (wsRef.current === socket) wsRef.current = null;
      };
    });
  }, []);

  const handleCreateMultiplayerRoom = async (params: {
    vehicleId: string;
    durationSeconds: number;
    raceFormat: 'timed' | 'finish-line';
    textCategory: PracticeCategory | 'race';
    maxPlayers: 2 | 4;
  }) => {
    setMultiplayerError(null);
    try {
      const ws = await ensureSocket();
      const seqCount = params.raceFormat === 'finish-line' ? 3 : 12;
      const sequence = sessionPassageManager.buildSequence({
        count: seqCount,
        category: params.textCategory === 'custom' ? 'race' : params.textCategory,
        difficulty: 'medium',
        durationSeconds: params.durationSeconds,
        charMistakeCounts: profile?.charMistakeCounts,
      });
      const paintColor =
        profile?.vehicleCustomizations?.[params.vehicleId]?.paint || DEFAULT_CUSTOMIZATION.paint;
      ws.send(
        JSON.stringify({
          type: 'room:create',
          playerId: localPlayerId,
          displayName: profile?.displayName || 'Guest Driver',
          vehicleId: params.vehicleId,
          paintColor,
          raceFormat: params.raceFormat,
          maxPlayers: params.maxPlayers,
          textCategory: params.textCategory === 'custom' ? 'race' : params.textCategory,
          durationSeconds: params.durationSeconds,
          passageId: sequence[0].id,
          passageTitle: sequence[0].title,
          passageText: sequence[0].text,
          passageSequence: sequence.map((p) => ({
            id: p.id,
            title: p.title,
            text: p.text,
          })),
        }),
      );
    } catch (err) {
      setMultiplayerError(err instanceof Error ? err.message : 'Unable to create room.');
    }
  };

  const handleJoinMultiplayerRoom = async (code: string, vehicleId: string) => {
    setMultiplayerError(null);
    try {
      const ws = await ensureSocket();
      const paintColor =
        profile?.vehicleCustomizations?.[vehicleId]?.paint || DEFAULT_CUSTOMIZATION.paint;
      ws.send(
        JSON.stringify({
          type: 'room:join',
          code,
          playerId: localPlayerId,
          displayName: profile?.displayName || 'Guest Driver',
          vehicleId,
          paintColor,
        }),
      );
    } catch (err) {
      setMultiplayerError(err instanceof Error ? err.message : 'Unable to join room.');
    }
  };

  const handleToggleReady = (ready: boolean) => {
    wsRef.current?.send(JSON.stringify({ type: 'room:ready', ready }));
  };

  const handleStartMultiplayerNow = () => {
    wsRef.current?.send(JSON.stringify({ type: 'room:start' }));
  };

  const handleLeaveRoom = () => {
    wsRef.current?.send(JSON.stringify({ type: 'room:leave' }));
    setMultiplayerRoom(null);
  };

  const handleSendMultiplayerProgress = useCallback(
    (payload: {
      progress: number;
      correctChars: number;
      netWpm: number;
      accuracy: number;
      finished: boolean;
    }) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'race:progress', ...payload }));
      }
    },
    [],
  );

  const handleCompleteSession = async (result: {
    session: Omit<RaceSessionRecord, 'id' | 'userId' | 'createdAt' | 'createdAtMs'>;
    mistakeDeltas: Record<string, number>;
    isAccuracyChallenge?: boolean;
  }) => {
    const prevBest = profile?.bestWpm || 0;

    if (firebaseUser && profile) {
      try {
        const saved = await saveCompletedSession({
          uid: firebaseUser.uid,
          profile,
          session: result.session,
          mistakeDeltas: result.mistakeDeltas,
          isAccuracyChallenge: result.isAccuracyChallenge,
        });
        setProfile(saved.updatedProfile);
        setRaces((prev) => [saved.savedRace, ...prev]);
        setDailyProgress(saved.dailyProgress);
        if (saved.newlyUnlockedAchievements.length > 0) {
          soundEngine.playAchievement();
        }
        setLatestResult({
          session: saved.savedRace,
          prevBest,
          unlockedIds: saved.newlyUnlockedAchievements,
        });
        refreshLeaderboard();
      } catch (err) {
        setAuthBanner(err instanceof Error ? err.message : 'Failed to save session.');
        setLatestResult({
          session: { ...result.session, id: `local_${Date.now()}`, userId: localPlayerId },
          prevBest,
          unlockedIds: [],
        });
      }
    } else {
      setLatestResult({
        session: {
          ...result.session,
          id: `guest_${Date.now()}`,
          userId: localPlayerId,
          createdAtMs: Date.now(),
        },
        prevBest,
        unlockedIds: [],
      });
    }

    setActiveRaceConfig(null);
    setActivePassages([]);
    if (multiplayerRoom) {
      setMultiplayerRoom(null);
    }
  };

  const handleUpdateSettings = async (next: UserSettings) => {
    setSettings(next);
    if (firebaseUser) {
      await saveUserSettings(firebaseUser.uid, next);
    }
  };

  const previousBestTimeline = useMemo(() => {
    if (races.length === 0) return undefined;
    const best = [...races].sort((a, b) => b.netWpm - a.netWpm)[0];
    return best?.wpmTimeline;
  }, [races]);

  const navigateTo = (tab: NavTab) => {
    setActiveRaceConfig(null);
    setActivePassages([]);
    setLatestResult(null);
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900 dark:bg-[#080B12] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0B0F19] p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="block text-left font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          >
            TYPE <span className="text-orange-500">RUSH</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('race')}
            className="w-full py-3 px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-display text-lg font-extrabold tracking-wide transition-colors whitespace-nowrap"
          >
            PLAY NOW
          </button>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id && !activeRaceConfig && !latestResult;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-orange-500/15 text-orange-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Footer */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          {!authReady ? (
            <div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : firebaseUser && profile ? (
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {profile.displayName}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Lv.{profile.level} · {profile.coins} coins
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 text-orange-400" />
              Sign In with Google
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header (<= 15% sticky height cap) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B0F19]/95 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          TYPE <span className="text-orange-500">RUSH</span>
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('race')}
            className="px-3.5 py-1.5 rounded-lg bg-orange-500 text-slate-950 font-display text-sm font-extrabold tracking-wide whitespace-nowrap shrink-0"
          >
            PLAY NOW
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-lg border border-slate-300 dark:border-slate-700"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-[57px] z-20 bg-white dark:bg-[#0B0F19] p-5 space-y-2 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium ${
                  activeTab === item.id
                    ? 'bg-orange-500/15 text-orange-400 font-semibold'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          {!firebaseUser && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleSignIn();
              }}
              className="w-full mt-4 py-3 px-4 rounded-xl bg-slate-800 text-white font-semibold text-sm"
            >
              Sign In with Google
            </button>
          )}
        </div>
      )}

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 p-5 md:p-8 lg:p-10">
        {authBanner && (
          <div className="max-w-6xl mx-auto mb-6 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-400 flex items-center justify-between gap-4">
            <span>{authBanner}</span>
            <button
              type="button"
              onClick={() => setAuthBanner(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeRaceConfig && activePassages.length > 0 ? (
          <RaceArena
            config={activeRaceConfig}
            initialPassages={activePassages}
            profile={profile}
            settings={settings}
            previousBestTimeline={previousBestTimeline}
            multiplayerRoom={multiplayerRoom}
            localPlayerId={localPlayerId}
            onSendMultiplayerProgress={handleSendMultiplayerProgress}
            onComplete={handleCompleteSession}
            onExit={() => {
              setActiveRaceConfig(null);
              setActivePassages([]);
              if (multiplayerRoom) handleLeaveRoom();
            }}
            onToggleSound={() =>
              handleUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
            }
          />
        ) : latestResult ? (
          <ResultsView
            session={latestResult.session}
            previousBestWpm={latestResult.prevBest}
            newlyUnlockedAchievementIds={latestResult.unlockedIds}
            isGuest={!firebaseUser}
            onRaceAgain={() => {
              startSession({
                mode: latestResult.session.mode,
                raceFormat: 'timed',
                vehicleCategory: latestResult.session.vehicleCategory,
                vehicleId: latestResult.session.vehicleId,
                difficulty: (latestResult.session.difficulty as DifficultyLevel) || 'medium',
                customCpuWpm: 60,
                opponentType:
                  latestResult.session.opponentType === 'multiplayer'
                    ? 'cpu'
                    : latestResult.session.opponentType,
                durationSeconds: latestResult.session.durationSeconds,
                textCategory:
                  latestResult.session.textCategory === 'custom'
                    ? 'race'
                    : (latestResult.session.textCategory as PracticeCategory | 'race') || 'race',
              });
            }}
            onPracticeMistakes={(words) => {
              const drillText =
                words.length > 0
                  ? `${words.join(' ')} ${words.join(' ')} ${words.join(' ')}`
                  : undefined;
              startSession(
                {
                  mode: 'practice',
                  vehicleCategory: latestResult.session.vehicleCategory,
                  vehicleId: latestResult.session.vehicleId,
                  difficulty: 'medium',
                  customCpuWpm: 0,
                  opponentType: 'solo',
                  durationSeconds: 60,
                  textCategory: drillText ? 'custom' : 'adaptive',
                  practiceMode: 'timed',
                  customText: drillText,
                },
                drillText
                  ? {
                      id: 'mistake-drill',
                      title: 'Mistyped Words Recovery Drill',
                      category: 'adaptive',
                      difficulty: 'medium',
                      text: drillText,
                    }
                  : undefined,
              );
            }}
            onHarderLevel={() => {
              const idx = DIFFICULTY_ORDER.indexOf(
                latestResult.session.difficulty as DifficultyLevel,
              );
              const nextDiff =
                idx >= 0 && idx < DIFFICULTY_ORDER.length - 1
                  ? DIFFICULTY_ORDER[idx + 1]
                  : 'expert';
              startSession({
                mode: 'race',
                vehicleCategory: latestResult.session.vehicleCategory,
                vehicleId: latestResult.session.vehicleId,
                difficulty: nextDiff,
                customCpuWpm: 75,
                opponentType: 'cpu',
                durationSeconds: latestResult.session.durationSeconds,
                textCategory: 'race',
              });
            }}
            onBackHome={() => navigateTo('home')}
            onSignIn={handleSignIn}
          />
        ) : activeTab === 'home' ? (
          <HomeDashboard
            profile={profile}
            races={races}
            dailyProgress={dailyProgress}
            isGuest={!firebaseUser}
            onStartRace={() => navigateTo('race')}
            onImproveSpeed={() => navigateTo('practice')}
            onNavigate={navigateTo}
            onSignIn={handleSignIn}
          />
        ) : activeTab === 'race' ? (
          <RaceSetup
            profile={profile}
            multiplayerRoom={multiplayerRoom}
            multiplayerError={multiplayerError}
            localPlayerId={localPlayerId}
            initialRoomCode={initialRoomCode}
            onStartSoloRace={(cfg) => startSession(cfg)}
            onCreateMultiplayerRoom={handleCreateMultiplayerRoom}
            onJoinMultiplayerRoom={handleJoinMultiplayerRoom}
            onToggleReady={handleToggleReady}
            onStartMultiplayerNow={handleStartMultiplayerNow}
            onLeaveRoom={handleLeaveRoom}
          />
        ) : activeTab === 'practice' ? (
          <PracticeCenter profile={profile} onStartPractice={(cfg) => startSession(cfg)} />
        ) : activeTab === 'challenges' ? (
          <ChallengesView
            profile={profile}
            dailyProgress={dailyProgress}
            isGuest={!firebaseUser}
            onClaimMission={async (missionId) => {
              if (!firebaseUser || !profile || !dailyProgress) return;
              const res = await claimDailyMission({
                uid: firebaseUser.uid,
                profile,
                dailyProgress,
                missionId,
              });
              setProfile(res.updatedProfile);
              setDailyProgress(res.updatedDaily);
              soundEngine.playAchievement();
            }}
            onSignIn={handleSignIn}
          />
        ) : activeTab === 'garage' ? (
          <GarageView
            profile={profile}
            isGuest={!firebaseUser}
            onBuyOrSelect={async (vehicleId, action) => {
              if (!firebaseUser || !profile) return;
              const updated = await purchaseOrSelectVehicle({
                uid: firebaseUser.uid,
                profile,
                vehicleId,
                action,
              });
              setProfile(updated);
            }}
            onSaveCustomization={async (vehicleId: string, customization: VehicleCustomization) => {
              if (!firebaseUser || !profile) return;
              const updated = await saveVehicleCustomization({
                uid: firebaseUser.uid,
                profile,
                vehicleId,
                customization,
              });
              setProfile(updated);
            }}
            onSignIn={handleSignIn}
          />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView
            entries={leaderboard}
            loading={leaderboardLoading}
            currentUid={firebaseUser?.uid}
            onRefresh={refreshLeaderboard}
          />
        ) : activeTab === 'progress' ? (
          <AnalyticsView
            profile={profile}
            races={races}
            isGuest={!firebaseUser}
            onStartRace={() => navigateTo('race')}
            onSignIn={handleSignIn}
          />
        ) : (
          <ProfileSettingsView
            mode={activeTab === 'profile' ? 'profile' : 'settings'}
            profile={profile}
            settings={settings}
            userEmail={firebaseUser?.email || null}
            isGuest={!firebaseUser}
            onUpdateDisplayName={async (name) => {
              if (!firebaseUser || !profile) return;
              const updated = await updateDisplayName(firebaseUser.uid, profile, name);
              setProfile(updated);
            }}
            onUpdateSettings={handleUpdateSettings}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        )}
      </main>
    </div>
  );
}
