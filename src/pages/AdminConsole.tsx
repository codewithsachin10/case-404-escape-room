import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Coins,
  Database,
  KeyRound,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { formatClock, useEvent, useRemainingSeconds } from '../services/syncClient.js';
import type { EventPhase, RoomId } from '../../shared/types.js';
import { AdminCctvPanel, computeTeamIntegrity } from '../components/AdminCctvPanel.js';

export function AdminConsole() {
  const { snapshot, aiAlerts, adminRequest } = useEvent();
  const remainingSeconds = useRemainingSeconds();
  const [activeTab, setActiveTab] = useState<'command' | 'cctv'>('command');

  const [pin, setPin] = useState(() => sessionStorage.getItem('case404_admin_pin') || '');
  const [authenticated, setAuthenticated] = useState(
    () => Boolean(sessionStorage.getItem('case404_admin_pin'))
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastSeverity, setBroadcastSeverity] = useState<'info' | 'warning' | 'urgent'>('info');
  const [customMinutes, setCustomMinutes] = useState('60');
  const [mentorPinDraft, setMentorPinDraft] = useState(snapshot.settings.mentorPin);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [holdingReset, setHoldingReset] = useState(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startHoldReset = () => {
    if (holdTimerRef.current) return;
    setHoldingReset(true);
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      setHoldingReset(false);
      runAction('Full event reset complete.', '/api/admin/reset');
    }, 1400);
  };

  const cancelHoldReset = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldingReset(false);
  };

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (snapshot.settings.mentorPin) {
      setMentorPinDraft(snapshot.settings.mentorPin);
    }
  }, [snapshot.settings.mentorPin]);

  useEffect(() => {
    if (authenticated && pin && !snapshot.settings.mentorPin) {
      adminRequest('/api/admin/auth', pin, { pin }).catch(() => {
        sessionStorage.removeItem('case404_admin_pin');
        setAuthenticated(false);
      });
    }
  }, [adminRequest, authenticated, pin, snapshot.settings.mentorPin]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      await adminRequest('/api/admin/auth', pin, { pin });
      sessionStorage.setItem('case404_admin_pin', pin);
      setAuthenticated(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Incorrect passcode');
    }
  };

  const runAction = async (
    label: string,
    path: string,
    body?: Record<string, unknown>
  ) => {
    setStatusNotice(null);
    try {
      await adminRequest(path, pin, body);
      setStatusNotice(label);
    } catch (err) {
      setStatusNotice(
        `Error: ${err instanceof Error ? err.message : 'Operation failed'}`
      );
    }
  };

  if (!authenticated) {
    return (
      <div className="corkboard-grid flex min-h-[calc(100vh-66px)] items-center justify-center px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#141923] p-6 shadow-2xl"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <Shield className="h-6 w-6 text-amber-400" />
            <div>
              <h1 className="font-dossier text-xl text-[#F3E8D2]">
                CHIEF INSPECTOR CONSOLE
              </h1>
              <p className="text-xs text-slate-400">
                Host & Mentor Authentication Required
              </p>
            </div>
          </div>

          <label className="mb-1.5 block font-mono text-xs uppercase text-slate-400">
            Inspector Passcode
          </label>
          <input
            type="password"
            required
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter passcode (default: IEEE2026)"
            className="mb-3 w-full rounded-xl border border-slate-700 bg-[#0B0E14] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />

          {authError && (
            <div className="mb-3 rounded-lg border border-red-500/50 bg-red-950/40 px-3 py-2 text-xs text-red-200">
              {authError}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-amber-400 py-2.5 font-mono text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            UNLOCK COMMAND CONSOLE
          </button>

          <p className="mt-3 text-center font-mono text-[11px] text-slate-500">
            Default host passcode: <span className="text-slate-300">IEEE2026</span>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="corkboard-grid min-h-[calc(100vh-66px)] px-4 py-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-dossier text-3xl text-[#F3E8D2]">
              CHIEF INSPECTOR COMMAND
            </h1>
            <p className="text-sm text-slate-400">
              Control the 60-minute clock, Hint Mentors PIN mode, HQ broadcasts, live CCTV &amp; AI Proctor.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {statusNotice && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 font-mono text-xs text-emerald-300">
                {statusNotice}
              </div>
            )}

            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#141923] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('command')}
                className={`btn-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold ${
                  activeTab === 'command'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Command &amp; Roster</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cctv')}
                className={`btn-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold ${
                  activeTab === 'cctv'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Live CCTV &amp; AI Proctor</span>
                {(aiAlerts.length > 0 ||
                  (snapshot.proctorEvents ?? []).some((e) => e.severity === 'high')) && (
                  <span className="ml-0.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">
                    {aiAlerts.length > 0
                      ? aiAlerts.length
                      : (snapshot.proctorEvents ?? []).filter((e) => e.severity === 'high').length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Keep CCTV + Gemini AI Monitor mounted continuously */}
        <div className={activeTab === 'cctv' ? 'block' : 'hidden'}>
          <AdminCctvPanel adminPin={pin} onActionNotice={setStatusNotice} />
        </div>

        <div className={activeTab === 'command' ? 'space-y-6' : 'hidden'}>
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Timer & Phase Master */}
          <div className="rounded-2xl border border-slate-800 bg-[#141923] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
                Master Countdown Clock
              </span>
              <span className="font-mono text-2xl font-bold text-white">
                {formatClock(remainingSeconds)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  runAction('Timer started!', '/api/admin/timer', { action: 'start' })
                }
                className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <Play className="h-3.5 w-3.5" />
                Start
              </button>
              <button
                type="button"
                onClick={() =>
                  runAction('Timer paused.', '/api/admin/timer', { action: 'pause' })
                }
                className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
              <button
                type="button"
                onClick={() =>
                  runAction('Timer reset.', '/api/admin/timer', { action: 'reset' })
                }
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#0B0E14] py-2 font-mono text-xs font-bold text-slate-200 hover:border-slate-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={180}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                className="w-24 rounded-lg border border-slate-700 bg-[#0B0E14] px-3 py-1.5 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() =>
                  runAction(
                    `Clock set to ${customMinutes} minutes.`,
                    '/api/admin/timer',
                    { action: 'set', durationSeconds: Number(customMinutes) * 60 }
                  )
                }
                className="flex-1 rounded-lg border border-slate-700 bg-[#1A2232] py-1.5 font-mono text-xs text-slate-200 hover:border-amber-400"
              >
                Set Minutes
              </button>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="mb-2 font-mono text-[11px] uppercase text-slate-400">
                Event Phase
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['briefing', 'active', 'paused', 'debrief'] as EventPhase[]).map(
                  (ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() =>
                        runAction(`Phase set to ${ph.toUpperCase()}`, '/api/admin/phase', {
                          phase: ph,
                        })
                      }
                      className={`rounded-lg border py-1.5 font-mono text-xs uppercase ${
                        snapshot.phase === ph
                          ? 'border-amber-400 bg-amber-500/20 font-bold text-amber-300'
                          : 'border-slate-800 bg-[#0B0E14] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {ph}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Hint Economy & Demo Rehearsal */}
          <div className="rounded-2xl border border-slate-800 bg-[#141923] p-5 space-y-4">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
              <KeyRound className="h-4 w-4" />
              <span>Hint Economy & Rehearsal</span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B0E14] p-3.5 space-y-3">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-medium text-slate-200">
                  Top-High Strict Lockdown (Require Fullscreen + Entire Screen)
                </span>
                <input
                  type="checkbox"
                  checked={snapshot.settings.strictLockdown !== false}
                  onChange={(e) =>
                    runAction(
                      `Top-High Strict Lockdown ${e.target.checked ? 'ENABLED' : 'DISABLED'}`,
                      '/api/admin/settings',
                      { strictLockdown: e.target.checked }
                    )
                  }
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer border-t border-slate-800/80 pt-2.5">
                <span className="text-xs font-medium text-slate-200">
                  Require Mentor PIN for 1 &amp; 2 Token Hints
                </span>
                <input
                  type="checkbox"
                  checked={snapshot.settings.requireMentorPin}
                  onChange={(e) =>
                    runAction(
                      `Mentor PIN requirement ${e.target.checked ? 'ENABLED' : 'DISABLED'}`,
                      '/api/admin/settings',
                      { requireMentorPin: e.target.checked }
                    )
                  }
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={mentorPinDraft}
                  onChange={(e) => setMentorPinDraft(e.target.value.toUpperCase())}
                  placeholder="Mentor PIN"
                  className="flex-1 rounded-lg border border-slate-700 bg-[#141923] px-3 py-1.5 font-mono text-xs text-amber-300"
                />
                <button
                  type="button"
                  onClick={() =>
                    runAction('Mentor PIN updated.', '/api/admin/settings', {
                      mentorPin: mentorPinDraft,
                    })
                  }
                  className="rounded-lg border border-slate-700 bg-[#1A2232] px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-amber-400"
                >
                  Save PIN
                </button>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-slate-400">
                <Database className="h-3.5 w-3.5" />
                <span>Event State Tools</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  runAction('Seeded 6 demo detective squads!', '/api/admin/seed')
                }
                className="btn-press w-full rounded-lg border border-sky-500/40 bg-sky-500/15 py-2 font-mono text-xs font-bold text-sky-300 hover:bg-sky-500/25"
              >
                Seed 6 Demo Squads (Projector Test)
              </button>
              <button
                type="button"
                data-holding={holdingReset}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  startHoldReset();
                }}
                onPointerUp={cancelHoldReset}
                onPointerCancel={cancelHoldReset}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                    e.preventDefault();
                    startHoldReset();
                  }
                }}
                onKeyUp={cancelHoldReset}
                onBlur={cancelHoldReset}
                className="hold-danger-btn btn-press relative w-full overflow-hidden rounded-lg border border-red-500/40 bg-red-950/30 py-2 font-mono text-xs font-bold text-red-200 select-none hover:border-red-400"
              >
                <span
                  aria-hidden="true"
                  className="hold-danger-fill pointer-events-none absolute inset-0 bg-red-600/85"
                />
                <span className="relative z-10">
                  {holdingReset
                    ? 'HOLD TO WIPE ALL DATA...'
                    : 'Hold 1.4s to Wipe Squads & Reset'}
                </span>
              </button>
            </div>
          </div>

          {/* HQ Dispatch Broadcaster */}
          <div className="rounded-2xl border border-slate-800 bg-[#141923] p-5 space-y-4">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
              <Radio className="h-4 w-4" />
              <span>HQ Dispatch Broadcaster</span>
            </div>

            <div className="space-y-2">
              <textarea
                rows={3}
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                placeholder="Push live alert to every squad's workbench..."
                className="w-full rounded-xl border border-slate-700 bg-[#0B0E14] p-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />

              <div className="flex items-center gap-2">
                {(['info', 'warning', 'urgent'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setBroadcastSeverity(sev)}
                    className={`flex-1 rounded-lg border py-1 font-mono text-[11px] uppercase ${
                      broadcastSeverity === sev
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300 font-bold'
                        : 'border-slate-800 bg-[#0B0E14] text-slate-400'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!broadcastMsg.trim()) return;
                  runAction('Broadcast sent to all squads!', '/api/admin/broadcast', {
                    message: broadcastMsg,
                    severity: broadcastSeverity,
                  });
                  setBroadcastMsg('');
                }}
                className="w-full rounded-xl bg-amber-400 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                SEND LIVE DISPATCH
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="font-mono text-[10px] uppercase text-slate-500">
                Quick Presets
              </div>
              {[
                '15 minutes remaining! Remember unused Hint Tokens break ties.',
                'Stuck on Exhibit 04? Check the Forensic Console stack trace!',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBroadcastMsg(preset)}
                  className="block w-full truncate rounded border border-slate-800 bg-[#0B0E14] px-2.5 py-1.5 text-left text-[11px] text-slate-400 hover:border-slate-600 hover:text-slate-200"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Squad Roster & Overrides */}
        <div className="rounded-2xl border border-slate-800 bg-[#141923] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800 bg-[#1A2232] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-400" />
              <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-slate-100">
                Live Squad Supervision ({snapshot.rankedTeams.length})
              </h2>
            </div>
          </div>

          {snapshot.rankedTeams.length === 0 ? (
            <div className="p-8 text-center font-mono text-xs text-slate-500">
              No squads checked in yet. Use "Seed 6 Demo Squads" above to test!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#0E121B] font-mono text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Squad / Code</th>
                    <th className="px-4 py-3">Members</th>
                    <th className="px-4 py-3">Cleared</th>
                    <th className="px-4 py-3">Tokens</th>
                    <th className="px-4 py-3">Integrity</th>
                    <th className="px-4 py-3">AI Offences</th>
                    <th className="px-4 py-3 text-right">Mentor Overrides</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {snapshot.rankedTeams.map((team) => {
                    const clearedCount = Object.keys(team.clearedRooms).length;
                    const nextRoom = Math.min(5, clearedCount + 1) as RoomId;
                    const nextLabel = ['A', 'B', 'C', 'D', 'E'][nextRoom - 1];
                    const offences = team.aiOffences ?? 0;
                    const integrity = computeTeamIntegrity(
                      team.id,
                      snapshot.proctorEvents ?? []
                    );
                    return (
                      <tr key={team.id} className="hover:bg-slate-800/25">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 font-bold text-slate-100">
                            <span>{team.name}</span>
                            {team.disqualified && (
                              <span className="stamp-sealed px-1.5 py-0.5 text-[9px]">
                                DQ
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-amber-400">
                            {team.code}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {team.members.join(', ')}
                        </td>
                        <td className="px-4 py-3 font-mono text-emerald-300">
                          {clearedCount}/5
                        </td>
                        <td
                          className={`px-4 py-3 font-mono ${
                            team.hintTokens < 0 ? 'text-red-400 font-bold' : 'text-amber-300'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Coins className="h-3.5 w-3.5" />
                            {team.hintTokens}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              integrity === 'FLAGGED'
                                ? 'bg-red-500/25 text-red-300'
                                : integrity === 'WATCH'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {integrity}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              team.disqualified
                                ? 'bg-red-500/25 text-red-300'
                                : offences > 0
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {team.disqualified ? 'DQ (3/3)' : `${offences}/3`}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={Boolean(team.disqualified)}
                              onClick={() =>
                                runAction(
                                  `Recorded No-AI offence for ${team.name}`,
                                  `/api/admin/team/${team.id}/override`,
                                  { recordAiOffence: true }
                                )
                              }
                              className="btn-press rounded border border-red-500/50 bg-red-950/40 px-2 py-1 font-mono text-[11px] font-semibold text-red-200 hover:bg-red-900/50 disabled:opacity-40"
                              title="Rule 4.3/4.4: 1st = -1 token, 2nd = -2 tokens, 3rd = Disqualify"
                            >
                              AI Penalty
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  `Added +1 token to ${team.name}`,
                                  `/api/admin/team/${team.id}/override`,
                                  { adjustTokens: 1 }
                                )
                              }
                              className="btn-press rounded border border-slate-700 bg-[#0B0E14] px-2 py-1 font-mono text-[11px] text-slate-200 hover:border-amber-400"
                            >
                              +1 Token
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  `Deducted 1 token from ${team.name}`,
                                  `/api/admin/team/${team.id}/override`,
                                  { adjustTokens: -1 }
                                )
                              }
                              className="btn-press rounded border border-slate-700 bg-[#0B0E14] px-2 py-1 font-mono text-[11px] text-slate-200 hover:border-amber-400"
                            >
                              -1 Token
                            </button>
                            {!team.finishedAt && (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    `Force-cleared Exhibit ${nextLabel} for ${team.name}`,
                                    `/api/admin/team/${team.id}/override`,
                                    { forceClearRoom: nextRoom }
                                  )
                                }
                                className="btn-press inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 font-mono text-[11px] text-emerald-300 hover:bg-emerald-500/25"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Clear {nextLabel}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  `Removed ${team.name}`,
                                  `/api/admin/team/${team.id}/override`,
                                  { remove: true }
                                )
                              }
                              className="rounded border border-red-500/30 p-1 text-red-400 hover:bg-red-950/50"
                              title="Remove Squad"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
