import React from 'react';
import { Lock, Search } from 'lucide-react';
import { EXHIBITS } from '../engine/exhibits.js';
import type { RoomId, Team } from '../../shared/types.js';

interface RedStringTrackerProps {
  team: Team | null;
  activeRoom: RoomId;
  onSelectRoom: (roomId: RoomId) => void;
}

export function RedStringTracker({
  team,
  activeRoom,
  onSelectRoom,
}: RedStringTrackerProps) {
  const clearedMap = team?.clearedRooms ?? {};
  const highestUnlocked = Math.min(5, Object.keys(clearedMap).length + 1);

  return (
    <div className="flex items-center gap-1 overflow-x-auto py-1">
      {EXHIBITS.map((ex, index) => {
        const isCleared = Boolean(clearedMap[ex.id]);
        const isUnlocked = ex.id <= highestUnlocked || Boolean(team?.finishedAt);
        const isActive = activeRoom === ex.id;

        return (
          <React.Fragment key={ex.id}>
            <button
              type="button"
              disabled={!isUnlocked}
              onClick={() => isUnlocked && onSelectRoom(ex.id)}
              className={`btn-press group relative flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left shrink-0 ${
                isActive
                  ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_16px_rgba(245,158,11,0.18)]'
                  : isCleared
                  ? 'border-emerald-500/40 bg-emerald-950/30 hover:border-emerald-400'
                  : isUnlocked
                  ? 'border-slate-700 bg-[#141923] hover:border-slate-500'
                  : 'border-slate-800/80 bg-[#0E1219] opacity-55 cursor-not-allowed'
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                  isCleared
                    ? 'bg-emerald-500 text-slate-950'
                    : isActive
                    ? 'bg-amber-500 text-slate-950'
                    : isUnlocked
                    ? 'bg-slate-700 text-slate-200'
                    : 'bg-slate-800 text-slate-500'
                }`}
              >
                {isCleared ? (
                  ex.letter
                ) : isUnlocked ? (
                  <Search className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
              </span>
              <div className="leading-tight">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Exhibit {ex.label}
                </div>
                <div className="text-[11px] font-semibold text-slate-100 whitespace-nowrap">
                  {ex.title.replace('The ', '')}
                </div>
              </div>
            </button>
            {index < EXHIBITS.length - 1 && (
              <div
                className={`h-[2px] w-4 shrink-0 transition-colors ${
                  isCleared ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]' : 'bg-slate-800'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
