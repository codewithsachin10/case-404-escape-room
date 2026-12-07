import React, { useMemo, useState } from 'react';
import { Award, Code2, Coins, Medal, Printer, ShieldCheck } from 'lucide-react';
import { EXHIBITS } from '../engine/exhibits.js';
import { DEBRIEF_SOLUTIONS } from '../engine/debriefSolutions.js';
import { formatDurationMs, useEvent } from '../services/syncClient.js';
import type { RoomId } from '../../shared/types.js';

export function Debrief() {
  const { snapshot, currentTeam } = useEvent();
  const [selectedRoom, setSelectedRoom] = useState<RoomId>(1);
  const [certTeamName, setCertTeamName] = useState(
    () => currentTeam?.name || 'Syntax Sleuths'
  );
  const [certMembers, setCertMembers] = useState(
    () => currentTeam?.members.join(', ') || 'Detective Squad'
  );

  const selectedExhibit = useMemo(
    () => EXHIBITS.find((e) => e.id === selectedRoom) ?? EXHIBITS[0],
    [selectedRoom]
  );

  const top3 = snapshot.rankedTeams.slice(0, 3);
  const selectedRankIdx = snapshot.rankedTeams.findIndex(
    (t) => t.name.toLowerCase() === certTeamName.trim().toLowerCase()
  );
  const matchedTeam =
    selectedRankIdx >= 0 ? snapshot.rankedTeams[selectedRankIdx] : currentTeam;

  const bugFile = selectedExhibit.bugFile;
  const solutionEntry = DEBRIEF_SOLUTIONS[selectedExhibit.id];
  const beforeCode = selectedExhibit.starterFiles[bugFile] ?? '';
  const afterCode = solutionEntry.solutionFiles[bugFile] ?? '';

  return (
    <div className="corkboard-grid min-h-[calc(100vh-66px)] px-4 py-8">
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              1:15 – 1:30 · FINAL DEBRIEF & AWARDS
            </div>
            <h1 className="mt-1 font-dossier text-3xl text-[#F3E8D2] sm:text-4xl">
              CASE #404 AUTOPSY & PODIUM
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Review all 5 sabotaged exhibits side-by-side and print official IEEE Forensic Clearance Certificates.
            </p>
          </div>
        </div>

        {/* Top-3 Podium */}
        <section className="no-print">
          <div className="mb-4 flex items-center gap-2">
            <Medal className="h-5 w-5 text-amber-400" />
            <h2 className="font-dossier text-2xl text-[#F3E8D2]">
              TOP DETECTIVE SQUADS
            </h2>
          </div>

          {top3.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#141923] p-8 text-center text-sm text-slate-400">
              No squads have checked in yet. Once teams finish, the Top-3 Podium populates automatically.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {top3.map((team, idx) => {
                const rank = idx + 1;
                const badgeStyle =
                  rank === 1
                    ? 'border-amber-400 bg-amber-500/10'
                    : rank === 2
                    ? 'border-slate-400 bg-slate-500/10'
                    : 'border-amber-700 bg-amber-900/15';

                return (
                  <div
                    key={team.id}
                    className={`stagger-card rounded-2xl border p-5 ${badgeStyle}`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-dossier text-2xl text-amber-300">
                        #{rank} PLACE
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-0.5 font-mono text-xs text-amber-300">
                        <Coins className="h-3 w-3" />
                        {team.hintTokens}/3 Tokens
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-white">{team.name}</h3>
                    <p className="mt-1 text-xs text-slate-300">
                      {team.members.join(' · ')}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 font-mono text-xs">
                      <span className="text-slate-400">
                        {Object.keys(team.clearedRooms).length}/5 Cleared
                      </span>
                      <span className="font-bold text-emerald-300">
                        {team.finishedAt
                          ? formatDurationMs(team.finishDurationMs)
                          : 'In Progress'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Interactive Bug Autopsy */}
        <section className="no-print rounded-2xl border border-slate-800 bg-[#141923] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#1A2232] px-5 py-4">
            <div className="flex items-center gap-2">
              <Code2 className="h-5 w-5 text-amber-400" />
              <h2 className="font-dossier text-xl text-[#F3E8D2]">
                INTERACTIVE BUG AUTOPSY (BEFORE vs AFTER)
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXHIBITS.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setSelectedRoom(ex.id)}
                  className={`btn-press rounded-lg px-3 py-1.5 font-mono text-xs font-semibold ${
                    selectedRoom === ex.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-slate-700 bg-[#0B0E14] text-slate-300 hover:border-amber-400/50'
                  }`}
                >
                  Exhibit {ex.label}: {ex.category}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
              <div className="font-mono text-xs font-bold text-amber-300">
                {selectedExhibit.codeName} — {selectedExhibit.title} ({bugFile})
              </div>
              <p className="mt-1 text-sm text-slate-200">
                {solutionEntry.debriefSummary}
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-red-500/40 bg-[#0B0E14] overflow-hidden">
                <div className="border-b border-red-500/30 bg-red-950/40 px-4 py-2 font-mono text-xs font-bold text-red-300">
                  SABOTAGED CODE (BEFORE) — {bugFile}
                </div>
                <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed text-red-100/90">
                  {beforeCode}
                </pre>
              </div>

              <div className="rounded-xl border border-emerald-500/40 bg-[#0B0E14] overflow-hidden">
                <div className="border-b border-emerald-500/30 bg-emerald-950/40 px-4 py-2 font-mono text-xs font-bold text-emerald-300">
                  REPAIRED CODE (AFTER) — {bugFile}
                </div>
                <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed text-emerald-100/90">
                  {afterCode}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Printable Forensic Clearance Certificate */}
        <section className="space-y-4">
          <div className="no-print flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-800 bg-[#141923] p-5">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase text-slate-400">
                  Squad Name on Certificate
                </label>
                <input
                  type="text"
                  value={certTeamName}
                  onChange={(e) => setCertTeamName(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase text-slate-400">
                  Detective Names
                </label>
                <input
                  type="text"
                  value={certMembers}
                  onChange={(e) => setCertMembers(e.target.value)}
                  className="w-64 rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              {snapshot.rankedTeams.length > 0 && (
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase text-slate-400">
                    Quick Pick Squad
                  </label>
                  <select
                    onChange={(e) => {
                      const picked = snapshot.rankedTeams.find(
                        (t) => t.id === e.target.value
                      );
                      if (picked) {
                        setCertTeamName(picked.name);
                        setCertMembers(picked.members.join(', '));
                      }
                    }}
                    className="rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-2 text-sm text-slate-200"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Select registered squad...
                    </option>
                    {snapshot.rankedTeams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 font-mono text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              <Printer className="h-4 w-4" />
              <span>PRINT / SAVE PDF CERTIFICATE</span>
            </button>
          </div>

          {/* Printable Certificate Card */}
          <div className="print-only-certificate mx-auto max-w-4xl rounded-2xl border-4 border-double border-amber-500/60 bg-[#F3E8D2] p-8 text-[#0B0E14] shadow-2xl sm:p-12">
            <div className="flex items-start justify-between border-b-2 border-[#0B0E14]/20 pb-6">
              <div>
                <div className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-amber-800">
                  IEEE SOCIETY · APP DEVELOPMENT TEAM
                </div>
                <h2 className="mt-1 font-dossier text-3xl sm:text-4xl text-[#0B0E14]">
                  FORENSIC CLEARANCE CERTIFICATE
                </h2>
              </div>
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-700 bg-emerald-700/10 text-emerald-800">
                <ShieldCheck className="h-9 w-9" />
              </div>
            </div>

            <div className="py-8 text-center space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-slate-700">
                This certifies that Detective Squad
              </p>
              <div className="font-dossier text-4xl text-[#0B0E14] underline decoration-amber-600/60 underline-offset-8">
                {certTeamName || 'Detective Squad'}
              </div>
              <p className="text-base font-medium text-slate-800">
                ({certMembers || 'IEEE App Development Investigators'})
              </p>
              <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-700">
                successfully participated in <strong>The Broken App Escape Room (Case #404: The Rogue Intern)</strong>, debugging UI styling, event handlers, conditional logic, navigation stack traces, and JSON manifest data to restore the IEEE Campus Fest App.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t-2 border-[#0B0E14]/20 pt-6 font-mono text-xs">
              <div>
                <div className="text-[10px] uppercase text-slate-600">
                  Final Standing
                </div>
                <div className="mt-1 text-base font-bold text-[#0B0E14]">
                  {selectedRankIdx >= 0 ? `Rank #${selectedRankIdx + 1}` : 'Cleared'}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-600">
                  Clear Time / Tokens
                </div>
                <div className="mt-1 text-base font-bold text-[#0B0E14]">
                  {matchedTeam?.finishedAt
                    ? `${formatDurationMs(matchedTeam.finishDurationMs)} · ${matchedTeam.hintTokens}🪙`
                    : `${Object.keys(matchedTeam?.clearedRooms ?? {}).length}/5 Exhibits`}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-slate-600">
                  Event Coordinator
                </div>
                <div className="mt-1 flex items-center justify-end gap-1 text-base font-bold text-[#0B0E14]">
                  <Award className="h-4 w-4 text-amber-700" />
                  <span>Vandhana M · IEEE</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
