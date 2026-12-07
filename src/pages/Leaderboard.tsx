import React, { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Lock,
  Maximize2,
  Minimize2,
  Radio,
  Search,
  Trophy,
} from 'lucide-react';
import {
  formatClock,
  formatDurationMs,
  useEvent,
  useRemainingSeconds,
} from '../services/syncClient.js';

export function Leaderboard() {
  const { snapshot } = useEvent();
  const remainingSeconds = useRemainingSeconds();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const isLow = remainingSeconds <= 600 && remainingSeconds > 120;
  const isCritical = remainingSeconds <= 120;

  const phaseLabels: Record<string, string> = {
    briefing: 'BRIEFING IN PROGRESS',
    active: 'BUG HUNT ACTIVE',
    paused: 'CLOCK PAUSED',
    debrief: 'DEBRIEF & AWARDS',
  };

  return (
    <div className="corkboard-grid min-h-[calc(100vh-66px)] px-4 py-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Giant Projector Header Clock */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-[#111621] p-6 shadow-2xl">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-ping" />
                <span className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
                  IEEE DIGITAL CRIME LAB · COMMAND BOARD
                </span>
              </div>
              <h1 className="mt-1 font-dossier text-3xl text-[#F3E8D2] sm:text-4xl">
                CASE #404: LIVE INVESTIGATION MATRIX
              </h1>
              <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-slate-700 bg-[#0B0E14] px-3 py-1 font-mono text-xs text-slate-300">
                <span>PHASE:</span>
                <span className="font-bold text-amber-300">
                  {phaseLabels[snapshot.phase] ?? snapshot.phase.toUpperCase()}
                </span>
                <span className="text-slate-600">|</span>
                <span>{snapshot.rankedTeams.length} SQUADS ACTIVE</span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div
                className={`rounded-2xl border-2 px-7 py-4 text-center font-mono ${
                  isCritical
                    ? 'border-red-500 bg-red-950/60 text-red-300 animate-pulse'
                    : isLow
                    ? 'border-amber-500 bg-amber-950/50 text-amber-300'
                    : 'border-emerald-500/50 bg-[#0B0E14] text-emerald-300'
                }`}
              >
                <div className="text-[10px] uppercase tracking-[0.25em] text-slate-400">
                  TIME REMAINING
                </div>
                <div className="text-5xl font-bold tracking-wider sm:text-6xl">
                  {formatClock(remainingSeconds)}
                </div>
              </div>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="hidden sm:flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-[#1A2232] text-slate-300 hover:border-amber-400 hover:text-amber-300"
                title="Toggle Projector Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-5 w-5" />
                ) : (
                  <Maximize2 className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Main Grid: Ranked Table + Live Scanner Feed */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Investigation Matrix */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#141923] overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 bg-[#1A2232] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-slate-100">
                  Squad Standings (Tie-Breaker: Unused Hint Tokens)
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-400">
                5 Exhibits Total
              </span>
            </div>

            {snapshot.rankedTeams.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <p className="font-dossier text-xl text-slate-300">
                  AWAITING SQUAD CHECK-INS...
                </p>
                <p className="mt-1 text-sm">
                  Teams will appear here automatically as soon as they register on the Case Brief portal.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {snapshot.rankedTeams.map((team, index) => {
                  const rank = index + 1;
                  const clearedCount = Object.keys(team.clearedRooms).length;
                  const isFinished = Boolean(team.finishedAt);
                  const isDq = Boolean(team.disqualified);
                  const labels = ['A', 'B', 'C', 'D', 'E'];
                  const letters = ['D', 'E', 'B', 'U', 'G'];

                  return (
                    <div
                      key={team.id}
                      className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 ${
                        isDq
                          ? 'bg-red-950/20 opacity-75'
                          : rank === 1 && isFinished
                          ? 'bg-amber-500/10'
                          : isFinished
                          ? 'bg-emerald-950/20'
                          : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-[210px]">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold ${
                            isDq
                              ? 'bg-red-900/60 text-red-200'
                              : rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : rank === 2
                              ? 'bg-slate-300 text-slate-950'
                              : rank === 3
                              ? 'bg-amber-700 text-amber-100'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {isDq ? 'DQ' : `#${rank}`}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-100 text-base">
                              {team.name}
                            </span>
                            {isDq ? (
                              <span className="stamp-sealed px-1.5 py-0.5 text-[9px]">
                                DISQUALIFIED
                              </span>
                            ) : isFinished ? (
                              <span className="stamp-closed px-1.5 py-0.5 text-[9px]">
                                CLOSED
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-slate-400">
                            {team.members.join(' · ')}
                          </div>
                        </div>
                      </div>

                      {/* 5 Exhibit Status Pills (A-E) */}
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((roomNum) => {
                          const cleared = Boolean(team.clearedRooms[roomNum]);
                          const active = !cleared && roomNum === clearedCount + 1;
                          return (
                            <div
                              key={roomNum}
                              className={`flex h-8 w-9 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                                cleared
                                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                                  : active
                                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                                  : 'border-slate-800 bg-[#0B0E14] text-slate-600'
                              }`}
                              title={`Exhibit ${labels[roomNum - 1]}`}
                            >
                              {cleared ? (
                                letters[roomNum - 1]
                              ) : active ? (
                                <Search className="h-3.5 w-3.5" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Tokens & Finish Time */}
                      <div className="flex items-center gap-5">
                        <div className="text-right">
                          <div className="font-mono text-[10px] uppercase text-slate-500">
                            Tokens
                          </div>
                          <div
                            className={`flex items-center gap-1 font-mono text-sm font-bold ${
                              team.hintTokens < 0 ? 'text-red-400' : 'text-amber-300'
                            }`}
                          >
                            <Coins className="h-3.5 w-3.5" />
                            <span>{team.hintTokens}/3</span>
                          </div>
                        </div>

                        <div className="min-w-[84px] text-right">
                          <div className="font-mono text-[10px] uppercase text-slate-500">
                            {isFinished ? 'Clear Time' : 'Progress'}
                          </div>
                          <div
                            className={`font-mono text-sm font-bold ${
                              isFinished ? 'text-emerald-300' : 'text-slate-300'
                            }`}
                          >
                            {isFinished
                              ? formatDurationMs(team.finishDurationMs)
                              : `${clearedCount}/5`}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Police Scanner Activity Feed */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#141923] flex flex-col max-h-[600px]">
            <div className="flex items-center gap-2 border-b border-slate-800 bg-[#1A2232] px-5 py-3.5">
              <Radio className="h-4 w-4 text-red-400 animate-pulse" />
              <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-slate-100">
                Police Scanner Ticker
              </h2>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {snapshot.activities.length === 0 ? (
                <div className="py-8 text-center font-mono text-xs text-slate-500">
                  No scanner dispatches yet...
                </div>
              ) : (
                snapshot.activities.map((item) => {
                  const accent =
                    item.type === 'victory'
                      ? 'border-emerald-500/60 bg-emerald-950/35 text-emerald-200'
                      : item.type === 'clear'
                      ? 'border-sky-500/40 bg-sky-950/25 text-sky-100'
                      : item.type === 'admin'
                      ? 'border-amber-500/50 bg-amber-950/30 text-amber-200'
                      : item.type === 'hint'
                      ? 'border-red-500/35 bg-red-950/20 text-red-200'
                      : 'border-slate-800 bg-[#0B0E14] text-slate-300';

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border px-3 py-2.5 text-xs ${accent}`}
                    >
                      <div className="mb-1 flex items-center justify-between font-mono text-[10px] opacity-70">
                        <span>{item.teamName}</span>
                        <span>
                          {new Date(item.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="leading-snug">{item.message}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
