import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Lock,
  Paintbrush,
  Search,
  Sparkles,
  Timer,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_BIKE_CUSTOMIZATION,
  formatInr,
  type BikeCategory,
  type BikeCustomization,
  type BikeModelSpec,
  type ExhaustStyle,
  type HeadlightTint,
  type PaintFinish,
} from '../data/bikes';

interface GarageDrawerProps {
  isOpen: boolean;
  bikes: BikeModelSpec[];
  selectedBikeId: string;
  ownedBikeIds: string[];
  creditsInr: number;
  customizations: Record<string, BikeCustomization>;
  testRideBikeId: string | null;
  initialTab?: 'showroom' | 'custom';
  onSelectBike: (bike: BikeModelSpec) => void;
  onBuyBike: (bike: BikeModelSpec) => boolean;
  onStartTestRide: (bike: BikeModelSpec) => void;
  onUpdateCustomization: (
    bikeId: string,
    patch: Partial<BikeCustomization>,
    costInr?: number,
  ) => boolean;
  onClose: () => void;
}

const CATEGORY_FILTERS: { id: 'all' | BikeCategory; label: string }[] = [
  { id: 'all', label: 'All (32)' },
  { id: 'superbike', label: 'Superbikes' },
  { id: 'street', label: 'Street' },
  { id: 'cruiser', label: 'Cruisers' },
  { id: 'commuter', label: 'Commuters' },
];

const PAINT_SWATCHES = [
  { label: 'Crimson Red', hex: '#DC2626' },
  { label: 'KTM Orange', hex: '#F97316' },
  { label: 'KRT Green', hex: '#16A34A' },
  { label: 'Racing Blue', hex: '#1D4ED8' },
  { label: 'Saffron Gold', hex: '#EAB308' },
  { label: 'Stealth Black', hex: '#18181B' },
  { label: 'Pearl White', hex: '#F8FAFC' },
  { label: 'Royal Violet', hex: '#7C3AED' },
];

const RIM_SWATCHES = [
  { label: 'Carbon Black', hex: '#18181B' },
  { label: 'Alloy Silver', hex: '#D4D4D8' },
  { label: 'Brembo Gold', hex: '#D97706' },
  { label: 'Neon Orange', hex: '#F97316' },
  { label: 'Track Red', hex: '#DC2626' },
  { label: 'Acid Green', hex: '#22C55E' },
];

const EXHAUST_OPTIONS: { id: ExhaustStyle; label: string; desc: string }[] = [
  { id: 'stock', label: 'Stock OEM', desc: 'Factory silencer & tone' },
  { id: 'chrome', label: 'Desi Chrome', desc: 'Classic mirror finish' },
  { id: 'titanium', label: 'Titanium GP', desc: '+3% top speed · Crisp bark' },
  { id: 'carbon', label: 'Carbon Akra', desc: '+3% top speed · Deep growl' },
];

const HEADLIGHT_TINTS: { id: HeadlightTint; label: string; swatch: string }[] = [
  { id: 'warm', label: 'Warm Halogen', swatch: '#FDBA74' },
  { id: 'xenon', label: 'Xenon White', swatch: '#F8FAFC' },
  { id: 'ice', label: 'Ice Blue', swatch: '#38BDF8' },
  { id: 'amber', label: 'Rally Amber', swatch: '#F59E0B' },
];

const ENGINE_COSTS: Record<0 | 1 | 2 | 3, number> = { 0: 0, 1: 15000, 2: 34000, 3: 62000 };
const BRAKE_COSTS: Record<0 | 1 | 2, number> = { 0: 0, 1: 12000, 2: 26000 };
const SUSP_COSTS: Record<0 | 1 | 2, number> = { 0: 0, 1: 14000, 2: 28000 };

export const GarageDrawer: React.FC<GarageDrawerProps> = ({
  isOpen,
  bikes,
  selectedBikeId,
  ownedBikeIds,
  creditsInr,
  customizations,
  testRideBikeId,
  initialTab = 'showroom',
  onSelectBike,
  onBuyBike,
  onStartTestRide,
  onUpdateCustomization,
  onClose,
}) => {
  const [tab, setTab] = useState<'showroom' | 'custom'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<'all' | BikeCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setFeedbackMsg(null);
    }
  }, [initialTab, isOpen]);

  const activeBike = useMemo(
    () => bikes.find((b) => b.id === selectedBikeId) ?? bikes[0],
    [bikes, selectedBikeId],
  );

  const activeCustom: BikeCustomization =
    customizations[activeBike.id] ?? DEFAULT_BIKE_CUSTOMIZATION;

  const filteredBikes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bikes.filter((b) => {
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.brand.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.cc.toLowerCase().includes(q)
      );
    });
  }, [bikes, categoryFilter, searchQuery]);

  if (!isOpen) return null;

  const isOwned = (id: string) => ownedBikeIds.includes(id);

  const stageSpeedBonus = [1, 1.07, 1.14, 1.22][activeCustom.engineStage];
  const exhaustBonus =
    activeCustom.exhaustStyle === 'carbon' || activeCustom.exhaustStyle === 'titanium' ? 1.03 : 1;
  const tunedTopSpeed = Math.round(activeBike.topSpeedKmh * stageSpeedBonus * exhaustBonus);
  const tunedHp = Math.round(activeBike.powerHp * stageSpeedBonus * exhaustBonus);

  const handleStageSelect = (
    kind: 'engine' | 'brake' | 'suspension',
    targetStage: number,
    cost: number,
  ) => {
    const currentStage =
      kind === 'engine'
        ? activeCustom.engineStage
        : kind === 'brake'
          ? activeCustom.brakeStage
          : activeCustom.suspensionStage;
    if (targetStage === currentStage) return;

    const patch: Partial<BikeCustomization> =
      kind === 'engine'
        ? { engineStage: targetStage as 0 | 1 | 2 | 3 }
        : kind === 'brake'
          ? { brakeStage: targetStage as 0 | 1 | 2 }
          : { suspensionStage: targetStage as 0 | 1 | 2 };

    // Downgrading / equipping an already paid lower stage is free; higher stage costs delta/price
    const effectiveCost = targetStage <= currentStage ? 0 : cost;
    const ok = onUpdateCustomization(activeBike.id, patch, effectiveCost);
    if (!ok) {
      setFeedbackMsg(`Need ${formatInr(effectiveCost)} — complete missions to earn cash!`);
    } else {
      setFeedbackMsg(
        effectiveCost > 0
          ? `Installed ${kind} Stage ${targetStage} (-${formatInr(effectiveCost)})`
          : `Switched ${kind} to Stage ${targetStage}`,
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bharat Superbike Showroom & Custom Garage"
    >
      <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-zinc-700 sm:hidden" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display truncate text-base font-bold text-white sm:text-xl">
                Bharat Superbike Showroom
              </h2>
              <span className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 font-mono-tabular text-xs font-bold text-emerald-300">
                {formatInr(creditsInr)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              {ownedBikeIds.length}/{bikes.length} bikes owned · Free 90s test rides on locked bikes
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-zinc-800 bg-zinc-900 p-1">
              <button
                type="button"
                onClick={() => setTab('showroom')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                  tab === 'showroom'
                    ? 'bg-orange-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Showroom (32)
              </button>
              <button
                type="button"
                onClick={() => setTab('custom')}
                className={`flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-bold transition-colors ${
                  tab === 'custom'
                    ? 'bg-orange-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>Custom Studio</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close showroom"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {tab === 'showroom' ? (
          <>
            {/* Search & Category Filter */}
            <div className="flex flex-col gap-2 border-b border-zinc-800/80 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search KTM, Hayabusa, Splendor, R1..."
                  className="h-10 w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-3 pl-9 text-xs text-white placeholder-zinc-500 outline-none focus:border-orange-500"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`min-h-[36px] shrink-0 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      categoryFilter === cat.id
                        ? 'border-orange-500 bg-orange-600/20 text-orange-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {feedbackMsg && (
              <div className="mx-4 mt-2.5 rounded-xl border border-amber-500/50 bg-amber-950/60 px-3 py-2 text-xs font-semibold text-amber-200 sm:mx-5">
                {feedbackMsg}
              </div>
            )}

            {/* Bike Grid */}
            <div className="grid grid-cols-1 gap-3 overflow-y-auto p-3.5 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
              {filteredBikes.map((bike) => {
                const owned = isOwned(bike.id);
                const isSelected = bike.id === selectedBikeId;
                const isTesting = bike.id === testRideBikeId;
                const customPaint = customizations[bike.id]?.paintColor ?? bike.primaryColor;

                return (
                  <div
                    key={bike.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'border-orange-500 bg-zinc-900 shadow-lg shadow-orange-500/15'
                        : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-900">
                      <img
                        src={bike.imageUrl}
                        alt={bike.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />

                      {/* Color & Lock Badges */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/60 shadow"
                          style={{ backgroundColor: customPaint }}
                        />
                        <span className="rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-200">
                          {bike.category}
                        </span>
                      </div>

                      <div className="absolute top-2.5 right-2.5">
                        {owned ? (
                          isSelected ? (
                            <span className="flex items-center gap-1 rounded-md bg-orange-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              <Check className="h-3 w-3" /> Active
                            </span>
                          ) : (
                            <span className="rounded-md bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                              Owned
                            </span>
                          )
                        ) : isTesting ? (
                          <span className="rounded-md bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            Testing
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 rounded-md bg-zinc-900/90 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            <Lock className="h-3 w-3" /> {formatInr(bike.priceInr)}
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-2.5 left-3 right-3">
                        <h3 className="font-display truncate text-sm font-bold text-white">
                          {bike.name}
                        </h3>
                        <p className="truncate text-[11px] text-zinc-300">{bike.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                      <div>
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-200">
                          <span>
                            {bike.cc} · {bike.powerHp} HP
                          </span>
                          <span className="font-mono-tabular text-orange-400">
                            {bike.topSpeedKmh} km/h
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                          {bike.acoustics.soundLabel}
                        </p>
                      </div>

                      {owned ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBike(bike);
                              onClose();
                            }}
                            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                              isSelected
                                ? 'bg-orange-600 text-white'
                                : 'bg-zinc-800 text-white hover:bg-orange-600'
                            }`}
                          >
                            {isSelected ? 'Continue Ride' : 'Ride Bike'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBike(bike);
                              setTab('custom');
                            }}
                            aria-label={`Customize ${bike.name}`}
                            className="flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800/80 text-zinc-200 hover:border-orange-500 hover:text-orange-400"
                          >
                            <Wrench className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const bought = onBuyBike(bike);
                              if (!bought) {
                                setFeedbackMsg(
                                  `Need ${formatInr(bike.priceInr)} to buy ${bike.name}. Try a Free Test Ride or earn cash from Missions!`,
                                );
                              } else {
                                setFeedbackMsg(`Purchased ${bike.name}! Added to your garage.`);
                              }
                            }}
                            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl px-2.5 text-xs font-bold transition-colors ${
                              creditsInr >= bike.priceInr
                                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                                : 'border border-zinc-700 bg-zinc-800/90 text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            <Coins className="h-3.5 w-3.5" />
                            <span>Buy</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onStartTestRide(bike);
                              onClose();
                            }}
                            className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl border border-sky-500/50 bg-sky-950/60 px-2.5 text-xs font-bold text-sky-300 transition-colors hover:bg-sky-900/70"
                          >
                            <Timer className="h-3.5 w-3.5" />
                            <span>Test 90s</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* CUSTOM STUDIO TAB */
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {feedbackMsg && (
              <div className="mb-3 rounded-xl border border-orange-500/50 bg-orange-950/60 px-3 py-2 text-xs font-semibold text-orange-200">
                {feedbackMsg}
              </div>
            )}

            {/* Active Bike Banner */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3.5">
              <div className="flex items-center gap-3">
                <img
                  src={activeBike.imageUrl}
                  alt={activeBike.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-20 rounded-xl object-cover border border-zinc-700"
                />
                <div>
                  <h3 className="font-display text-sm font-bold text-white sm:text-base">
                    {activeBike.name}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {activeBike.cc} · {activeBike.engineType}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-right">
                <div>
                  <span className="block text-[10px] uppercase text-zinc-400">Tuned Power</span>
                  <span className="font-mono-tabular text-sm font-bold text-emerald-400">
                    {tunedHp} HP
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-zinc-400">Top Speed</span>
                  <span className="font-mono-tabular text-sm font-bold text-orange-400">
                    {tunedTopSpeed} km/h
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Body Paint & Finish */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200">
                    <Paintbrush className="h-3.5 w-3.5 text-orange-400" /> Body Paint (Free)
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateCustomization(activeBike.id, { paintColor: null })}
                    className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:border-orange-500"
                  >
                    Factory Default
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PAINT_SWATCHES.map((sw) => {
                    const selected = activeCustom.paintColor === sw.hex;
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        aria-label={`Paint ${sw.label}`}
                        onClick={() => onUpdateCustomization(activeBike.id, { paintColor: sw.hex })}
                        className={`h-9 w-9 rounded-xl border-2 transition-transform active:scale-95 ${
                          selected ? 'scale-110 border-white ring-2 ring-orange-500' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>

                <p className="mt-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Paint Finish
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['metallic', 'gloss', 'matte'] as PaintFinish[]).map((finish) => (
                    <button
                      key={finish}
                      type="button"
                      onClick={() => onUpdateCustomization(activeBike.id, { paintFinish: finish })}
                      className={`min-h-[38px] rounded-xl border text-xs font-bold capitalize transition-colors ${
                        activeCustom.paintFinish === finish
                          ? 'border-orange-500 bg-orange-600/20 text-orange-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {finish}
                    </button>
                  ))}
                </div>
              </div>

              {/* Alloy Rims & Headlight */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200">
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" /> Alloy Rims & Headlight
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateCustomization(activeBike.id, { rimColor: null })}
                    className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:border-orange-500"
                  >
                    Factory Rims
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {RIM_SWATCHES.map((sw) => {
                    const selected = activeCustom.rimColor === sw.hex;
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        aria-label={`Rim color ${sw.label}`}
                        onClick={() => onUpdateCustomization(activeBike.id, { rimColor: sw.hex })}
                        className={`h-9 w-9 rounded-xl border-2 transition-transform active:scale-95 ${
                          selected ? 'scale-110 border-white ring-2 ring-sky-500' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>

                <p className="mt-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Headlight Beam Tint
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {HEADLIGHT_TINTS.map((tint) => (
                    <button
                      key={tint.id}
                      type="button"
                      onClick={() =>
                        onUpdateCustomization(activeBike.id, { headlightTint: tint.id })
                      }
                      className={`flex min-h-[38px] items-center gap-2 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                        activeCustom.headlightTint === tint.id
                          ? 'border-sky-500 bg-sky-950/60 text-sky-200'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                        style={{ backgroundColor: tint.swatch }}
                      />
                      <span className="truncate">{tint.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Exhaust Acoustic & Style */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Exhaust System (Free Custom Sound)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {EXHAUST_OPTIONS.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => onUpdateCustomization(activeBike.id, { exhaustStyle: ex.id })}
                      className={`flex min-h-[52px] flex-col justify-center rounded-xl border px-3 py-1.5 text-left transition-colors ${
                        activeCustom.exhaustStyle === ex.id
                          ? 'border-orange-500 bg-orange-600/20 text-white'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span className="text-xs font-bold">{ex.label}</span>
                      <span className="text-[10px] text-zinc-400">{ex.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Performance Tuning Stages */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Performance Tuning Kits
                </p>

                <div className="space-y-2.5">
                  {/* Engine Stage */}
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-zinc-300">
                      <span>Engine ECU & Turbo Tune</span>
                      <span className="font-semibold text-orange-400">
                        +{[0, 7, 14, 22][activeCustom.engineStage]}% Power
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([0, 1, 2, 3] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStageSelect('engine', st, ENGINE_COSTS[st])}
                          className={`min-h-[38px] rounded-xl border px-1.5 text-[11px] font-bold transition-colors ${
                            activeCustom.engineStage === st
                              ? 'border-orange-500 bg-orange-600 text-white'
                              : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          {st === 0 ? 'Stock' : `Stg ${st}`}
                          {st > activeCustom.engineStage && (
                            <span className="block text-[9px] text-amber-300">
                              {formatInr(ENGINE_COSTS[st])}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Brake Stage */}
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-zinc-300">
                      <span>Brembo Braking Upgrade</span>
                      <span className="font-semibold text-sky-400">
                        +{[0, 20, 40][activeCustom.brakeStage]}% Bite
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([0, 1, 2] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStageSelect('brake', st, BRAKE_COSTS[st])}
                          className={`min-h-[38px] rounded-xl border px-1.5 text-[11px] font-bold transition-colors ${
                            activeCustom.brakeStage === st
                              ? 'border-sky-500 bg-sky-600 text-white'
                              : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          {st === 0 ? 'Stock' : `Stage ${st}`}
                          {st > activeCustom.brakeStage && (
                            <span className="block text-[9px] text-amber-300">
                              {formatInr(BRAKE_COSTS[st])}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Suspension Stage */}
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-zinc-300">
                      <span>USD Pro Suspension</span>
                      <span className="font-semibold text-emerald-400">
                        +{[0, 7, 14][activeCustom.suspensionStage]}% Grip
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([0, 1, 2] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStageSelect('suspension', st, SUSP_COSTS[st])}
                          className={`min-h-[38px] rounded-xl border px-1.5 text-[11px] font-bold transition-colors ${
                            activeCustom.suspensionStage === st
                              ? 'border-emerald-500 bg-emerald-600 text-white'
                              : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          {st === 0 ? 'Stock' : `Stage ${st}`}
                          {st > activeCustom.suspensionStage && (
                            <span className="block text-[9px] text-amber-300">
                              {formatInr(SUSP_COSTS[st])}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
