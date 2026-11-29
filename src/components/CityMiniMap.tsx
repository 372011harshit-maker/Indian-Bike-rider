import React, { useEffect, useRef } from 'react';
import { Navigation } from 'lucide-react';
import type { TrafficBlip } from '../three/IndianCityBuilder';

export interface MiniMapSnapshot {
  x: number;
  z: number;
  heading: number;
  zoneName: string;
  traffic: TrafficBlip[];
}

interface CityMiniMapProps {
  snapshot: MiniMapSnapshot;
  lowFuel?: boolean;
  onOpenLocations?: () => void;
}

const MAP_WORLD_HALF = 760;

export const CityMiniMap: React.FC<CityMiniMapProps> = ({
  snapshot,
  lowFuel = false,
  onOpenLocations,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const scale = size / (MAP_WORLD_HALF * 2);
    const toPx = (wx: number) => (wx + MAP_WORLD_HALF) * scale;
    const toPy = (wz: number) => (wz + MAP_WORLD_HALF) * scale;

    ctx.clearRect(0, 0, size, size);

    // Countryside outer background & urban core
    ctx.fillStyle = '#0c1a12';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(toPx(-265), toPy(-265), 530 * scale, 530 * scale);

    // Central Park
    ctx.fillStyle = '#14532d';
    ctx.fillRect(toPx(-104), toPy(22), 80 * scale, 82 * scale);

    // River Canal (x = 156..194)
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(toPx(156), 0, 38 * scale, size);

    // Railway Line (x = -295)
    ctx.fillStyle = '#64748b';
    ctx.fillRect(toPx(-298), 0, 6 * scale, size);

    // Expanded Road Network
    ctx.fillStyle = '#3f3f46';
    // East-West Express Highway & Rings
    ctx.fillRect(toPx(-760), toPy(-10), 1520 * scale, 20 * scale);
    ctx.fillRect(toPx(-566), toPy(-127), 1132 * scale, 14 * scale);
    ctx.fillRect(toPx(-566), toPy(113), 1132 * scale, 14 * scale);
    ctx.fillRect(toPx(-566), toPy(-246), 1132 * scale, 12 * scale);
    ctx.fillRect(toPx(-566), toPy(234), 1132 * scale, 12 * scale);
    ctx.fillRect(toPx(-566), toPy(-365), 1132 * scale, 11 * scale);
    ctx.fillRect(toPx(-566), toPy(355), 1132 * scale, 11 * scale);
    ctx.fillRect(toPx(-566), toPy(-565), 1132 * scale, 11 * scale);
    ctx.fillRect(toPx(-566), toPy(555), 1132 * scale, 11 * scale);

    // North-South Avenues
    ctx.fillRect(toPx(-8), toPy(-760), 16 * scale, 1520 * scale);
    ctx.fillRect(toPx(-127), toPy(-566), 14 * scale, 1132 * scale);
    ctx.fillRect(toPx(113), toPy(-566), 14 * scale, 1132 * scale);
    ctx.fillRect(toPx(-246), toPy(-566), 12 * scale, 1132 * scale);
    ctx.fillRect(toPx(234), toPy(-566), 12 * scale, 1132 * scale);
    ctx.fillRect(toPx(-365), toPy(-566), 11 * scale, 1132 * scale);
    ctx.fillRect(toPx(355), toPy(-566), 11 * scale, 1132 * scale);
    ctx.fillRect(toPx(-565), toPy(-566), 11 * scale, 1132 * scale);
    ctx.fillRect(toPx(555), toPy(-566), 11 * scale, 1132 * scale);

    // Fixed & Extended Elevated Flyover (z = -56, x = -202..314) & Tunnels
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(toPx(-202), toPy(-61), 516 * scale, 10 * scale);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(toPx(-14), toPy(272), 28 * scale, 46 * scale);
    ctx.fillRect(toPx(-483), toPy(-14), 46 * scale, 28 * scale);

    // Landmarks
    const markers: { x: number; z: number; color: string; label: string; isFuel?: boolean }[] = [
      { x: 24, z: -26, color: '#f97316', label: 'S' },
      { x: -46, z: 23, color: '#ef4444', label: 'F', isFuel: true },
      { x: 286, z: 23, color: '#ef4444', label: 'F', isFuel: true },
      { x: 46, z: 24, color: '#f59e0b', label: 'D' },
      { x: 175, z: 0, color: '#fb923c', label: 'B' },
      { x: -178, z: -76, color: '#a855f7', label: 'M' },
      { x: -178, z: 64, color: '#f43f5e', label: 'H' },
      { x: 64, z: 175, color: '#eab308', label: 'C' },
      { x: 64, z: -175, color: '#fbbf24', label: 'P' },
      { x: -64, z: -175, color: '#0ea5e9', label: 'T' },
      { x: 0, z: 295, color: '#14b8a6', label: 'U' },
      { x: -460, z: 0, color: '#14b8a6', label: 'U' },
      { x: -306, z: -34, color: '#38bdf8', label: 'R' },
    ];
    for (const m of markers) {
      const mx = toPx(m.x);
      const my = toPy(m.z);
      if (lowFuel && m.isFuel) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, 5.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx, my, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 5.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.label, mx, my + 0.4);
    }

    // Moving Traffic Blips
    for (let i = 0; i < snapshot.traffic.length; i++) {
      const t = snapshot.traffic[i];
      ctx.fillStyle =
        t.kind === 'auto'
          ? '#4ade80'
          : t.kind === 'bus' || t.kind === 'truck'
            ? '#fde047'
            : '#a1a1aa';
      ctx.fillRect(toPx(t.x) - 1.1, toPy(t.z) - 1.1, 2.2, 2.2);
    }

    // Player Bike Arrow
    const px = toPx(snapshot.x);
    const py = toPy(snapshot.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-snapshot.heading);

    // Subtle vision cone
    ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -7);
    ctx.lineTo(14, 7);
    ctx.closePath();
    ctx.fill();

    // Directional Arrow
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4.5, -4.2);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [snapshot, lowFuel]);

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={onOpenLocations}
        aria-label="Open city landmarks and fast travel map"
        className="group overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/92 p-1.5 text-left shadow-2xl transition-colors hover:border-orange-500/70"
      >
        <canvas
          ref={canvasRef}
          width={116}
          height={116}
          className="block h-[82px] w-[82px] rounded-xl border border-zinc-800/80 md:h-[112px] md:w-[112px]"
          aria-label="City mini-map showing bike position"
        />
        <div className="mt-1 flex items-center justify-between gap-1 px-1">
          <Navigation className="h-3 w-3 shrink-0 text-orange-500" />
          <span className="truncate text-[10px] font-semibold tracking-wide text-zinc-200 group-hover:text-orange-300">
            {snapshot.zoneName}
          </span>
        </div>
      </button>
    </div>
  );
};
