import React, { useEffect, useState } from 'react';
import { Check, Coins, Lock } from 'lucide-react';
import {
  DECAL_OPTIONS,
  DEFAULT_CUSTOMIZATION,
  EFFECT_OPTIONS,
  PAINT_OPTIONS,
  VEHICLE_CATALOG,
  WHEEL_OPTIONS,
} from '../data/catalog';
import type {
  UserProfile,
  VehicleCategory,
  VehicleCustomization,
} from '../types/game';
import { VehicleArt } from './VehicleArt';

interface GarageViewProps {
  profile: UserProfile | null;
  isGuest: boolean;
  onBuyOrSelect: (vehicleId: string, action: 'buy' | 'select') => Promise<void>;
  onSaveCustomization: (vehicleId: string, customization: VehicleCustomization) => Promise<void>;
  onSignIn: () => void;
}

export const GarageView: React.FC<GarageViewProps> = ({
  profile,
  isGuest,
  onBuyOrSelect,
  onSaveCustomization,
  onSignIn,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | VehicleCategory>('all');
  const [previewId, setPreviewId] = useState<string>(profile?.selectedVehicleId || 'car-apex-gt');
  const [draftCust, setDraftCust] = useState<VehicleCustomization>(DEFAULT_CUSTOMIZATION);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const ownedIds = profile?.ownedVehicleIds || ['car-apex-gt', 'train-passenger', 'bike-strada', 'bus-city'];
  const activeId = profile?.selectedVehicleId || 'car-apex-gt';
  const previewVehicle = VEHICLE_CATALOG.find((v) => v.id === previewId) || VEHICLE_CATALOG[0];
  const isOwned = ownedIds.includes(previewVehicle.id);
  const isSelected = activeId === previewVehicle.id;

  useEffect(() => {
    const existing = profile?.vehicleCustomizations?.[previewVehicle.id];
    setDraftCust(
      existing || {
        ...DEFAULT_CUSTOMIZATION,
        paint: previewVehicle.defaultPaint,
      },
    );
  }, [previewVehicle.id, previewVehicle.defaultPaint, profile?.vehicleCustomizations]);

  const filteredVehicles =
    filterCat === 'all'
      ? VEHICLE_CATALOG
      : VEHICLE_CATALOG.filter((v) => v.category === filterCat);

  const handleAction = async (action: 'buy' | 'select') => {
    if (isGuest) {
      onSignIn();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await onBuyOrSelect(previewVehicle.id, action);
      setFeedback({
        type: 'ok',
        msg: action === 'buy' ? `${previewVehicle.name} unlocked and equipped.` : `${previewVehicle.name} equipped for racing.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to update vehicle.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLook = async () => {
    if (isGuest) {
      onSignIn();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await onSaveCustomization(previewVehicle.id, draftCust);
      setFeedback({ type: 'ok', msg: 'Custom paint, decals, and wheels saved.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to save customization.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Vehicle Garage & Livery Bay
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
            Preview custom paint, racing decals, wheel packages, and exhaust effects across all four racing classes.
          </p>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="text-xs text-slate-500 dark:text-slate-400">Balance</span>
          <span className="font-mono text-lg font-bold text-amber-400 tabular-nums">
            {(profile?.coins || 0).toLocaleString()}
          </span>
        </div>
      </div>

      {/* Showroom Stage */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[#0B101B] border border-slate-800 rounded-2xl overflow-hidden">
        {/* Left: Studio Render + Live Custom SVG */}
        <div className="lg:col-span-7 relative p-6 md:p-8 flex flex-col justify-between min-h-[360px]">
          {previewVehicle.studioImage && (
            <img
              src={previewVehicle.studioImage}
              alt={previewVehicle.name}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#080B12] via-[#0B101B]/65 to-transparent pointer-events-none" />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-orange-400 uppercase tracking-wider">
                {previewVehicle.category} class · {previewVehicle.tier}
              </span>
              <h2 className="font-display text-4xl font-extrabold text-white mt-0.5">
                {previewVehicle.name}
              </h2>
              <p className="text-sm text-slate-300 mt-1 max-w-md">{previewVehicle.description}</p>
            </div>
            <div className="text-right font-mono text-xs text-slate-300 space-y-1">
              <div>TOP SPEED: {previewVehicle.topSpeedLabel}</div>
              <div>HANDLING: {previewVehicle.handlingLabel}</div>
            </div>
          </div>

          <div className="relative z-10 py-6 flex flex-col items-center">
            <VehicleArt
              category={previewVehicle.category}
              customization={draftCust}
              isMoving
              speedRatio={0.75}
              className="w-80 max-w-full h-32 drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)]"
            />
            <span className="text-xs text-slate-400 mt-2">
              Live Track Livery Preview
            </span>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-300">
              {isOwned ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <Check className="w-4 h-4" />
                  Owned in Garage
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold">
                  <Lock className="w-4 h-4" />
                  {previewVehicle.unlockRequirement?.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {!isOwned ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('buy')}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
                >
                  Unlock for {previewVehicle.priceCoins} Coins
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveLook}
                    className="px-4 py-2.5 rounded-xl border border-slate-600 hover:bg-slate-800 text-white font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    Save Livery
                  </button>
                  <button
                    type="button"
                    disabled={busy || isSelected}
                    onClick={() => handleAction('select')}
                    className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-emerald-600 text-white cursor-default'
                        : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                    }`}
                  >
                    {isSelected ? 'Equipped' : 'Equip Vehicle'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Customization Controls */}
        <div className="lg:col-span-5 bg-[#0F1522] border-t lg:border-t-0 lg:border-l border-slate-800 p-6 space-y-5">
          <h3 className="font-display text-2xl font-bold text-white">Customize Appearance</h3>

          {feedback && (
            <div
              className={`px-4 py-2.5 rounded-lg text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/15 border border-red-500/30 text-red-300'
              }`}
            >
              {feedback.msg}
            </div>
          )}

          {/* Paint Swatches */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-400">Body Paint</label>
            <div className="flex flex-wrap gap-2.5">
              {PAINT_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.name}
                  onClick={() => setDraftCust((c) => ({ ...c, paint: p.id }))}
                  className={`w-9 h-9 rounded-lg border-2 transition-transform ${
                    draftCust.paint === p.id ? 'border-white scale-110' : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: p.id }}
                />
              ))}
            </div>
          </div>

          {/* Decals */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-400">Racing Decals</label>
            <div className="grid grid-cols-2 gap-2">
              {DECAL_OPTIONS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDraftCust((c) => ({ ...c, decal: d.id }))}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left ${
                    draftCust.decal === d.id
                      ? 'border-orange-500 bg-orange-500/15 text-orange-300'
                      : 'border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
          </div>

          {/* Wheels */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-400">Wheels & Rims</label>
            <div className="grid grid-cols-2 gap-2">
              {WHEEL_OPTIONS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setDraftCust((c) => ({ ...c, wheels: w.id }))}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left ${
                    draftCust.wheels === w.id
                      ? 'border-orange-500 bg-orange-500/15 text-orange-300'
                      : 'border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {w.name}
                </button>
              ))}
            </div>
          </div>

          {/* Visual Effects */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-400">Track Exhaust Effect</label>
            <div className="grid grid-cols-2 gap-2">
              {EFFECT_OPTIONS.map((ef) => (
                <button
                  key={ef.id}
                  type="button"
                  onClick={() => setDraftCust((c) => ({ ...c, effect: ef.id }))}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left ${
                    draftCust.effect === ef.id
                      ? 'border-orange-500 bg-orange-500/15 text-orange-300'
                      : 'border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {ef.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Fleet Catalog Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Full Fleet Catalogue ({VEHICLE_CATALOG.length})
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
            {[
              { id: 'all', label: 'All Classes' },
              { id: 'car', label: 'Cars' },
              { id: 'train', label: 'Trains' },
              { id: 'bike', label: 'Bikes' },
              { id: 'bus', label: 'Buses' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCat(tab.id as 'all' | VehicleCategory)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  filterCat === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredVehicles.map((v) => {
            const owned = ownedIds.includes(v.id);
            const equipped = activeId === v.id;
            const selected = previewVehicle.id === v.id;
            const vCust = profile?.vehicleCustomizations?.[v.id] || {
              ...DEFAULT_CUSTOMIZATION,
              paint: v.defaultPaint,
            };

            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setPreviewId(v.id)}
                className={`p-4 rounded-2xl border text-left transition-colors bg-white dark:bg-[#0F1522] ${
                  selected
                    ? 'border-orange-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500 dark:text-slate-400 capitalize">{v.category}</span>
                  <span
                    className={
                      equipped
                        ? 'font-semibold text-emerald-400'
                        : owned
                        ? 'font-medium text-slate-400'
                        : 'font-mono text-amber-400'
                    }
                  >
                    {equipped ? 'Equipped' : owned ? 'Owned' : `${v.priceCoins} coins`}
                  </span>
                </div>

                <div className="py-3 flex justify-center">
                  <VehicleArt category={v.category} customization={vCust} className="w-40 h-16" />
                </div>

                <div className="font-display text-xl font-bold text-slate-900 dark:text-white mt-2">
                  {v.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {v.tier} · {v.topSpeedLabel}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
