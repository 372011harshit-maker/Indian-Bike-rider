import React from 'react';
import {
  Camera,
  Clock,
  CloudFog,
  CloudRain,
  Moon,
  Sliders,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Users,
  X,
} from 'lucide-react';
import type { TimeOfDay, WeatherMode } from '../three/IndianCityBuilder';
import type { GraphicsQuality } from './BikeViewport3D';

interface SettingsDrawerProps {
  isOpen: boolean;
  graphicsQuality: GraphicsQuality;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  autoDayNight: boolean;
  showPassenger: boolean;
  autoFollowCamera: boolean;
  cameraDistance: number;
  cameraHeight: number;
  onChangeGraphics: (q: GraphicsQuality) => void;
  onChangeWeather: (w: WeatherMode) => void;
  onChangeTimeOfDay: (t: TimeOfDay) => void;
  onToggleAutoDayNight: () => void;
  onToggleShowPassenger: () => void;
  onToggleAutoFollow: () => void;
  onChangeCameraDistance: (d: number) => void;
  onChangeCameraHeight: (h: number) => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string; sub: string }[] = [
  { id: 'ultra', label: 'Ultra', sub: '2048px Shadows · Full Rain' },
  { id: 'high', label: 'High', sub: '1024px Shadows · Smooth FPS' },
  { id: 'medium', label: 'Medium', sub: 'Balanced Android Mode' },
  { id: 'low', label: 'Low', sub: 'Max FPS · Battery Saver' },
];

const WEATHER_OPTIONS: { id: WeatherMode; label: string; icon: React.ReactNode }[] = [
  { id: 'clear', label: 'Clear Sky', icon: <Sun className="h-4 w-4 text-amber-400" /> },
  { id: 'rain', label: 'Rain + Wet Roads', icon: <CloudRain className="h-4 w-4 text-sky-400" /> },
  { id: 'fog', label: 'Foggy Mist', icon: <CloudFog className="h-4 w-4 text-zinc-300" /> },
];

const TIME_OPTIONS: { id: TimeOfDay; label: string; icon: React.ReactNode }[] = [
  { id: 'sunrise', label: 'Sunrise', icon: <Sunrise className="h-4 w-4 text-amber-300" /> },
  { id: 'day', label: 'Day', icon: <Sun className="h-4 w-4 text-yellow-400" /> },
  { id: 'sunset', label: 'Sunset', icon: <Sunset className="h-4 w-4 text-orange-500" /> },
  { id: 'night', label: 'Night', icon: <Moon className="h-4 w-4 text-sky-400" /> },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  graphicsQuality,
  weather,
  timeOfDay,
  autoDayNight,
  showPassenger,
  autoFollowCamera,
  cameraDistance,
  cameraHeight,
  onChangeGraphics,
  onChangeWeather,
  onChangeTimeOfDay,
  onToggleAutoDayNight,
  onToggleShowPassenger,
  onToggleAutoFollow,
  onChangeCameraDistance,
  onChangeCameraHeight,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Simulator Settings"
    >
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-zinc-700 sm:hidden" />

        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-orange-500" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Simulator Settings</h2>
              <p className="text-xs text-zinc-400">
                Graphics quality, weather, time cycle &amp; follow camera
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto p-4 sm:p-5">
          {/* Graphics Quality */}
          <section>
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-orange-400" />
              <h3 className="font-display text-xs font-bold tracking-wider text-zinc-300 uppercase">
                Graphics Quality
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {QUALITY_OPTIONS.map((q) => {
                const active = q.id === graphicsQuality;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onChangeGraphics(q.id)}
                    className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all ${
                      active
                        ? 'border-orange-500 bg-orange-600/20 text-white shadow-md shadow-orange-500/10'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <span className="font-display text-xs font-bold">{q.label}</span>
                    <span className="mt-0.5 text-[10px] text-zinc-400">{q.sub}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Weather & Atmosphere */}
          <section>
            <h3 className="mb-2 font-display text-xs font-bold tracking-wider text-zinc-300 uppercase">
              Weather &amp; Road Conditions
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {WEATHER_OPTIONS.map((w) => {
                const active = w.id === weather;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onChangeWeather(w.id)}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-orange-500 bg-orange-600/20 text-white'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {w.icon}
                    <span>{w.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Time of Day & Auto Cycle */}
          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-bold tracking-wider text-zinc-300 uppercase">
                Time of Day
              </h3>
              <button
                type="button"
                onClick={onToggleAutoDayNight}
                aria-pressed={autoDayNight}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  autoDayNight
                    ? 'border-orange-500 bg-orange-600/25 text-orange-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Auto Cycle: {autoDayNight ? 'ON' : 'OFF'}</span>
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {TIME_OPTIONS.map((t) => {
                const active = t.id === timeOfDay;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeTimeOfDay(t.id)}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-orange-500 bg-orange-600/20 text-white'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Rider & Pillion Passenger */}
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-orange-400" />
                <div>
                  <h3 className="font-display text-xs font-bold tracking-wider text-zinc-100 uppercase">
                    Pillion Passenger
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Show animated 3D rear seat passenger holding onto the rider
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleShowPassenger}
                aria-pressed={showPassenger}
                className={`min-h-[38px] min-w-[68px] rounded-xl border px-3 py-1.5 font-display text-xs font-bold transition-colors ${
                  showPassenger
                    ? 'border-orange-500 bg-orange-600 text-white'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                }`}
              >
                {showPassenger ? 'ON' : 'OFF'}
              </button>
            </div>
          </section>

          {/* Automatic Rotating Follow Camera */}
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-orange-400" />
                <div>
                  <h3 className="font-display text-xs font-bold tracking-wider text-zinc-100 uppercase">
                    Auto-Rotating Follow Camera
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Camera smoothly rotates left &amp; right with the bike&apos;s direction
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleAutoFollow}
                aria-pressed={autoFollowCamera}
                className={`min-h-[38px] min-w-[68px] rounded-xl border px-3 py-1.5 font-display text-xs font-bold transition-colors ${
                  autoFollowCamera
                    ? 'border-orange-500 bg-orange-600 text-white'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                }`}
              >
                {autoFollowCamera ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">Camera Distance</span>
                  <span className="font-mono-tabular font-bold text-orange-400">
                    {cameraDistance.toFixed(1)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={3.5}
                  max={8.0}
                  step={0.1}
                  value={cameraDistance}
                  onChange={(e) => onChangeCameraDistance(parseFloat(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-orange-500"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">Camera Height</span>
                  <span className="font-mono-tabular font-bold text-orange-400">
                    {cameraHeight.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={1.2}
                  max={3.2}
                  step={0.05}
                  value={cameraHeight}
                  onChange={(e) => onChangeCameraHeight(parseFloat(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-orange-500"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
