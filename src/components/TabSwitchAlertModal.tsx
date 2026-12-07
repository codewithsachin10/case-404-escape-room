import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Clock,
  KeyRound,
  Lock,
  Maximize,
  ShieldAlert,
} from 'lucide-react';
import type { TabSwitchPopupState } from '../hooks/useProctorMonitor.js';

interface TabSwitchAlertModalProps {
  popup: TabSwitchPopupState | null;
  onAcknowledge: () => void;
  onVerifyMentorUnlock?: (pin: string) => Promise<boolean>;
  onMentorUnlocked?: () => void;
}

export function TabSwitchAlertModal({
  popup,
  onAcknowledge,
  onVerifyMentorUnlock,
  onMentorUnlocked,
}: TabSwitchAlertModalProps) {
  const [remainingCooldown, setRemainingCooldown] = useState<number>(0);
  const [mentorPin, setMentorPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    if (!popup) {
      setRemainingCooldown(0);
      setMentorPin('');
      setPinError(null);
      return;
    }

    if (popup.hardLocked) {
      setRemainingCooldown(0);
      setPinError(null);
      return;
    }

    const initial = Math.max(0, popup.cooldownSeconds);
    setRemainingCooldown(initial);
    if (initial <= 0) return;

    const timer = setInterval(() => {
      setRemainingCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [popup?.id, popup?.hardLocked, popup?.cooldownSeconds]);

  if (!popup) return null;

  const handleConfirm = () => {
    if (popup.hardLocked || remainingCooldown > 0) return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
    onAcknowledge();
  };

  const handleMentorUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onVerifyMentorUnlock || verifying) return;
    setVerifying(true);
    setPinError(null);
    try {
      const ok = await onVerifyMentorUnlock(mentorPin);
      if (!ok) {
        setPinError('Invalid Mentor PIN or Chief Inspector Passcode.');
        return;
      }
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
      onMentorUnlocked?.();
    } catch {
      setPinError('Verification failed. Ask the Chief Inspector to unlock you from Admin CCTV.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="tab-switch-alert-title"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#060308]/94 px-4 backdrop-blur-md"
    >
      <div className="stamp-enter w-full max-w-md rounded-2xl border-2 border-red-500 bg-[#140B10] p-6 shadow-2xl">
        <div className="flex items-start gap-3 border-b border-red-500/30 pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-500/60 bg-red-500/20 text-red-400">
            {popup.hardLocked ? (
              <Lock className="h-6 w-6 animate-pulse" />
            ) : (
              <ShieldAlert className="h-6 w-6 animate-pulse" />
            )}
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-red-400">
              {popup.hardLocked
                ? '3-STRIKE SECURITY HARD LOCKOUT'
                : 'LIVE PROCTOR SECURITY ALERT'}
            </div>
            <h2
              id="tab-switch-alert-title"
              className="mt-1 font-dossier text-2xl text-white"
            >
              {popup.hardLocked
                ? 'WORKBENCH HARD-LOCKED!'
                : 'YOU HAVE SWITCHED YOUR SCREEN!'}
            </h2>
          </div>
        </div>

        {/* Prominent Switch Counter */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-red-500/50 bg-red-950/60 px-4 py-3">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-red-300">
              TOTAL TAB / SCREEN SWITCHES
            </div>
            <div className="mt-0.5 text-xs text-red-100/90">
              {popup.hardLocked
                ? '3+ switches reached — Mentor PIN or Admin CCTV Unlock required to continue'
                : popup.switchNumber === 2
                ? '2nd Warning (10s lock) — 3rd switch will HARD-LOCK your Workbench!'
                : '1st Warning (5s lock) — Stay inside the Case #404 window'}
            </div>
          </div>
          <div className="ml-3 flex h-14 min-w-14 shrink-0 items-center justify-center rounded-xl border-2 border-red-400 bg-red-500 px-3 font-mono text-2xl font-black text-white tabular-nums">
            {popup.switchNumber}
          </div>
        </div>

        {/* Incident Details */}
        <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-[#0B0E14] p-3.5 text-xs text-slate-200">
          <div className="flex items-center gap-2 font-mono text-[11px] text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {popup.source === 'tab' ? 'Browser Tab Switch Detected' : 'Window Focus Lost'}
              {popup.awaySeconds !== null ? ` · Away for ${popup.awaySeconds}s` : ''}
            </span>
          </div>
          <p className="text-slate-300">{popup.reason}.</p>
          <div className="flex items-center gap-1.5 pt-1 font-mono text-[10px] text-slate-400">
            <Camera className="h-3.5 w-3.5 text-red-400 shrink-0" />
            <span>
              Logged at{' '}
              {new Date(popup.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}{' '}
              with live CCTV frame to Chief Inspector.
            </span>
          </div>
        </div>

        {popup.hardLocked ? (
          <form onSubmit={handleMentorUnlock} className="mt-4 space-y-2.5">
            <label className="block font-mono text-[11px] font-bold uppercase text-amber-300">
              Mentor / Chief Inspector Unlock PIN Required
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  data-mentor-unlock-input="1"
                  value={mentorPin}
                  onChange={(e) => setMentorPin(e.target.value.toUpperCase())}
                  placeholder="Enter Mentor PIN / Passcode..."
                  className="w-full rounded-xl border border-red-500/40 bg-[#0B0E14] py-2.5 pl-9 pr-3 font-mono text-xs text-amber-300 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={verifying || !mentorPin.trim()}
                className="btn-press rounded-xl bg-amber-400 px-4 py-2.5 font-mono text-xs font-bold uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-45"
              >
                {verifying ? 'Checking...' : 'Unlock'}
              </button>
            </div>
            {pinError && (
              <p className="font-mono text-[11px] text-red-300">{pinError}</p>
            )}
            <p className="text-center font-mono text-[10px] text-slate-400">
              Or ask the Chief Inspector to click &quot;Unlock Squad&quot; from the Admin CCTV Wall.
            </p>
          </form>
        ) : (
          <button
            type="button"
            disabled={remainingCooldown > 0}
            onClick={handleConfirm}
            className="btn-press mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 py-3 font-mono text-xs font-bold uppercase tracking-wider text-white hover:bg-red-400 disabled:cursor-not-allowed disabled:bg-red-950 disabled:text-red-300"
          >
            {remainingCooldown > 0 ? (
              <>
                <Clock className="h-4 w-4 animate-spin" />
                <span>LOCKED FOR {remainingCooldown}s — STAY ON SCREEN</span>
              </>
            ) : (
              <>
                <Maximize className="h-4 w-4" />
                <span>I Understand — Return to Case #404</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
