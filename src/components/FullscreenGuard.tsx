import React, { useEffect, useRef, useState } from 'react';
import { Maximize, ShieldAlert } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useEvent } from '../services/syncClient.js';
import { useScreenShare } from '../contexts/ScreenShareContext.js';

const STUDENT_ROUTES = new Set(['/', '/login', '/rules', '/play']);

export function FullscreenGuard() {
  const { pathname } = useLocation();
  const isStudentRoute = STUDENT_ROUTES.has(pathname);
  const { currentTeam, snapshot, logProctorEvent } = useEvent();
  const { captureNow } = useScreenShare();

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : true
  );
  const [exitedAfterEnter, setExitedAfterEnter] = useState(false);
  const hasEnteredOnceRef = useRef(false);
  const lastExitLogAtRef = useRef(0);

  useEffect(() => {
    const syncState = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) {
        hasEnteredOnceRef.current = true;
        setExitedAfterEnter(false);
      } else {
        const shouldReportExit =
          hasEnteredOnceRef.current || (pathname === '/play' && Boolean(currentTeam));
        if (shouldReportExit) {
          setExitedAfterEnter(true);
          const now = Date.now();
          if (
            (pathname === '/play' || pathname === '/rules') &&
            currentTeam &&
            now - lastExitLogAtRef.current > 1500
          ) {
            lastExitLogAtRef.current = now;
            logProctorEvent({
              type: 'FULLSCREEN_EXIT',
              severity: 'high',
              detail: `Squad exited Fullscreen mode while on ${pathname === '/play' ? 'Workbench' : 'Rules'}.`,
              roomId: currentTeam.currentRoom,
            }).catch(() => {});
            captureNow('event', currentTeam.currentRoom);
            setTimeout(() => captureNow('event', currentTeam.currentRoom), 800);
          }
        }
      }
    };

    syncState();
    document.addEventListener('fullscreenchange', syncState);
    return () => document.removeEventListener('fullscreenchange', syncState);
  }, [captureNow, currentTeam, logProctorEvent, pathname]);

  const strictWorkbenchLock =
    pathname === '/play' && snapshot.settings.strictLockdown !== false;

  if (!isStudentRoute || isFullscreen || strictWorkbenchLock) return null;

  const enterFullscreen = () => {
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const isUrgentExit = exitedAfterEnter || pathname !== '/';

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print toast-enter fixed bottom-4 right-4 z-50 max-w-sm"
    >
      <div
        className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-md ${
          isUrgentExit
            ? 'border-red-500/70 bg-red-950/90 text-red-100'
            : 'border-amber-500/50 bg-[#141923]/95 text-slate-100'
        }`}
      >
        <ShieldAlert
          className={`h-4 w-4 shrink-0 ${
            isUrgentExit ? 'text-red-400 animate-pulse' : 'text-amber-400'
          }`}
        />
        <div className="min-w-0 flex-1 text-xs leading-snug">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
            {isUrgentExit ? 'Fullscreen Exited' : 'Fullscreen Required'}
          </div>
          <p className="text-[11px] opacity-90">
            {isUrgentExit
              ? 'Please switch back to Fullscreen mode to continue the case.'
              : 'Maintain Fullscreen mode throughout Case #404.'}
          </p>
        </div>
        <button
          type="button"
          onClick={enterFullscreen}
          className="btn-press inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 font-mono text-[11px] font-bold text-slate-950 hover:bg-amber-300"
        >
          <Maximize className="h-3 w-3" />
          <span>{isUrgentExit ? 'Switch Back' : 'Fullscreen'}</span>
        </button>
      </div>
    </div>
  );
}
