import React, { useEffect, useState } from 'react';
import { Coins, KeyRound, Lock, Sparkles, Unlock, X, Crosshair } from 'lucide-react';
import type { ExhibitDefinition } from '../engine/exhibits.js';
import type { HintTier, RoomId, Team } from '../../shared/types.js';

interface HintLabDrawerProps {
  open: boolean;
  onClose: () => void;
  exhibit: ExhibitDefinition;
  team: Team | null;
  requireMentorPin: boolean;
  onUnlockHint: (roomId: RoomId, tier: HintTier, mentorPin?: string) => Promise<void>;
  onJumpToFile: (filename: string) => void;
}

export function HintLabDrawer({
  open,
  onClose,
  exhibit,
  team,
  requireMentorPin,
  onUnlockHint,
  onJumpToFile,
}: HintLabDrawerProps) {
  const [pinInput, setPinInput] = useState('');
  const [loadingTier, setLoadingTier] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const tokensLeft = team?.hintTokens ?? 3;
  const unlockedMap = team?.hintsUnlocked ?? {};
  const currentActiveRoom = Math.min(5, Object.keys(team?.clearedRooms ?? {}).length + 1);
  const isCurrentExhibit = exhibit.id === currentActiveRoom && !team?.clearedRooms[exhibit.id];

  const handleUnlock = async (tier: HintTier) => {
    setError(null);
    setLoadingTier(tier);
    try {
      await onUnlockHint(exhibit.id, tier, pinInput);
      setPinInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock hint.');
    } finally {
      setLoadingTier(null);
    }
  };

  return (
    <div
      className="drawer-backdrop fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#0E131D] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#141923] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <h2 className="font-dossier text-lg text-amber-300">
                FORENSIC HINT LAB
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              {exhibit.codeName} · {exhibit.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-press rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Token Wallet */}
        <div className="border-b border-slate-800 bg-[#0B0E14] px-5 py-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Remaining Clue Tokens
            </span>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-bold ${
                    idx < tokensLeft
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.25)]'
                      : 'border-slate-800 bg-slate-900 text-slate-600'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" />
                </span>
              ))}
              <span
                className={`ml-1 font-mono text-sm font-bold ${
                  tokensLeft < 0 ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {tokensLeft}/3
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Rule 3.2 &amp; 3.6: Hints apply only to your current exhibit. Tokens cannot be earned back.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {team?.disqualified && (
            <div className="rounded-xl border border-red-500 bg-red-950/60 p-3 text-xs text-red-200">
              <strong>DISQUALIFIED:</strong> Your squad has been disqualified under the No-AI Rule.
            </div>
          )}
          {requireMentorPin && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-3">
              <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-amber-300">
                <KeyRound className="h-3.5 w-3.5" />
                Mentor PIN Required for Paid Hints
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Ask an IEEE Hint Mentor for PIN..."
                className="w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/50 bg-red-950/40 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {exhibit.hints.map((hint) => {
            const unlocked = Boolean(unlockedMap[`${exhibit.id}:${hint.tier}`]);
            const canAfford = tokensLeft >= hint.cost;

            return (
              <div
                key={hint.tier}
                className={`rounded-xl border p-4 transition-colors ${
                  unlocked
                    ? 'border-emerald-500/40 bg-emerald-950/20'
                    : 'border-slate-800 bg-[#141923]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {unlocked ? (
                      <Unlock className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Lock className="h-4 w-4 text-amber-400" />
                    )}
                    <span className="font-mono text-xs font-bold text-slate-100">
                      {hint.title}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      hint.cost === 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {hint.cost === 0 ? 'FREE' : `${hint.cost} TOKEN${hint.cost > 1 ? 'S' : ''}`}
                  </span>
                </div>

                {unlocked ? (
                  <div className="space-y-2.5">
                    <p className="text-xs leading-relaxed text-slate-200">
                      {hint.content}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {hint.targetFile && (
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToFile(hint.targetFile!);
                            onClose();
                          }}
                          className="btn-press inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                        >
                          <Crosshair className="h-3 w-3" />
                          Open {hint.targetFile}
                          {hint.targetLine ? ` (Line ${hint.targetLine})` : ''}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-400">
                      {hint.tier === 0
                        ? 'Forensics: points to the area of the code where the bug is.'
                        : hint.tier === 1
                        ? 'Witness: explains why the bug happens.'
                        : 'Tip-off: gives the exact line and the fix.'}
                    </p>
                    <button
                      type="button"
                      disabled={
                        !canAfford ||
                        loadingTier === hint.tier ||
                        !team ||
                        !isCurrentExhibit ||
                        Boolean(team?.disqualified)
                      }
                      onClick={() => handleUnlock(hint.tier)}
                      className="btn-press w-full rounded-lg border border-amber-500/50 bg-amber-500/15 py-2 font-mono text-xs font-bold text-amber-300 hover:bg-amber-500 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {loadingTier === hint.tier
                        ? 'DECRYPTING...'
                        : !team
                        ? 'LOGIN REQUIRED'
                        : team.disqualified
                        ? 'SQUAD DISQUALIFIED'
                        : !isCurrentExhibit
                        ? 'ONLY AVAILABLE ON CURRENT EXHIBIT'
                        : !canAfford
                        ? 'INSUFFICIENT CLUE TOKENS'
                        : hint.cost === 0
                        ? 'USE FORENSICS (FREE)'
                        : `SPEND ${hint.cost} CLUE TOKEN${hint.cost > 1 ? 'S' : ''}`}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
