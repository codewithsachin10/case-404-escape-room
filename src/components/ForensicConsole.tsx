import React from 'react';
import { Terminal, Trash2, AlertCircle, CheckCircle2, Info } from 'lucide-react';

export interface ConsoleEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'success';
  text: string;
}

interface ForensicConsoleProps {
  entries: ConsoleEntry[];
  onClear: () => void;
}

export function ForensicConsole({ entries, onClear }: ForensicConsoleProps) {
  return (
    <div className="flex h-full flex-col border-t border-slate-800 bg-[#080B10]">
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#101520] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-300">
            Forensic Console & Stack Trace
          </span>
          {entries.some((e) => e.level === 'error') && (
            <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] text-red-300">
              ERROR DETECTED
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
        >
          <Trash2 className="h-3 w-3" />
          Clear
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 font-mono text-xs space-y-1.5">
        {entries.length === 0 ? (
          <div className="text-slate-500 italic">
            Listening for runtime logs, button triggers, and stack traces...
          </div>
        ) : (
          entries.map((entry) => {
            const badgeColor =
              entry.level === 'error'
                ? 'text-red-400 bg-red-950/50 border-red-500/40'
                : entry.level === 'warn'
                ? 'text-amber-300 bg-amber-950/40 border-amber-500/40'
                : entry.level === 'success'
                ? 'text-emerald-300 bg-emerald-950/40 border-emerald-500/40'
                : 'text-slate-300 bg-slate-900/60 border-slate-800';

            const Icon =
              entry.level === 'error'
                ? AlertCircle
                : entry.level === 'success'
                ? CheckCircle2
                : Info;

            return (
              <div
                key={entry.id}
                className={`rounded border px-2.5 py-1.5 ${badgeColor}`}
              >
                <div className="flex items-start gap-2">
                  <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 text-[10px] opacity-60">
                      [{entry.timestamp}]
                    </span>
                    <pre className="inline whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed">
                      {entry.text}
                    </pre>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
