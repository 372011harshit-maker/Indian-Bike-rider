import React, { useEffect, useState } from 'react';
import { CheckCircle2, Droplets, Fuel, Square } from 'lucide-react';
import type { FuelBayMatch } from '../three/IndianCityBuilder';

export const PETROL_PRICE_PER_LITER = 104.21;
export const TANK_CAPACITY_LITERS = 17.0;

interface RefuelOverlayProps {
  fuelPct: number;
  speedKmh: number;
  nearestBay: FuelBayMatch | null;
  isRefueling: boolean;
  refuelTargetPct: number;
  onStartRefuel: (addLiters: number) => void;
  onStopRefuel: () => void;
  onEmergencyRescue: () => void;
}

export const RefuelOverlay: React.FC<RefuelOverlayProps> = ({
  fuelPct,
  speedKmh,
  nearestBay,
  isRefueling,
  refuelTargetPct,
  onStartRefuel,
  onStopRefuel,
  onEmergencyRescue,
}) => {
  const currentLiters = (fuelPct / 100) * TANK_CAPACITY_LITERS;
  const missingLiters = Math.max(0, TANK_CAPACITY_LITERS - currentLiters);
  const [selectedLiters, setSelectedLiters] = useState(5);

  useEffect(() => {
    setSelectedLiters((prev) => {
      if (missingLiters <= 0.1) return 0;
      const clamped = Math.min(missingLiters, Math.max(0.5, prev));
      return Number(clamped.toFixed(1));
    });
  }, [missingLiters]);

  const atBay = Boolean(nearestBay && nearestBay.distance <= 5.4 && speedKmh < 8);
  const strandedEmpty = fuelPct <= 0.1 && speedKmh < 4 && !atBay;

  if (!atBay && !strandedEmpty && !isRefueling) {
    return null;
  }

  if (strandedEmpty) {
    return (
      <div className="pointer-events-auto mx-auto w-full max-w-xs rounded-2xl border border-red-500/70 bg-zinc-950/94 p-3 shadow-2xl">
        <div className="flex items-center gap-2 text-red-400">
          <Fuel className="h-4 w-4 shrink-0" />
          <span className="font-display text-xs font-bold tracking-wider uppercase">
            Out of Petrol
          </span>
        </div>
        <p className="mt-1 text-[11px] text-zinc-300">
          Engine stopped because the tank is empty. Request emergency roadside fuel to reach the nearest Bharat Fuel pump.
        </p>
        <button
          type="button"
          onClick={onEmergencyRescue}
          className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-3 py-1.5 font-display text-xs font-bold text-white shadow-lg transition-transform active:scale-95 hover:brightness-110"
        >
          <Droplets className="h-3.5 w-3.5" />
          <span>Emergency +2.0 L (₹208)</span>
        </button>
      </div>
    );
  }

  const targetLiters = (refuelTargetPct / 100) * TANK_CAPACITY_LITERS;
  const totalCost = Math.round(selectedLiters * PETROL_PRICE_PER_LITER);
  const tankFull = missingLiters < 0.25;

  return (
    <div
      className="pointer-events-auto mx-auto w-full max-w-[300px] rounded-2xl border border-emerald-500/70 bg-zinc-950/94 p-3 shadow-2xl sm:max-w-[330px]"
      role="region"
      aria-label="Petrol Station Refuelling"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
            <Fuel className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-display truncate text-xs font-bold tracking-wide text-white">
              {nearestBay?.stationName ?? 'Bharat Fuel'}
            </p>
            <p className="text-[10px] text-emerald-400">
              Petrol ₹{PETROL_PRICE_PER_LITER.toFixed(2)} / L
            </p>
          </div>
        </div>
        <span className="font-mono-tabular shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-bold text-zinc-100">
          {Math.round(fuelPct)}%
        </span>
      </div>

      {/* Live Tank Level Meter */}
      <div className="mt-2">
        <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-400">
          <span>Tank Level</span>
          <span className="font-mono-tabular text-zinc-200">
            {currentLiters.toFixed(1)} / {TANK_CAPACITY_LITERS.toFixed(0)} L
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className={`h-full rounded-full transition-all duration-150 ${
              fuelPct <= 20 ? 'bg-red-500' : 'bg-gradient-to-r from-amber-400 to-emerald-400'
            }`}
            style={{ width: `${Math.max(2, Math.min(100, fuelPct))}%` }}
          />
        </div>
      </div>

      {isRefueling ? (
        <div className="mt-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-2 text-xs">
            <span className="font-semibold text-emerald-300">
              Refuelling ({currentLiters.toFixed(1)} → {targetLiters.toFixed(1)} L)
            </span>
            <span className="font-mono-tabular font-bold text-white">
              ₹{Math.round(Math.max(0, currentLiters) * PETROL_PRICE_PER_LITER)}
            </span>
          </div>
          <button
            type="button"
            onClick={onStopRefuel}
            className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/70 bg-red-950/70 px-3 py-1.5 font-display text-xs font-bold text-red-200 transition-colors hover:bg-red-900"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>STOP REFUEL</span>
          </button>
        </div>
      ) : tankFull ? (
        <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 py-2 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>Tank Full ({TANK_CAPACITY_LITERS.toFixed(0)} L)</span>
        </div>
      ) : (
        <div className="mt-2.5 flex flex-col gap-2">
          {/* Quick Liters Preset Selector */}
          <div className="grid grid-cols-4 gap-1.5">
            {[2, 5, 10].map((amt) => {
              const clamped = Number(Math.min(amt, missingLiters).toFixed(1));
              const active = Math.abs(selectedLiters - clamped) < 0.2;
              return (
                <button
                  key={amt}
                  type="button"
                  disabled={missingLiters < 0.5}
                  onClick={() => setSelectedLiters(clamped)}
                  className={`min-h-[32px] rounded-lg border text-[11px] font-bold transition-colors ${
                    active
                      ? 'border-orange-500 bg-orange-600/25 text-orange-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  +{amt}L
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedLiters(Number(missingLiters.toFixed(1)))}
              className={`min-h-[32px] rounded-lg border text-[11px] font-bold transition-colors ${
                Math.abs(selectedLiters - missingLiters) < 0.25
                  ? 'border-emerald-500 bg-emerald-600/25 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              FULL
            </button>
          </div>

          {/* Fine Slider */}
          <input
            type="range"
            min={0.5}
            max={Math.max(0.5, Number(missingLiters.toFixed(1)))}
            step={0.5}
            value={Math.min(selectedLiters, missingLiters)}
            onChange={(e) => setSelectedLiters(parseFloat(e.target.value))}
            aria-label="Select petrol liters to fill"
            className="h-1.5 w-full cursor-pointer accent-emerald-500"
          />

          <button
            type="button"
            onClick={() => onStartRefuel(selectedLiters)}
            className="flex min-h-[38px] w-full items-center justify-between rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 px-3 py-1.5 font-display text-xs font-bold text-white shadow-lg transition-transform active:scale-95 hover:brightness-110"
          >
            <span>FILL {selectedLiters.toFixed(1)} L PETROL</span>
            <span className="font-mono-tabular">₹{totalCost}</span>
          </button>
        </div>
      )}
    </div>
  );
};
