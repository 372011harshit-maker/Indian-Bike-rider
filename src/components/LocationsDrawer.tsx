import React from 'react';
import { Compass, Fuel, MapPin, Navigation, Store, X } from 'lucide-react';
import type { FastTravelLocation } from '../data/missions';

interface LocationsDrawerProps {
  isOpen: boolean;
  locations: FastTravelLocation[];
  playerPos: { x: number; z: number };
  onTravel: (loc: FastTravelLocation) => void;
  onOpenShowroom: () => void;
  onClose: () => void;
}

export const LocationsDrawer: React.FC<LocationsDrawerProps> = ({
  isOpen,
  locations,
  playerPos,
  onTravel,
  onOpenShowroom,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Open World Landmarks and Fast Travel"
    >
      <div className="flex max-h-[86dvh] w-full max-w-2xl flex-col rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-zinc-700 sm:hidden" />

        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-white sm:text-xl">
              <Compass className="h-5 w-5 text-orange-500" />
              <span>Indian City Map & Fast Travel</span>
            </h2>
            <p className="text-xs text-zinc-400">
              Ride across highways, flyovers, tunnels & countryside — or jump to any landmark
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close locations"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
          {locations.map((loc) => {
            const distM = Math.round(Math.hypot(loc.x - playerPos.x, loc.z - playerPos.z));
            const distLabel =
              distM >= 1000 ? `${(distM / 1000).toFixed(1)} km away` : `${distM} m away`;

            return (
              <div
                key={loc.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {loc.category === 'showroom' ? (
                        <Store className="h-4 w-4 shrink-0 text-orange-400" />
                      ) : loc.category === 'fuel' ? (
                        <Fuel className="h-4 w-4 shrink-0 text-red-400" />
                      ) : (
                        <MapPin className="h-4 w-4 shrink-0 text-sky-400" />
                      )}
                      <h3 className="font-display truncate text-sm font-bold text-white">
                        {loc.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">{loc.subtitle}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-zinc-800 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-zinc-300">
                    {distLabel}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onTravel(loc);
                      onClose();
                    }}
                    className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3 text-xs font-bold text-white transition-colors hover:bg-orange-500"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Ride Here</span>
                  </button>
                  {loc.actionLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenShowroom();
                      }}
                      className="flex min-h-[40px] items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-bold text-zinc-200 hover:border-orange-500"
                    >
                      {loc.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
