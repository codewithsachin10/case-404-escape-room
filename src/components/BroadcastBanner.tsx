import React from 'react';
import { Radio, X, AlertTriangle, Siren } from 'lucide-react';
import { useEvent } from '../services/syncClient.js';

export function BroadcastBanner() {
  const { activeBroadcast, dismissBroadcast } = useEvent();
  if (!activeBroadcast) return null;

  const styles =
    activeBroadcast.severity === 'urgent'
      ? 'bg-red-950/90 border-red-500 text-red-100'
      : activeBroadcast.severity === 'warning'
      ? 'bg-amber-950/90 border-amber-500 text-amber-100'
      : 'bg-slate-900/95 border-amber-500/60 text-slate-100';

  const Icon =
    activeBroadcast.severity === 'urgent'
      ? Siren
      : activeBroadcast.severity === 'warning'
      ? AlertTriangle
      : Radio;

  return (
    <div className={`no-print toast-enter border-b px-4 py-2.5 ${styles}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2.5">
          <Icon className="h-4 w-4 shrink-0 text-amber-400 animate-pulse" />
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
            HQ DISPATCH:
          </span>
          <span className="font-medium">{activeBroadcast.message}</span>
        </div>
        <button
          type="button"
          onClick={dismissBroadcast}
          className="btn-press rounded p-1 opacity-75 hover:bg-white/10 hover:opacity-100"
          aria-label="Dismiss broadcast"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
