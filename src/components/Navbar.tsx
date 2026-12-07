import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ShieldAlert,
  Trophy,
  SlidersHorizontal,
  Award,
  Clock,
  Wifi,
  WifiOff,
  FileSearch,
  BookOpen,
} from 'lucide-react';
import {
  formatClock,
  useEvent,
  useRemainingSeconds,
} from '../services/syncClient.js';
import {
  preloadAdminConsole,
  preloadDebrief,
  preloadLeaderboard,
} from '../App.js';

export function Navbar() {
  const { pathname } = useLocation();
  const { snapshot, syncMode, currentTeam } = useEvent();
  const remainingSeconds = useRemainingSeconds();

  const isIntroPage = pathname === '/';
  const isHostRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/leaderboard') ||
    pathname.startsWith('/debrief');
  const isStudentPortal = !isIntroPage && !isHostRoute;

  const hostLinks = [
    { to: '/admin', label: 'Chief Inspector', icon: SlidersHorizontal, preload: preloadAdminConsole },
    { to: '/leaderboard', label: 'Command Board', icon: Trophy, preload: preloadLeaderboard },
    { to: '/debrief', label: 'Debrief', icon: Award, preload: preloadDebrief },
    { to: '/', label: 'Student Intro', icon: FileSearch },
  ];

  const isLowTime = remainingSeconds <= 600 && remainingSeconds > 120;
  const isCriticalTime = remainingSeconds <= 120;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-800/90 bg-[#0B0E14]/95 backdrop-blur-md">
      <div className="h-1.5 w-full crime-tape opacity-90" />
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <Link
          to={isHostRoute ? '/admin' : '/'}
          className="flex items-center gap-3 group"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 group-hover:border-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-dossier text-base tracking-wide text-amber-400">
                CASE #404
              </span>
              <span className="hidden sm:inline-block rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-slate-300">
                IEEE SOCIETY
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-tight">
              The Broken App Escape Room
            </p>
          </div>
        </Link>

        {/* Host-only navigation (completely hidden on Student routes & Intro) */}
        {isHostRoute && (
          <nav className="flex items-center gap-1 overflow-x-auto">
            {hostLinks.map((item) => {
              const active = pathname === item.to;
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onMouseEnter={() => item.preload?.()}
                  onFocus={() => item.preload?.()}
                  className={`btn-press flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right Status Strip */}
        <div className="flex items-center gap-2.5">
          {isStudentPortal && pathname === '/play' && (
            <Link
              to="/rules"
              className="btn-press flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#141923] px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-amber-400/50 hover:text-amber-300"
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Rules</span>
            </Link>
          )}

          {isStudentPortal && currentTeam && (
            <div className="hidden md:flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#141923] px-2.5 py-1 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  currentTeam.disqualified ? 'bg-red-500' : 'bg-emerald-400'
                }`}
              />
              <span className="font-semibold text-slate-200">
                {currentTeam.name}
              </span>
              <span className="font-mono text-[11px] text-amber-400">
                {currentTeam.code}
              </span>
            </div>
          )}

          <div
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
              isCriticalTime
                ? 'border-red-500/60 bg-red-950/60 text-red-300 animate-pulse'
                : isLowTime
                ? 'border-amber-500/60 bg-amber-950/50 text-amber-300'
                : 'border-slate-700 bg-[#141923] text-slate-200'
            }`}
            title={`Event Phase: ${snapshot.phase.toUpperCase()}`}
          >
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span>{formatClock(remainingSeconds)}</span>
          </div>

          {!isIntroPage && (
            <div
              className={`hidden sm:flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                syncMode === 'supabase-realtime' || syncMode === 'socket'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : syncMode === 'supabase-polling'
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              }`}
              title={
                syncMode === 'supabase-realtime'
                  ? 'Connected to Supabase Cloud Realtime'
                  : syncMode === 'supabase-polling'
                  ? 'Connected to Supabase Cloud (5s Polling Fallback)'
                  : syncMode === 'socket'
                  ? 'Connected to Local LAN Socket Server'
                  : 'Local Offline Sync Mode'
              }
            >
              {syncMode === 'offline' ? (
                <>
                  <WifiOff className="h-3 w-3" />
                  <span>LOCAL</span>
                </>
              ) : (
                <>
                  <Wifi className="h-3 w-3" />
                  <span>
                    {syncMode === 'supabase-realtime'
                      ? 'CLOUD LIVE'
                      : syncMode === 'supabase-polling'
                      ? 'CLOUD SYNC'
                      : 'LAN LIVE'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
