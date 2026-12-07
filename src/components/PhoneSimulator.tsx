import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  AlertOctagon,
  BatteryCharging,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Smartphone,
  Wifi,
  Zap,
} from 'lucide-react';
import type { ExhibitDefinition } from '../engine/exhibits.js';

interface ErrorBoundaryProps {
  resetKey: string;
  onRuntimeError: (msg: string) => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: string | null;
}

class SandboxErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error: error.stack || error.message };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onRuntimeError(
      `${error.name}: ${error.message}\n${info.componentStack?.trim() ?? ''}`
    );
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-xl border border-red-500/60 bg-red-950/60 p-4 text-xs text-red-200">
          <div className="mb-2 flex items-center gap-2 font-mono font-bold text-red-400">
            <AlertOctagon className="h-4 w-4" />
            <span>APP CRASHED (RUNTIME ERROR)</span>
          </div>
          <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-red-200/90">
            {this.state.error}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

interface PhoneSimulatorProps {
  exhibit: ExhibitDefinition;
  RenderedComponent: React.ComponentType | null;
  compileError: string | null;
  runtimeCrash: string | null;
  onDismissCrash: () => void;
  onRuntimeError: (msg: string) => void;
  isRoomCleared: boolean;
  isCaseClosed: boolean;
  victoryFlag: string | null;
  onNextRoom: () => void;
  resetKey: string;
}

export function PhoneSimulator({
  exhibit,
  RenderedComponent,
  compileError,
  runtimeCrash,
  onDismissCrash,
  onRuntimeError,
  isRoomCleared,
  isCaseClosed,
  victoryFlag,
  onNextRoom,
  resetKey,
}: PhoneSimulatorProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-[#090C11] p-4">
      <div className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-amber-400/90">
        <Smartphone className="h-3.5 w-3.5" />
        <span>Confiscated Device · Live Preview</span>
      </div>

      {/* Smartphone Bezel */}
      <div className="relative flex h-[560px] w-full max-w-[336px] flex-col overflow-hidden rounded-[34px] border-[3px] border-slate-700 bg-[#0D1119] shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        {/* Top Notch + Status Bar */}
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#080B10] px-5 py-2.5 text-[10px] font-mono text-slate-400">
          <span>22:04</span>
          <div className="h-3 w-20 rounded-full bg-slate-900 border border-slate-800" />
          <div className="flex items-center gap-1.5">
            <Wifi className="h-3 w-3 text-emerald-400" />
            <BatteryCharging className="h-3.5 w-3.5 text-amber-400" />
          </div>
        </div>

        {/* App Header Bar (Matches Expo Snack Screenshot) */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B101B] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />
            <span className="font-mono text-[11px] font-bold tracking-wider text-sky-300">
              BROKEN APP ESCAPE ROOM
            </span>
          </div>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-amber-300">
            {exhibit.label}/E
          </span>
        </div>

        {/* Live App Screen Viewport */}
        <div className="relative flex-1 overflow-y-auto bg-[#0F1522] p-3.5">
          {compileError ? (
            <div className="rounded-xl border border-red-500/60 bg-red-950/50 p-3.5 text-xs text-red-200">
              <div className="mb-1.5 flex items-center gap-2 font-mono font-bold text-red-400">
                <AlertOctagon className="h-4 w-4 shrink-0" />
                <span>SYNTAX / COMPILE ERROR</span>
              </div>
              <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed">
                {compileError}
              </pre>
            </div>
          ) : runtimeCrash ? (
            <div className="rounded-xl border border-red-500 bg-red-950/75 p-4 text-xs text-red-100 shadow-lg">
              <div className="mb-2 flex items-center gap-2 font-mono font-bold text-red-300">
                <AlertOctagon className="h-4 w-4 shrink-0" />
                <span>APP CRASHED!</span>
              </div>
              <p className="mb-2 text-[11px] text-red-200/80">
                Inspect the Forensic Console below for the full stack trace:
              </p>
              <pre className="mb-3 whitespace-pre-wrap break-words rounded bg-black/50 p-2 font-mono text-[10.5px] text-red-300">
                {runtimeCrash}
              </pre>
              <button
                type="button"
                onClick={onDismissCrash}
                className="btn-press w-full rounded-lg bg-red-500 py-2 font-mono text-xs font-bold text-white hover:bg-red-400"
              >
                RELOAD SCREEN
              </button>
            </div>
          ) : RenderedComponent ? (
            <SandboxErrorBoundary
              resetKey={resetKey}
              onRuntimeError={onRuntimeError}
            >
              <RenderedComponent />
            </SandboxErrorBoundary>
          ) : null}

          {/* Cleared Banner when reviewing an already-cleared room */}
          {isRoomCleared && !isCaseClosed && (
            <div className="stamp-enter mt-3 rounded-xl border border-emerald-500/50 bg-emerald-950/50 p-3 text-center">
              <div className="mb-1 inline-flex items-center gap-1.5 font-dossier text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>EXHIBIT {exhibit.label} SOLVED</span>
              </div>
              <p className="mb-2.5 text-[11px] text-emerald-200/80">
                Letter <strong className="font-mono text-amber-300">[{exhibit.letter}]</strong> logged to your Evidence Notebook!
              </p>
              {exhibit.id < 5 && (
                <button
                  type="button"
                  onClick={onNextRoom}
                  className="btn-press inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-500 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <span>PROCEED TO EXHIBIT {String.fromCharCode(65 + exhibit.id)}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* Case Closed Victory Card */}
          {isCaseClosed && exhibit.id === 5 && (
            <div className="stamp-enter mt-3 rounded-xl border-2 border-emerald-400 bg-emerald-950/70 p-4 text-center shadow-[0_0_25px_rgba(16,185,129,0.25)]">
              <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="stamp-closed mx-auto mb-2 inline-block px-3 py-1 text-xs">
                CASE CLOSED
              </div>
              <p className="mb-1 text-xs font-semibold text-emerald-100">
                Secret Code Unlocked: <span className="font-mono text-amber-300">D-E-B-U-G</span>
              </p>
              <p className="mb-2 rounded bg-black/40 px-2 py-1 font-mono text-[11px] text-amber-300">
                {victoryFlag || 'IEEE{DEBUG_CASE_404}'}
              </p>
              <p className="text-[11px] text-emerald-200/80">
                Stay in Fullscreen and await the host debrief!
              </p>
            </div>
          )}
        </div>

        {/* Bottom Home Indicator */}
        <div className="flex justify-center bg-[#080B10] py-2">
          <div className="h-1 w-24 rounded-full bg-slate-700" />
        </div>
      </div>
    </div>
  );
}
