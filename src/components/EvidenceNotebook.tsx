import React, { useEffect } from 'react';
import { FolderOpen, Lock, CheckCircle2, X } from 'lucide-react';
import { EXHIBITS } from '../engine/exhibits.js';
import type { Team } from '../../shared/types.js';

interface EvidenceNotebookProps {
  open: boolean;
  onClose: () => void;
  team: Team | null;
}

export function EvidenceNotebook({ open, onClose, team }: EvidenceNotebookProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const clearedRooms = team?.clearedRooms ?? {};

  return (
    <div
      className="drawer-backdrop fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel flex h-full w-full max-w-md flex-col border-l border-amber-500/30 bg-[#12161F] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#1A202C] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-dossier text-lg text-[#F3E8D2]">
                EVIDENCE NOTEBOOK
              </h2>
              <p className="text-xs text-slate-400">
                Clues recovered from cleared exhibits
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-press rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {EXHIBITS.map((ex) => {
            const clearedAt = clearedRooms[ex.id];
            return (
              <div
                key={ex.id}
                className={`rounded-xl border p-4 ${
                  clearedAt
                    ? 'border-amber-500/40 bg-[#F3E8D2]/5'
                    : 'border-slate-800 bg-[#0B0E14] opacity-60'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    {ex.codeName} · {ex.category}
                  </span>
                  {clearedAt ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>SOLVED · LETTER [{ex.letter}]</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500">
                      <Lock className="h-3 w-3" />
                      SEALED
                    </span>
                  )}
                </div>

                {clearedAt ? (
                  <>
                    <div className="font-semibold text-sm text-[#F3E8D2]">
                      {ex.clueTitle}
                    </div>
                    <p className="mt-1 font-mono text-xs leading-relaxed text-emerald-300">
                      {ex.clueDetail}
                    </p>
                  </>
                ) : (
                  <p className="text-xs italic text-slate-500">
                    Debug "{ex.title}" to unseal this evidence item.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
