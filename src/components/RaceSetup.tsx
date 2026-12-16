import React, { useState } from 'react';
import { Copy, Link2, Play, Users, Wifi } from 'lucide-react';
import {
  DEFAULT_CUSTOMIZATION,
  DIFFICULTY_PROFILES,
  VEHICLE_CATALOG,
} from '../data/catalog';
import { RIVAL_PRESETS, soundEngine } from '../lib/sound';
import type {
  DifficultyLevel,
  MultiplayerRoomState,
  OpponentType,
  PracticeCategory,
  RaceConfig,
  UserProfile,
  VehicleCategory,
} from '../types/game';
import { VehicleArt } from './VehicleArt';

interface RaceSetupProps {
  profile: UserProfile | null;
  multiplayerRoom: MultiplayerRoomState | null;
  multiplayerError: string | null;
  localPlayerId: string;
  initialRoomCode?: string | null;
  onStartSoloRace: (config: RaceConfig) => void;
  onCreateMultiplayerRoom: (params: {
    vehicleId: string;
    durationSeconds: number;
    raceFormat: 'timed' | 'finish-line';
    textCategory: PracticeCategory | 'race';
    maxPlayers: 2 | 4;
  }) => void;
  onJoinMultiplayerRoom: (code: string, vehicleId: string) => void;
  onToggleReady: (ready: boolean) => void;
  onStartMultiplayerNow: () => void;
  onLeaveRoom: () => void;
}

const CATEGORIES: { id: VehicleCategory; label: string; subtitle: string }[] = [
  { id: 'car', label: 'Car Racing', subtitle: 'Fast competitive sprints' },
  { id: 'train', label: 'Train Racing', subtitle: 'Long-distance rail endurance' },
  { id: 'bike', label: 'Bike Racing', subtitle: 'Quick reflex bursts' },
  { id: 'bus', label: 'Bus Racing', subtitle: 'Steady accuracy runs' },
];

const DURATIONS = [15, 30, 60, 120];

export const RaceSetup: React.FC<RaceSetupProps> = ({
  profile,
  multiplayerRoom,
  multiplayerError,
  localPlayerId,
  initialRoomCode,
  onStartSoloRace,
  onCreateMultiplayerRoom,
  onJoinMultiplayerRoom,
  onToggleReady,
  onStartMultiplayerNow,
  onLeaveRoom,
}) => {
  const initialVehicle =
    VEHICLE_CATALOG.find((v) => v.id === profile?.selectedVehicleId) || VEHICLE_CATALOG[0];

  const [category, setCategory] = useState<VehicleCategory>(initialVehicle.category);
  const [vehicleId, setVehicleId] = useState<string>(initialVehicle.id);
  const [raceFormat, setRaceFormat] = useState<'timed' | 'finish-line'>('timed');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [customCpuWpm, setCustomCpuWpm] = useState<number>(50);
  const [rivalPresetId, setRivalPresetId] = useState<string>('regional');
  const [opponentType, setOpponentType] = useState<OpponentType>(
    initialRoomCode ? 'multiplayer' : 'cpu',
  );
  const [roomMaxPlayers, setRoomMaxPlayers] = useState<2 | 4>(2);
  const [durationSeconds, setDurationSeconds] = useState<number>(60);
  const [customDuration, setCustomDuration] = useState<number>(45);
  const [useCustomDuration, setUseCustomDuration] = useState(false);
  const [textCategory, setTextCategory] = useState<PracticeCategory | 'race'>('race');
  const [customText, setCustomText] = useState('');
  const [joinCode, setJoinCode] = useState(initialRoomCode || '');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const personalBestWpm = profile?.bestWpm && profile.bestWpm > 0 ? profile.bestWpm : 20;

  const ownedIds = profile?.ownedVehicleIds || ['car-apex-gt', 'train-passenger', 'bike-strada', 'bus-city'];
  const categoryVehicles = VEHICLE_CATALOG.filter((v) => v.category === category);
  const activeVehicle = VEHICLE_CATALOG.find((v) => v.id === vehicleId) || categoryVehicles[0];
  const customization =
    profile?.vehicleCustomizations?.[activeVehicle.id] || {
      ...DEFAULT_CUSTOMIZATION,
      paint: activeVehicle.defaultPaint,
    };

  const handleSelectCategory = (cat: VehicleCategory) => {
    soundEngine.playUiClick();
    setCategory(cat);
    const firstOwned = VEHICLE_CATALOG.find((v) => v.category === cat && ownedIds.includes(v.id));
    if (firstOwned) setVehicleId(firstOwned.id);
  };

  const handleSelectRivalPreset = (presetId: string) => {
    soundEngine.playRivalSelect();
    setRivalPresetId(presetId);
    const found = RIVAL_PRESETS.find((r) => r.id === presetId);
    if (!found) return;
    if (found.isPersonalBest) {
      setOpponentType('ghost');
    } else {
      setOpponentType('cpu');
      setDifficulty('custom');
      setCustomCpuWpm(found.wpm);
    }
  };

  const effectiveDuration = useCustomDuration ? Math.max(15, Math.min(300, customDuration)) : durationSeconds;

  const handleLaunchRace = () => {
    soundEngine.playUiClick();
    const chosenRival = RIVAL_PRESETS.find((r) => r.id === rivalPresetId);
    onStartSoloRace({
      mode: 'race',
      raceFormat,
      vehicleCategory: category,
      vehicleId: activeVehicle.id,
      difficulty,
      customCpuWpm,
      rivalPresetId: opponentType === 'multiplayer' ? undefined : rivalPresetId || undefined,
      rivalLabel: chosenRival?.label,
      opponentType,
      durationSeconds: effectiveDuration,
      textCategory,
      customText: textCategory === 'custom' ? customText : undefined,
    });
  };

  const handleCopyCode = () => {
    if (!multiplayerRoom) return;
    soundEngine.playUiClick();
    navigator.clipboard.writeText(multiplayerRoom.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyInviteLink = () => {
    if (!multiplayerRoom) return;
    soundEngine.playUiClick();
    const url = `${window.location.origin}/?room=${multiplayerRoom.code}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Race Setup & Starting Grid
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
          Choose your vehicle class, race format, duration, and opponent mode before launching to the track.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Vehicle & Category Selector */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              1. Select Vehicle Class
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    category === cat.id
                      ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <div className="font-semibold text-sm">{cat.label}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{cat.subtitle}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {categoryVehicles.map((v) => {
                const isOwned = ownedIds.includes(v.id);
                const isSelected = activeVehicle.id === v.id;
                const vCust = profile?.vehicleCustomizations?.[v.id] || {
                  ...DEFAULT_CUSTOMIZATION,
                  paint: v.defaultPaint,
                };

                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!isOwned}
                    onClick={() => isOwned && setVehicleId(v.id)}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'border-orange-500 bg-orange-500/10'
                        : isOwned
                        ? 'border-slate-200 dark:border-slate-800 hover:border-slate-700'
                        : 'border-slate-200/60 dark:border-slate-800/60 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {v.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {isOwned ? v.tier : `${v.priceCoins} coins`}
                      </span>
                    </div>
                    <div className="py-1 flex justify-center">
                      <VehicleArt category={v.category} customization={vCust} className="w-36 h-14" />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                      {isOwned ? `${v.topSpeedLabel} · ${v.handlingLabel}` : v.unlockRequirement?.label || 'Locked'}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Passage Type */}
          <section className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                2. Typing Text Track
              </h2>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                {[
                  { id: 'common-words', label: 'Words' },
                  { id: 'race', label: 'Prose' },
                  { id: 'coding', label: 'Code' },
                  { id: 'adaptive', label: 'Weak Keys' },
                ].map((quick) => (
                  <button
                    key={quick.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setTextCategory(quick.id as PracticeCategory | 'race');
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      textCategory === quick.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {quick.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'race', label: 'Prose & Dynamic Mix' },
                { id: 'common-words', label: 'Words' },
                { id: 'sentences', label: 'Sentences' },
                { id: 'paragraphs', label: 'Paragraphs' },
                { id: 'numbers', label: 'Numbers & Splits' },
                { id: 'punctuation', label: 'Punctuation' },
                { id: 'coding', label: 'Code' },
                { id: 'adaptive', label: 'Weak Keys' },
                { id: 'custom', label: 'Custom Text' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setTextCategory(opt.id as PracticeCategory | 'race');
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    textCategory === opt.id
                      ? 'border-orange-500 bg-orange-500 text-slate-950'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {textCategory === 'custom' && (
              <textarea
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                rows={3}
                placeholder="Paste or type your custom passage here (at least 10 characters)..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-orange-500"
              />
            )}
          </section>
        </div>

        {/* Right 5 Cols: Opponent, Duration & Launch */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              3. Opponent & Race Rules
            </h2>

            {/* Race Format */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Race Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRaceFormat('timed')}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    raceFormat === 'timed'
                      ? 'border-orange-500 bg-orange-500/15 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">Timed Race</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Unlimited passages until clock ends
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setRaceFormat('finish-line')}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    raceFormat === 'finish-line'
                      ? 'border-orange-500 bg-orange-500/15 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">Finish-Line Sprint</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    First to finish multi-passage target wins
                  </div>
                </button>
              </div>
            </div>

            {/* Opponent Mode */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Opponent Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'cpu', label: 'CPU Racer' },
                  { id: 'ghost', label: 'Practice Ghost' },
                  { id: 'multiplayer', label: 'Multiplayer' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      const nextMode = m.id as OpponentType;
                      setOpponentType(nextMode);
                      if (nextMode === 'ghost') {
                        setRivalPresetId('personal-best');
                      } else if (nextMode === 'cpu' && rivalPresetId === 'personal-best') {
                        setRivalPresetId('regional');
                        setDifficulty('custom');
                        setCustomCpuWpm(50);
                      }
                    }}
                    className={`px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      opponentType === m.id
                        ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Duration */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Race Duration
              </label>
              <div className="grid grid-cols-5 gap-2">
                {DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setDurationSeconds(sec);
                      setUseCustomDuration(false);
                    }}
                    className={`py-2 text-xs font-mono font-semibold rounded-lg border transition-colors ${
                      !useCustomDuration && durationSeconds === sec
                        ? 'border-orange-500 bg-orange-500 text-slate-950'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setUseCustomDuration(true)}
                  className={`py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    useCustomDuration
                      ? 'border-orange-500 bg-orange-500 text-slate-950'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Custom
                </button>
              </div>

              {useCustomDuration && (
                <div className="flex items-center gap-3 pt-1">
                  <input
                    type="number"
                    min={15}
                    max={300}
                    value={customDuration}
                    onChange={(e) => setCustomDuration(Number(e.target.value) || 45)}
                    className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-sm font-mono"
                  />
                  <span className="text-xs text-slate-500">seconds (15–300)</span>
                </div>
              )}
            </div>

            {/* Rival Preset Selector */}
            {opponentType !== 'multiplayer' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Rival Pace Preset
                </label>
                <select
                  value={rivalPresetId}
                  onChange={(e) => handleSelectRivalPreset(e.target.value)}
                  aria-label="Rival pace preset"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-orange-500"
                >
                  <option value="">Custom Difficulty ({customCpuWpm} WPM)</option>
                  {RIVAL_PRESETS.map((preset) => {
                    const displayWpm = preset.isPersonalBest ? personalBestWpm : preset.wpm;
                    return (
                      <option key={preset.id} value={preset.id}>
                        {preset.label} ({displayWpm} WPM)
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* CPU Difficulty */}
            {opponentType === 'cpu' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Computer Difficulty
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(DIFFICULTY_PROFILES) as DifficultyLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        setDifficulty(lvl);
                        setRivalPresetId('');
                      }}
                      className={`px-2.5 py-2 text-xs font-semibold rounded-lg border text-left transition-colors ${
                        difficulty === lvl && !rivalPresetId
                          ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div>{DIFFICULTY_PROFILES[lvl].label}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {lvl === 'custom' ? `${customCpuWpm} WPM` : `${DIFFICULTY_PROFILES[lvl].cpuWpm} WPM`}
                      </div>
                    </button>
                  ))}
                </div>

                {difficulty === 'custom' && (
                  <div className="flex items-center gap-3 pt-2">
                    <input
                      type="range"
                      min={15}
                      max={150}
                      value={customCpuWpm}
                      onChange={(e) => {
                        setCustomCpuWpm(Number(e.target.value));
                        setRivalPresetId('');
                      }}
                      className="flex-1 accent-orange-500"
                    />
                    <span className="font-mono text-sm font-semibold w-20 text-right">
                      {customCpuWpm} WPM
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Multiplayer Lobby Panel */}
            {opponentType === 'multiplayer' ? (
              <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-medium text-cyan-400">
                  <span className="inline-flex items-center gap-2">
                    <Wifi className="w-4 h-4" />
                    Private Multiplayer Lobby
                  </span>
                  <span className="text-slate-400">WebSocket Sync</span>
                </div>

                {multiplayerError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                    {multiplayerError}
                  </div>
                )}

                {!multiplayerRoom ? (
                  <div className="space-y-4">
                    {/* Private Room Capacity Selector */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Room Size
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiClick();
                            setRoomMaxPlayers(2);
                          }}
                          className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                            roomMaxPlayers === 2
                              ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Head-to-Head (1v1)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiClick();
                            setRoomMaxPlayers(4);
                          }}
                          className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                            roomMaxPlayers === 4
                              ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Squad Grid (Up to 4)
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        onCreateMultiplayerRoom({
                          vehicleId: activeVehicle.id,
                          durationSeconds: effectiveDuration,
                          raceFormat,
                          textCategory,
                          maxPlayers: roomMaxPlayers,
                        });
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm transition-colors"
                    >
                      Host Private {roomMaxPlayers === 2 ? '1v1 ' : ''}Room
                    </button>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Have an Invite Code?
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={joinCode}
                          onChange={(e) =>
                            setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && joinCode.trim().length >= 4) {
                              soundEngine.playUiClick();
                              onJoinMultiplayerRoom(joinCode.trim(), activeVehicle.id);
                            }
                          }}
                          maxLength={6}
                          placeholder="ROOM CODE"
                          aria-label="Enter room code"
                          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm font-mono uppercase tracking-widest"
                        />
                        <button
                          type="button"
                          disabled={joinCode.trim().length < 4}
                          onClick={() => {
                            soundEngine.playUiClick();
                            onJoinMultiplayerRoom(joinCode.trim(), activeVehicle.id);
                          }}
                          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap"
                        >
                          Join Room
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs text-slate-400">Shareable Room Code</div>
                          <div className="font-mono text-2xl font-bold tracking-widest text-orange-400">
                            {multiplayerRoom.code}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 whitespace-nowrap"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            {copiedCode ? 'Copied' : 'Code'}
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyInviteLink}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 whitespace-nowrap"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            {copiedLink ? 'Link Copied' : 'Share Link'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
                        <span>{multiplayerRoom.maxPlayers === 2 ? '1v1 Head-to-Head' : 'Squad Grid'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {multiplayerRoom.raceFormat === 'finish-line'
                            ? 'Finish-Line Sprint'
                            : `${multiplayerRoom.durationSeconds}s Timed`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{multiplayerRoom.textCategory || 'race'}</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        Drivers in Lobby ({multiplayerRoom.players.length}/{multiplayerRoom.maxPlayers || 4})
                      </div>
                      {multiplayerRoom.players.map((p) => {
                        const vehName =
                          VEHICLE_CATALOG.find((v) => v.id === p.vehicleId)?.name || 'Race Vehicle';
                        const isHost = p.playerId === multiplayerRoom.hostId;
                        return (
                          <div
                            key={p.playerId}
                            className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-sm"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: p.paintColor }}
                              />
                              <div className="min-w-0">
                                <div className="font-medium text-slate-200 truncate">
                                  {p.displayName} {p.playerId === localPlayerId ? '(You)' : ''}
                                  {isHost ? ' · Host' : ''}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">{vehName}</div>
                              </div>
                            </div>
                            <span
                              className={
                                p.ready
                                  ? 'text-xs font-semibold text-emerald-400 shrink-0'
                                  : 'text-xs text-slate-500 shrink-0'
                              }
                            >
                              {p.ready ? 'Ready' : 'Waiting'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex gap-2">
                      {(() => {
                        const me = multiplayerRoom.players.find((p) => p.playerId === localPlayerId);
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playUiClick();
                              onToggleReady(!(me?.ready ?? false));
                            }}
                            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm transition-colors ${
                              me?.ready
                                ? 'bg-emerald-600 text-white'
                                : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                            }`}
                          >
                            {me?.ready ? 'Ready Checked' : 'Mark Ready'}
                          </button>
                        );
                      })()}

                      {multiplayerRoom.hostId === localPlayerId && multiplayerRoom.players.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiClick();
                            onStartMultiplayerNow();
                          }}
                          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm whitespace-nowrap"
                        >
                          Start Now
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiClick();
                          onLeaveRoom();
                        }}
                        className="px-3 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                      >
                        Leave
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Selected Vehicle</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-200">
                    {activeVehicle.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLaunchRace}
                  disabled={textCategory === 'custom' && customText.trim().length < 10}
                  className="w-full py-3.5 px-5 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-display text-xl font-extrabold tracking-wide inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Play className="w-5 h-5 fill-current" />
                  LAUNCH RACE
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
