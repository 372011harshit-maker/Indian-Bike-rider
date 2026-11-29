import React, { useState } from 'react';
import { Award, CheckCircle2, Target, Trophy, X } from 'lucide-react';
import { formatInr } from '../data/bikes';
import type { AchievementSpec, MissionSpec } from '../data/missions';

interface MissionsDrawerProps {
  isOpen: boolean;
  missions: MissionSpec[];
  achievements: AchievementSpec[];
  progressMap: Record<string, number>;
  completedMissionIds: string[];
  unlockedAchievementIds: string[];
  creditsInr: number;
  onClose: () => void;
}

export const MissionsDrawer: React.FC<MissionsDrawerProps> = ({
  isOpen,
  missions,
  achievements,
  progressMap,
  completedMissionIds,
  unlockedAchievementIds,
  creditsInr,
  onClose,
}) => {
  const [tab, setTab] = useState<'missions' | 'achievements'>('missions');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Missions and Achievements"
    >
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-zinc-700 sm:hidden" />

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3.5 sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-white sm:text-xl">
                Missions & Rewards
              </h2>
              <span className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 font-mono-tabular text-xs font-bold text-emerald-300">
                {formatInr(creditsInr)}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              {completedMissionIds.length}/{missions.length} Missions ·{' '}
              {unlockedAchievementIds.length}/{achievements.length} Achievements
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-zinc-800 bg-zinc-900 p-1">
              <button
                type="button"
                onClick={() => setTab('missions')}
                className={`flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-bold transition-colors ${
                  tab === 'missions'
                    ? 'bg-orange-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                <span>Missions</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('achievements')}
                className={`flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-bold transition-colors ${
                  tab === 'achievements'
                    ? 'bg-amber-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Trophies</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close missions"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-2.5 overflow-y-auto p-4 sm:p-5">
          {tab === 'missions'
            ? missions.map((m) => {
                const done = completedMissionIds.includes(m.id);
                const rawVal = progressMap[m.id] ?? 0;
                const clamped = Math.min(m.targetValue, done ? m.targetValue : rawVal);
                const pct = Math.min(100, Math.round((clamped / m.targetValue) * 100));

                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl border p-3.5 transition-colors ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-950/20'
                        : 'border-zinc-800 bg-zinc-900/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <Target className="h-4 w-4 shrink-0 text-orange-400" />
                          )}
                          <h3 className="font-display truncate text-sm font-bold text-white">
                            {m.title}
                          </h3>
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">{m.description}</p>
                      </div>

                      <span
                        className={`shrink-0 rounded-lg px-2 py-1 font-mono-tabular text-xs font-bold ${
                          done
                            ? 'bg-emerald-600/25 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {done ? 'Claimed' : `+${formatInr(m.rewardInr)}`}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className={`h-full transition-all duration-300 ${
                            done ? 'bg-emerald-500' : 'bg-orange-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-[11px] font-semibold text-zinc-300">
                        {m.targetValue > 5
                          ? `${Math.floor(clamped)} / ${m.targetValue} ${m.unit}`
                          : `${clamped.toFixed(m.unit === 'km' ? 2 : 0)} / ${m.targetValue} ${m.unit}`}
                      </span>
                    </div>
                  </div>
                );
              })
            : achievements.map((a) => {
                const unlocked = unlockedAchievementIds.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                      unlocked
                        ? 'border-amber-500/50 bg-amber-950/20'
                        : 'border-zinc-800 bg-zinc-900/60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          unlocked
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-zinc-800 text-zinc-500'
                        }`}
                      >
                        <Award className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">{a.title}</h3>
                        <p className="mt-0.5 text-xs text-zinc-400">{a.description}</p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1 font-mono-tabular text-xs font-bold ${
                        unlocked
                          ? 'bg-emerald-600/25 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {unlocked ? 'Unlocked' : `+${formatInr(a.rewardInr)}`}
                    </span>
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
};
