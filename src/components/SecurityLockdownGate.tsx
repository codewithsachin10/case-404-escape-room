import React, { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Maximize,
  Monitor,
  MonitorOff,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { ScreenShareStatus } from '../contexts/ScreenShareContext.js';

interface SecurityLockdownGateProps {
  strictLockdown: boolean;
  isFullscreen: boolean;
  shareStatus: ScreenShareStatus;
  onStartScreenShare: () => Promise<boolean>;
}

export function SecurityLockdownGate({
  strictLockdown,
  isFullscreen,
  shareStatus,
  onStartScreenShare,
}: SecurityLockdownGateProps) {
  const [sharingBusy, setSharingBusy] = useState(false);
  const [fsBusy, setFsBusy] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  const screenCompliant = shareStatus === 'monitor';
  const locked = strictLockdown && (!isFullscreen || !screenCompliant);

  if (!locked) return null;

  const handleShareStep = async () => {
    if (sharingBusy) return;
    setStepError(null);
    setSharingBusy(true);
    try {
      const ok = await onStartScreenShare();
      if (!ok) {
        setStepError(
          'Rejected: You must select "Entire Screen" (single tab/window sharing or cancel is blocked).'
        );
      }
    } finally {
      setSharingBusy(false);
    }
  };

  const handleFullscreenStep = async () => {
    if (!screenCompliant || fsBusy) return;
    setStepError(null);
    setFsBusy(true);
    try {
      await document.documentElement.requestFullscreen?.();
      await new Promise((r) => setTimeout(r, 120));
      if (!document.fullscreenElement) {
        setStepError('Fullscreen request was blocked or exited. Click again to enter Fullscreen.');
      }
    } catch {
      setStepError('Browser denied Fullscreen. Click "Enter Fullscreen & Unlock Workbench" directly.');
    } finally {
      setFsBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crime Lab Security Lockdown"
      className="fixed inset-0 z-[55] flex items-center justify-center bg-[#070A10]/96 px-4 backdrop-blur-md"
    >
      <div className="stamp-enter w-full max-w-lg rounded-2xl border-2 border-red-500/75 bg-[#121722] p-6 shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-800 pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-500/60 bg-red-500/15 text-red-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-red-400">
              <ShieldAlert className="h-3.5 w-3.5 animate-pulse" />
              <span>TOP-HIGH SECURITY LOCKDOWN ACTIVE</span>
            </div>
            <h2 className="mt-1 font-dossier text-2xl text-[#F3E8D2]">
              WORKBENCH ACCESS SUSPENDED
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Both <strong>Entire Screen Live Proctoring</strong> and{' '}
              <strong>Fullscreen Mode</strong> are strictly required. Evidence files are unmounted until both are active.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {/* Requirement 1: Entire Screen Share */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
              screenCompliant
                ? 'border-emerald-500/40 bg-emerald-950/25'
                : 'border-red-500/50 bg-red-950/30'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {screenCompliant ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : shareStatus === 'partial' ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              ) : (
                <MonitorOff className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              )}
              <div className="text-xs">
                <div className="font-mono font-bold text-slate-100">
                  Step 1: Entire Screen Live Share
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  {screenCompliant
                    ? 'Active — Entire screen is streaming to Chief Inspector.'
                    : shareStatus === 'partial'
                    ? 'Rejected: Single tab/window shared. Select the "Entire Screen" tab in Chrome.'
                    : shareStatus === 'stopped'
                    ? 'Screen sharing was stopped (Incident logged). Restart Entire Screen share.'
                    : 'Not active. Select "Entire Screen" when Chrome prompts you.'}
                </p>
              </div>
            </div>
            {!screenCompliant && (
              <button
                type="button"
                disabled={sharingBusy}
                onClick={handleShareStep}
                className="btn-press inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>{sharingBusy ? 'Sharing...' : 'Share Screen'}</span>
              </button>
            )}
          </div>

          {/* Requirement 2: Fullscreen Mode */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
              isFullscreen
                ? 'border-emerald-500/40 bg-emerald-950/25'
                : 'border-red-500/50 bg-red-950/30'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {isFullscreen ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              )}
              <div className="text-xs">
                <div className="font-mono font-bold text-slate-100">
                  Step 2: Fullscreen Exam Mode
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  {isFullscreen
                    ? 'Active — Browser is locked in Fullscreen.'
                    : screenCompliant
                    ? 'Exited or inactive. Click Fullscreen to resume Case #404.'
                    : 'Complete Step 1 (Entire Screen Share) before entering Fullscreen.'}
                </p>
              </div>
            </div>
            {!isFullscreen && (
              <button
                type="button"
                disabled={!screenCompliant || fsBusy}
                onClick={handleFullscreenStep}
                className="btn-press inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Maximize className="h-3.5 w-3.5" />
                <span>{fsBusy ? 'Locking...' : 'Fullscreen'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sequential Single Primary CTA */}
        <button
          type="button"
          disabled={sharingBusy || fsBusy}
          onClick={!screenCompliant ? handleShareStep : handleFullscreenStep}
          className="btn-press mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 font-mono text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {!screenCompliant ? (
            <>
              <Monitor className="h-4 w-4" />
              <span>
                {sharingBusy
                  ? 'Select Entire Screen in Chrome...'
                  : 'Step 1: Share Entire Screen'}
              </span>
            </>
          ) : (
            <>
              <Maximize className="h-4 w-4" />
              <span>
                {fsBusy
                  ? 'Activating Fullscreen...'
                  : 'Step 2: Enter Fullscreen & Unlock Workbench'}
              </span>
            </>
          )}
        </button>

        {stepError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-500/60 bg-red-950/50 px-3 py-2 font-mono text-[11px] text-red-200"
          >
            {stepError}
          </div>
        )}

        <p className="mt-3 text-center font-mono text-[10px] text-slate-400">
          Every fullscreen exit, tab switch, or stopped share is timestamped and shown live on the Chief Inspector CCTV console.
        </p>
      </div>
    </div>
  );
}
