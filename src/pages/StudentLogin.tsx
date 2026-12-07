import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, ShieldAlert, Users } from 'lucide-react';
import { useEvent } from '../services/syncClient.js';
import { preloadRulesPage, preloadWorkbench } from '../App.js';

export function StudentLogin() {
  const navigate = useNavigate();
  const { registerTeam, currentTeam, logoutTeam } = useEvent();

  const [teamName, setTeamName] = useState('');
  const [secretCode, setSecretCode] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [member1, setMember1] = useState('');
  const [member2, setMember2] = useState('');
  const [member3, setMember3] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await registerTeam({
        name: teamName,
        secretCode,
        members: [member1, member2, member3].filter(Boolean),
      });
      document.documentElement.requestFullscreen?.().catch(() => {});
      preloadRulesPage();
      preloadWorkbench();
      navigate('/rules');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check in squad.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="corkboard-grid page-enter flex min-h-[calc(100vh-66px)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-[#141923] p-7 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-dossier text-2xl text-[#F3E8D2]">
                DETECTIVE SQUAD LOGIN
              </h1>
              <p className="text-xs text-slate-400">
                Enter your team name & team secret code to access the Rules & Case
              </p>
            </div>
          </div>
          <span className="stamp-sealed px-2 py-0.5 text-[10px]">
            VERIFIED
          </span>
        </div>

        {currentTeam ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-emerald-400">
                  ACTIVE SQUAD SESSION
                </span>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                  {currentTeam.code}
                </span>
              </div>
              <div className="mt-1 text-lg font-bold text-white">
                {currentTeam.name}
              </div>
              <div className="mt-1 text-xs text-slate-300">
                Detectives: {currentTeam.members.join(', ')}
              </div>
            </div>

            <button
              type="button"
              onMouseEnter={() => {
                preloadRulesPage();
                preloadWorkbench();
              }}
              onClick={() => {
                document.documentElement.requestFullscreen?.().catch(() => {});
                navigate('/rules');
              }}
              className="btn-press flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 font-mono text-sm font-bold text-slate-950 hover:bg-amber-300"
            >
              <span>CONTINUE TO OFFICIAL RULES</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={logoutTeam}
              className="btn-press w-full rounded-xl border border-slate-700 py-2 font-mono text-xs text-slate-400 hover:border-slate-500 hover:text-slate-200"
            >
              Switch / Log In with Another Team
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase text-slate-300">
                <Users className="h-3.5 w-3.5 text-amber-400" />
                <span>Team Name *</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Syntax Sleuths"
                className="w-full rounded-xl border border-slate-700 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase text-slate-300">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                <span>Team Secret Code *</span>
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  required
                  minLength={2}
                  value={secretCode}
                  onChange={(e) => setSecretCode(e.target.value)}
                  placeholder="Create or re-enter your team secret code..."
                  className="w-full rounded-xl border border-slate-700 bg-[#0B0E14] px-3.5 py-2.5 pr-10 font-mono text-sm text-amber-300 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-200"
                  aria-label={showSecret ? 'Hide secret code' : 'Show secret code'}
                >
                  {showSecret ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Used to protect your team&apos;s progress if you refresh or switch laptops.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <label className="block font-mono text-[11px] uppercase text-slate-400">
                Team Members (2–3 Detectives)
              </label>
              <input
                type="text"
                required
                value={member1}
                onChange={(e) => setMember1(e.target.value)}
                placeholder="Detective 1 (Lead) *"
                className="w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={member2}
                  onChange={(e) => setMember2(e.target.value)}
                  placeholder="Detective 2"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={member3}
                  onChange={(e) => setMember3(e.target.value)}
                  placeholder="Detective 3 (Optional)"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/50 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              onMouseEnter={() => {
                preloadRulesPage();
                preloadWorkbench();
              }}
              className="btn-press flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 font-mono text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              <span>
                {submitting ? 'VERIFYING BADGE...' : 'LOGIN & VIEW GAME RULES'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
