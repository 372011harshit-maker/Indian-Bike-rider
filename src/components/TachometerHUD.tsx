import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Fuel, Gauge, Lightbulb, Minus, Wrench } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { BikeModelSpec } from '../data/bikes';

type HudCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

const ICON_SIZE = 48;

function getCornerCoords(corner: HudCorner, vw: number, vh: number): { x: number; y: number } {
  const padX = 14;
  const topY = 56;
  const rightX = Math.max(padX, vw - ICON_SIZE - padX);
  const bottomY = Math.max(topY, vh - ICON_SIZE - 16);

  switch (corner) {
    case 'top-left':
      return { x: padX, y: topY };
    case 'top-right':
      return { x: rightX, y: topY };
    case 'bottom-left':
      return { x: padX, y: bottomY };
    case 'bottom-right':
      return { x: rightX, y: bottomY };
  }
}

interface TachometerHUDProps {
  bike: BikeModelSpec;
  engineState: 'off' | 'cranking' | 'running';
  rpm: number;
  speedKmh: number;
  odometerKm?: number;
  gear?: number;
  fuelPct: number;
  ridingMode: 'normal' | 'sport';
  isThrottle: boolean;
  isBraking: boolean;
  isSteerLeft: boolean;
  isSteerRight: boolean;
  headlightsOn: boolean;
  bikeDamage?: number;
  onRepairBike?: () => void;
}

export const TachometerHUD: React.FC<TachometerHUDProps> = ({
  bike,
  engineState,
  rpm,
  speedKmh,
  odometerKm = 0,
  gear: physicsGear,
  fuelPct,
  ridingMode,
  isThrottle,
  isBraking,
  isSteerLeft,
  isSteerRight,
  headlightsOn,
  bikeDamage = 0,
  onRepairBike,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [corner, setCorner] = useState<HudCorner>(() => {
    try {
      const saved = localStorage.getItem('ibs_hud_corner');
      if (
        saved === 'top-left' ||
        saved === 'top-right' ||
        saved === 'bottom-left' ||
        saved === 'bottom-right'
      ) {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return 'top-left';
  });
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 800,
    h: typeof window !== 'undefined' ? window.innerHeight : 450,
  }));
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const cornerPos = getCornerCoords(corner, viewport.w, viewport.h);
  const activePos = dragPos ?? cornerPos;

  const handleIconPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const origin = getCornerCoords(corner, window.innerWidth, window.innerHeight);
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: origin.x,
        originY: origin.y,
        moved: false,
      };
    },
    [corner],
  );

  const handleIconPointerMove = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) > 6) {
      state.moved = true;
    }
    if (state.moved) {
      const nx = Math.max(10, Math.min(window.innerWidth - ICON_SIZE - 10, state.originX + dx));
      const ny = Math.max(10, Math.min(window.innerHeight - ICON_SIZE - 10, state.originY + dy));
      setDragPos({ x: nx, y: ny });
    }
  }, []);

  const handleIconPointerEnd = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const wasMoved = state.moved;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    dragRef.current = null;
    setDragPos(null);

    if (!wasMoved) {
      setIsMinimized(false);
      return;
    }

    const finalX = Math.max(10, Math.min(window.innerWidth - ICON_SIZE - 10, state.originX + dx));
    const finalY = Math.max(10, Math.min(window.innerHeight - ICON_SIZE - 10, state.originY + dy));
    const cx = finalX + ICON_SIZE / 2;
    const cy = finalY + ICON_SIZE / 2;
    const nextCorner: HudCorner = `${cy < window.innerHeight / 2 ? 'top' : 'bottom'}-${
      cx < window.innerWidth / 2 ? 'left' : 'right'
    }`;
    setCorner(nextCorner);
    try {
      localStorage.setItem('ibs_hud_corner', nextCorner);
    } catch {
      // Ignore storage error
    }
  }, []);

  const { maxRpm, redlineRpm } = bike.acoustics;
  const rpmPct = Math.max(0, Math.min(1, rpm / maxRpm));
  const redlinePct = redlineRpm / maxRpm;
  const isRedline = rpm >= redlineRpm && engineState === 'running';

  // Use live 6-speed gearbox value from physics loop (or speed estimate fallback)
  const gear =
    engineState !== 'running'
      ? 'N'
      : physicsGear !== undefined
        ? physicsGear <= 0
          ? 'N'
          : String(physicsGear)
        : speedKmh < 4
          ? 'N'
          : speedKmh < 42
            ? '1'
            : speedKmh < 82
              ? '2'
              : speedKmh < 128
                ? '3'
                : speedKmh < 178
                  ? '4'
                  : speedKmh < 235
                    ? '5'
                    : '6';

  const statusLabel =
    engineState === 'cranking'
      ? 'Cranking'
      : engineState === 'running'
        ? isRedline
          ? 'Redline'
          : isBraking
            ? 'Braking'
            : isThrottle
              ? 'Revving'
              : 'Idle'
        : 'Engine Off';

  const segments = 24;

  return (
    <>
      <div
        className={`pointer-events-none w-full min-w-0 max-w-[265px] sm:max-w-[340px] md:max-w-[430px] ${
          isRedline && isThrottle && !isMinimized ? 'animate-rev-shake' : ''
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {!isMinimized ? (
            <motion.div
              key="expanded-dashboard"
              initial={{ opacity: 0, scale: 0.84, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.76, y: -10 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'top left' }}
              className="relative rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-2.5 py-1.5 shadow-2xl sm:px-4 sm:py-2.5"
            >
              {/* Top Row: Bike Identity + Indicators + Status + Minimize Button */}
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <h1 className="font-display truncate text-sm font-bold tracking-wide text-zinc-50 sm:text-base md:text-lg">
                    {bike.name}
                  </h1>
                  <p className="truncate text-[10px] text-zinc-400 sm:text-xs">
                    {bike.cc} <span aria-hidden="true">·</span> {bike.engineType}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {/* Left/Right Turn Indicators & Headlight Status */}
                  <div className="flex items-center gap-1 rounded-lg border border-zinc-800/80 bg-zinc-900/80 px-1.5 py-0.5">
                    <ArrowLeft
                      className={`h-3 w-3 transition-colors sm:h-3.5 sm:w-3.5 ${
                        isSteerLeft ? 'animate-pulse text-amber-400' : 'text-zinc-600'
                      }`}
                      aria-label="Left indicator"
                    />
                    <Lightbulb
                      className={`h-3 w-3 transition-colors sm:h-3.5 sm:w-3.5 ${
                        headlightsOn ? 'text-sky-400' : 'text-zinc-600'
                      }`}
                      aria-label="Headlights status"
                    />
                    <ArrowRight
                      className={`h-3 w-3 transition-colors sm:h-3.5 sm:w-3.5 ${
                        isSteerRight ? 'animate-pulse text-amber-400' : 'text-zinc-600'
                      }`}
                      aria-label="Right indicator"
                    />
                  </div>

                  <span
                    className={`font-display text-[11px] font-bold tracking-wider uppercase sm:text-xs ${
                      engineState === 'off'
                        ? 'text-zinc-500'
                        : isRedline || isBraking
                          ? 'text-red-500'
                          : isThrottle
                            ? 'text-orange-400'
                            : 'text-zinc-200'
                    }`}
                  >
                    {statusLabel}
                  </span>

                  {/* Minimize Button (−) */}
                  <button
                    type="button"
                    onClick={() => setIsMinimized(true)}
                    aria-label="Minimize dashboard"
                    title="Minimize dashboard"
                    className="pointer-events-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-900 text-zinc-300 transition-colors hover:border-orange-500/70 hover:bg-zinc-800 hover:text-orange-400 active:scale-90 sm:h-7 sm:w-7"
                  >
                    <Minus className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </button>
                </div>
              </div>

              {/* RPM Segmented Bar */}
              <div
                className="mt-1.5 flex items-end gap-0.5 sm:mt-2 sm:gap-1"
                aria-label={`RPM ${Math.round(rpm)}`}
              >
                {Array.from({ length: segments }).map((_, idx) => {
                  const segThreshold = (idx + 1) / segments;
                  const active = rpmPct >= segThreshold - 0.02;
                  const inRedZone = segThreshold >= redlinePct;

                  let barColor = 'bg-zinc-800';
                  if (active) {
                    if (inRedZone) {
                      barColor = 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.65)]';
                    } else if (segThreshold > 0.55) {
                      barColor = 'bg-orange-500';
                    } else {
                      barColor = 'bg-amber-400';
                    }
                  }

                  return (
                    <div
                      key={idx}
                      className={`flex-1 rounded-sm transition-colors duration-75 ${barColor}`}
                      style={{
                        height: `${8 + Math.round((idx / segments) * 9)}px`,
                      }}
                    />
                  );
                })}
              </div>

              {/* Telemetry Readout Row */}
              <div className="mt-1.5 flex items-baseline justify-between border-t border-zinc-800/80 pt-1.5 sm:mt-2 sm:pt-2">
                <div className="flex items-baseline gap-1">
                  <span className="font-mono-tabular text-base font-bold text-white sm:text-xl md:text-2xl">
                    {Math.round(rpm).toLocaleString()}
                  </span>
                  <span className="text-[10px] font-medium text-zinc-400 sm:text-[11px]">RPM</span>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="text-[11px] font-medium text-zinc-400">GEAR</span>
                  <span
                    className={`font-display text-lg font-bold ${
                      gear === 'N' ? 'text-zinc-400' : 'text-orange-400'
                    }`}
                  >
                    {gear}
                  </span>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="font-mono-tabular text-base font-bold text-white sm:text-xl md:text-2xl">
                    {Math.round(speedKmh)}
                  </span>
                  <span className="text-[10px] font-medium text-zinc-400 sm:text-[11px]">km/h</span>
                </div>
              </div>

              {/* Fuel Gauge & Riding Mode Strip */}
              <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-zinc-800/60 pt-1.5">
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <Fuel
                    className={`h-3.5 w-3.5 shrink-0 ${
                      fuelPct <= 20 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${
                        fuelPct <= 20
                          ? 'bg-red-500'
                          : fuelPct <= 40
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, fuelPct))}%` }}
                    />
                  </div>
                  <span
                    className={`font-mono-tabular text-[10px] font-bold ${
                      fuelPct <= 20 ? 'text-red-400' : 'text-zinc-300'
                    }`}
                  >
                    {Math.round(fuelPct)}%
                  </span>
                  {fuelPct <= 20 && (
                    <span className="rounded bg-red-500/20 px-1 py-0.5 text-[9px] font-bold tracking-wide text-red-400 uppercase">
                      LOW FUEL
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {bikeDamage > 0.04 && (
                    <button
                      type="button"
                      onClick={onRepairBike}
                      aria-label="Repair scratches and dents"
                      title="Repair bike scratches & dents"
                      className="pointer-events-auto flex items-center gap-1 rounded-md border border-amber-500/70 bg-amber-950/60 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 transition-colors hover:border-amber-400 hover:bg-amber-900/70 active:scale-95 sm:text-[10px]"
                    >
                      <Wrench className="h-2.5 w-2.5 text-amber-400" />
                      <span className="font-mono-tabular">{Math.round((1 - bikeDamage) * 100)}%</span>
                      <span>Fix</span>
                    </button>
                  )}
                  <span className="hidden font-mono-tabular text-[10px] font-medium text-zinc-400 sm:inline">
                    {odometerKm.toFixed(1)} km
                  </span>
                  <span
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 font-display text-[9px] font-bold tracking-wider uppercase sm:text-[10px] ${
                      ridingMode === 'sport'
                        ? 'border-orange-500/70 bg-orange-600/25 text-orange-300'
                        : 'border-sky-500/60 bg-sky-950/50 text-sky-300'
                    }`}
                  >
                    {ridingMode}
                  </span>
                </div>
              </div>
            </motion.div>
          ) : (
            <div key="collapsed-placeholder" className="h-0 w-0" aria-hidden="true" />
          )}
        </AnimatePresence>
      </div>

      {/* Draggable Floating Dashboard Icon when Minimized */}
      <AnimatePresence>
        {isMinimized && (
          <motion.button
            key="floating-dashboard-icon"
            type="button"
            aria-label="Open bike dashboard (drag to move corner)"
            title="Tap to open dashboard · Drag to any corner"
            onPointerDown={handleIconPointerDown}
            onPointerMove={handleIconPointerMove}
            onPointerUp={handleIconPointerEnd}
            onPointerCancel={handleIconPointerEnd}
            initial={{
              x: cornerPos.x,
              y: cornerPos.y,
              scale: 0.5,
              opacity: 0,
            }}
            animate={{
              x: activePos.x,
              y: activePos.y,
              scale: dragPos ? 1.08 : 1,
              opacity: 1,
            }}
            exit={{
              scale: 0.5,
              opacity: 0,
              transition: { duration: 0.16 },
            }}
            transition={
              dragPos
                ? { duration: 0 }
                : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
            }
            className="pointer-events-auto fixed top-0 left-0 z-40 flex h-12 w-12 touch-none items-center justify-center rounded-2xl border border-orange-500/75 bg-zinc-950/95 text-orange-400 shadow-2xl shadow-orange-950/40 select-none hover:border-orange-400 hover:text-orange-300"
          >
            <Gauge className="h-6 w-6" />
            <span
              className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ${
                engineState === 'running'
                  ? isRedline
                    ? 'bg-red-500'
                    : 'bg-emerald-400'
                  : engineState === 'cranking'
                    ? 'bg-amber-400'
                    : 'bg-zinc-600'
              }`}
              aria-hidden="true"
            />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
};
