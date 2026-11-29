import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Gauge,
  OctagonAlert,
  Power,
  PowerOff,
  Volume2,
  Zap,
} from 'lucide-react';

interface ControlDeckProps {
  engineState: 'off' | 'cranking' | 'running';
  ridingMode: 'normal' | 'sport';
  isThrottle: boolean;
  isBraking: boolean;
  isSteerLeft: boolean;
  isSteerRight: boolean;
  centerSlot?: React.ReactNode;
  onStartEngine: () => void;
  onStopEngine: () => void;
  onToggleRidingMode: () => void;
  onThrottleChange: (active: boolean) => void;
  onBrakeChange: (active: boolean) => void;
  onSteerLeftChange: (active: boolean) => void;
  onSteerRightChange: (active: boolean) => void;
  onHorn: () => void;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  engineState,
  ridingMode,
  isThrottle,
  isBraking,
  isSteerLeft,
  isSteerRight,
  centerSlot,
  onStartEngine,
  onStopEngine,
  onToggleRidingMode,
  onThrottleChange,
  onBrakeChange,
  onSteerLeftChange,
  onSteerRightChange,
  onHorn,
}) => {
  const isRunning = engineState === 'running';
  const isCranking = engineState === 'cranking';

  return (
    <div className="pointer-events-none mx-auto flex w-full max-w-6xl items-end justify-between gap-2 px-safe pb-safe">
      {/* LEFT SIDE: Bike Controls (Start / Horn / Stop + Left / Right Steering) */}
      <div className="pointer-events-auto rounded-2xl border border-zinc-800 bg-zinc-950/92 p-2 shadow-2xl sm:rounded-3xl sm:p-2.5">
        {/* Ignition & Horn Mini-Bar */}
        <div className="mb-1.5 grid grid-cols-3 gap-1.5 sm:mb-2">
          <button
            type="button"
            onClick={onStartEngine}
            disabled={isRunning || isCranking}
            className={`touch-control flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 font-display text-[11px] font-bold tracking-wider transition-all duration-150 whitespace-nowrap sm:min-h-[44px] sm:px-2.5 sm:text-xs ${
              isRunning
                ? 'border-orange-500/40 bg-orange-950/40 text-orange-300 opacity-60 cursor-not-allowed'
                : isCranking
                  ? 'border-orange-400 bg-orange-600 text-white scale-[0.98]'
                  : 'border-orange-500 bg-gradient-to-b from-orange-500 to-red-600 text-white shadow-lg shadow-orange-600/25 active:scale-95 hover:brightness-110'
            }`}
          >
            <Power className="h-3.5 w-3.5 shrink-0" />
            <span>{isCranking ? '...' : 'START'}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onHorn();
            }}
            className="touch-control flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-2 py-1.5 font-display text-[11px] font-bold tracking-wider text-zinc-100 transition-all duration-150 active:scale-95 active:border-amber-500 active:bg-zinc-800 hover:bg-zinc-800 whitespace-nowrap sm:min-h-[44px] sm:px-2.5 sm:text-xs"
          >
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>HORN</span>
          </button>

          <button
            type="button"
            onClick={onStopEngine}
            disabled={engineState === 'off'}
            className={`touch-control flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 font-display text-[11px] font-bold tracking-wider transition-all duration-150 whitespace-nowrap sm:min-h-[44px] sm:px-2.5 sm:text-xs ${
              engineState === 'off'
                ? 'border-zinc-800 bg-zinc-900/60 text-zinc-600 cursor-not-allowed'
                : 'border-red-500/80 bg-red-950/70 text-red-200 active:scale-95 active:bg-red-600 active:text-white hover:bg-red-900/80'
            }`}
          >
            <PowerOff className="h-3.5 w-3.5 shrink-0" />
            <span>STOP</span>
          </button>
        </div>

        {/* Left & Right Steering Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-label="Steer Left"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onSteerLeftChange(true);
            }}
            onPointerUp={() => onSteerLeftChange(false)}
            onPointerCancel={() => onSteerLeftChange(false)}
            onLostPointerCapture={() => onSteerLeftChange(false)}
            className={`touch-control flex min-h-[62px] w-[72px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-2 py-1.5 transition-transform duration-100 sm:min-h-[72px] sm:w-[92px] sm:rounded-2xl ${
              isSteerLeft
                ? 'scale-[0.96] border-orange-400 bg-orange-600/35 text-white'
                : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500'
            }`}
          >
            <ChevronLeft className="h-6 w-6 text-orange-400" />
            <span className="font-display text-[10px] font-bold tracking-wider sm:text-[11px]">
              LEFT
            </span>
          </button>

          <button
            type="button"
            aria-label="Steer Right"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onSteerRightChange(true);
            }}
            onPointerUp={() => onSteerRightChange(false)}
            onPointerCancel={() => onSteerRightChange(false)}
            onLostPointerCapture={() => onSteerRightChange(false)}
            className={`touch-control flex min-h-[62px] w-[72px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-2 py-1.5 transition-transform duration-100 sm:min-h-[72px] sm:w-[92px] sm:rounded-2xl ${
              isSteerRight
                ? 'scale-[0.96] border-orange-400 bg-orange-600/35 text-white'
                : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500'
            }`}
          >
            <ChevronRight className="h-6 w-6 text-orange-400" />
            <span className="font-display text-[10px] font-bold tracking-wider sm:text-[11px]">
              RIGHT
            </span>
          </button>
        </div>
      </div>

      {/* BOTTOM CENTER: Optional Quick Bike Switcher (visible on wider landscape screens) */}
      {centerSlot && (
        <div className="pointer-events-auto hidden min-w-0 flex-1 justify-center md:flex">
          {centerSlot}
        </div>
      )}

      {/* RIGHT SIDE: Riding Mode Toggle + Brake & Acceleration Buttons */}
      <div className="pointer-events-auto rounded-2xl border border-zinc-800 bg-zinc-950/92 p-2 shadow-2xl sm:rounded-3xl sm:p-2.5">
        <button
          type="button"
          onClick={onToggleRidingMode}
          aria-label={`Switch riding mode (currently ${ridingMode})`}
          className={`touch-control mb-1.5 flex min-h-[34px] w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1 font-display text-[10px] font-bold tracking-wider uppercase transition-all sm:mb-2 sm:min-h-[38px] sm:text-xs ${
            ridingMode === 'sport'
              ? 'border-orange-500/80 bg-orange-600/20 text-orange-300 shadow-sm shadow-orange-600/20'
              : 'border-sky-500/60 bg-sky-950/40 text-sky-300'
          }`}
        >
          <span className="flex items-center gap-1">
            {ridingMode === 'sport' ? (
              <Zap className="h-3.5 w-3.5 text-orange-400" />
            ) : (
              <Gauge className="h-3.5 w-3.5 text-sky-400" />
            )}
            <span>MODE: {ridingMode}</span>
          </span>
          <span className="text-[9px] text-zinc-400">TAP</span>
        </button>

        <div className="flex items-stretch gap-1.5 sm:gap-2">
          {/* BRAKE Button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onBrakeChange(true);
            }}
            onPointerUp={() => onBrakeChange(false)}
            onPointerCancel={() => onBrakeChange(false)}
            onLostPointerCapture={() => onBrakeChange(false)}
            className={`touch-control relative flex min-h-[82px] w-[76px] flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 px-2 py-2 transition-transform duration-100 sm:min-h-[96px] sm:w-[96px] sm:rounded-2xl ${
              isBraking
                ? 'scale-[0.96] border-red-400 bg-gradient-to-b from-red-600 to-red-800 text-white shadow-[0_0_24px_rgba(239,68,68,0.5)]'
                : 'border-red-600/60 bg-zinc-900 text-red-400 hover:border-red-500 hover:bg-zinc-900/90'
            }`}
          >
            <OctagonAlert className={`h-5 w-5 sm:h-6 sm:w-6 ${isBraking ? 'text-white' : 'text-red-500'}`} />
            <span className="font-display text-[11px] font-bold tracking-wider sm:text-xs">
              BRAKE
            </span>
            <span className={`hidden text-[10px] font-medium sm:block ${isBraking ? 'text-red-100' : 'text-zinc-400'}`}>
              Hold
            </span>
          </button>

          {/* ACCELERATOR Button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onThrottleChange(true);
            }}
            onPointerUp={() => onThrottleChange(false)}
            onPointerCancel={() => onThrottleChange(false)}
            onLostPointerCapture={() => onThrottleChange(false)}
            className={`touch-control relative flex min-h-[82px] w-[88px] flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 px-2 py-2 transition-transform duration-100 sm:min-h-[96px] sm:w-[112px] sm:rounded-2xl ${
              isThrottle
                ? 'scale-[0.96] border-amber-300 bg-gradient-to-b from-orange-500 via-orange-600 to-red-600 text-white shadow-[0_0_28px_rgba(249,115,22,0.55)]'
                : isRunning
                  ? 'border-orange-500/80 bg-zinc-900 text-orange-400 hover:border-orange-400 hover:bg-zinc-900/90'
                  : 'border-zinc-700 bg-zinc-900/80 text-zinc-400'
            }`}
          >
            <Flame className={`h-5 w-5 sm:h-6 sm:w-6 ${isThrottle ? 'text-amber-200' : 'text-orange-500'}`} />
            <span className="font-display text-[11px] font-bold tracking-wider sm:text-xs">
              ACCELERATE
            </span>
            <span className={`hidden text-[10px] font-medium sm:block ${isThrottle ? 'text-amber-100' : 'text-zinc-400'}`}>
              {isRunning ? 'Hold' : 'Start First'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
