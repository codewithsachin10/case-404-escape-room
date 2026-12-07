import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Coins,
  FileWarning,
  Fingerprint,
  Lock,
  Maximize,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { EXHIBITS } from '../engine/exhibits.js';
import { preloadStudentLogin, preloadWorkbench } from '../App.js';

const SECRET_PHRASE = 'start the case';

export function LandingPortal() {
  const navigate = useNavigate();
  const bufferRef = useRef('');
  const unlockedRef = useRef(false);
  const [unlocking, setUnlocking] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (unlockedRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Backspace') {
        bufferRef.current = bufferRef.current.slice(0, -1);
        return;
      }

      if (e.key.length === 1) {
        const nextChar = e.key === ' ' ? ' ' : e.key.toLowerCase();
        const combined = (bufferRef.current + nextChar).replace(/\s+/g, ' ');
        bufferRef.current = combined.slice(-40);

        if (bufferRef.current.trimStart().endsWith(SECRET_PHRASE)) {
          unlockedRef.current = true;
          preloadStudentLogin();
          preloadWorkbench();
          sessionStorage.setItem('case404_secret_unlocked', '1');
          setUnlocking(true);
          setTimeout(() => {
            navigate('/login');
          }, 750);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  const handleSurfaceTap = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div
      onClick={handleSurfaceTap}
      className="corkboard-grid min-h-[calc(100vh-66px)] pb-16 select-none"
    >
      {/* Secret Phrase Decryption Overlay */}
      {unlocking && (
        <div className="unlock-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/95 backdrop-blur-md">
          <div className="rounded-2xl border border-emerald-500/50 bg-[#141923] px-8 py-7 text-center shadow-[0_0_50px_rgba(16,185,129,0.25)]">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/50 bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">
              CLEARANCE VERIFIED
            </div>
            <h2 className="mt-1 font-dossier text-2xl text-[#F3E8D2]">
              CASE #404 FILE UNSEALED
            </h2>
            <p className="mt-2 font-mono text-xs text-slate-400">
              Opening Detective Squad Check-In...
            </p>
          </div>
        </div>
      )}

      {/* Hero Case Introduction */}
      <section className="relative overflow-hidden border-b border-slate-800/80 bg-[#0D1119]/85">
        <div className="mx-auto max-w-6xl px-4 py-12 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 font-mono text-xs text-amber-300">
              <Fingerprint className="h-3.5 w-3.5" />
              <span>IEEE SOCIETY · APP DEVELOPMENT TEAM · 90-MIN BUG HUNT</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-[#141923] px-3 py-1 font-mono text-[11px] text-amber-300">
              <Maximize className="h-3.5 w-3.5" />
              <span>Please maintain Fullscreen mode during the event</span>
            </div>
          </div>

          <div className="space-y-4">
            <h1 className="font-dossier text-4xl leading-tight tracking-wide text-[#F3E8D2] sm:text-5xl">
              CASE #404: THE ROGUE INTERN
            </h1>

            <p className="max-w-3xl text-base leading-relaxed text-slate-300">
              Two hours before the{' '}
              <span className="font-semibold text-amber-300">
                IEEE Campus Fest App
              </span>{' '}
              launch, rogue intern <span className="font-mono text-red-400">M. Vance</span>{' '}
              pushed broken code to production and vanished. Participating detective
              teams must step in as emergency developers, debug five broken screens (
              <strong className="text-white">Exhibits A to E</strong>), and recover
              the 5-letter secret code to save the launch.
            </p>
          </div>

          {/* Quick Facts Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2">
            <div className="rounded-xl border border-slate-800 bg-[#141923]/90 p-3.5">
              <div className="font-mono text-[10px] uppercase text-slate-400">
                Target Audience
              </div>
              <div className="mt-0.5 text-sm font-bold text-slate-100">
                Beginners Welcome
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#141923]/90 p-3.5">
              <div className="font-mono text-[10px] uppercase text-slate-400">
                Team Size
              </div>
              <div className="mt-0.5 text-sm font-bold text-slate-100">
                2–3 Members / Squad
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#141923]/90 p-3.5">
              <div className="font-mono text-[10px] uppercase text-slate-400">
                Environment
              </div>
              <div className="mt-0.5 text-sm font-bold text-emerald-400">
                Zero-Install Browser IDE
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#141923]/90 p-3.5">
              <div className="font-mono text-[10px] uppercase text-slate-400">
                Event Format
              </div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">
                5 Exhibits · 90 Minutes
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Dossier Details: 5 Exhibits + Timeline + Hint Economy */}
      <div className="mx-auto max-w-6xl px-4 pt-10 space-y-10">
        {/* THE 5 EVIDENCE ROOMS */}
        <section>
          <div className="mb-4">
            <h2 className="font-dossier text-2xl text-[#F3E8D2]">
              THE 5 EVIDENCE ROOMS
            </h2>
            <p className="text-sm text-slate-400">
              Each screen is a locked room (Exhibits A to E). Solving an exhibit unlocks the next room and reveals one secret letter.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {EXHIBITS.map((ex) => (
              <div
                key={ex.id}
                className="stagger-card card-hover flex flex-col justify-between rounded-xl border border-slate-800 bg-[#141923]/95 p-4 hover:border-amber-500/40"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-amber-400">
                      {ex.codeName}
                    </span>
                    <Lock className="h-3.5 w-3.5 text-slate-500" />
                  </div>
                  <h3 className="font-semibold text-slate-100">{ex.title}</h3>
                  <div className="mt-1 inline-block rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                    {ex.category}
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                    {ex.briefing}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-800/80 pt-2.5 font-mono text-[10px] text-slate-500">
                  Concept: <span className="text-slate-300">{ex.conceptLearned}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 90-MINUTE INVESTIGATION TIMELINE & HINT TOKEN ECONOMY */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-[#141923] p-6">
            <div className="mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-400" />
              <h2 className="font-dossier text-xl text-[#F3E8D2]">
                90-MINUTE INVESTIGATION TIMELINE
              </h2>
            </div>

            <div className="space-y-3">
              {[
                {
                  time: '0:00 – 0:15',
                  title: 'Check-in & Briefing',
                  desc: 'Team formation (2–3 members), Rogue Intern storyline intro, rules overview, and sandbox check-in.',
                },
                {
                  time: '0:15 – 1:15',
                  title: 'The Bug Hunt (60-Min Investigation)',
                  desc: 'Teams race through Exhibits A to E with mentors circulating and a live progress leaderboard projected.',
                },
                {
                  time: '1:15 – 1:30',
                  title: 'Debrief & Prizes',
                  desc: 'Quick walkthrough of the trickiest bug, winner announcement, and IEEE Society wrap-up.',
                },
              ].map((slot) => (
                <div
                  key={slot.time}
                  className="flex gap-4 rounded-xl border border-slate-800/90 bg-[#0B0E14] p-3.5"
                >
                  <span className="shrink-0 font-mono text-xs font-bold text-amber-400">
                    {slot.time}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-100">
                      {slot.title}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{slot.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#141923] p-6">
            <div className="mb-4 flex items-center gap-2">
              <Coins className="h-5 w-5 text-amber-400" />
              <h2 className="font-dossier text-xl text-[#F3E8D2]">
                HINT TOKEN ECONOMY (3 TOKENS / SQUAD)
              </h2>
            </div>

            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5">
                <div>
                  <div className="font-mono text-xs font-bold text-emerald-300">
                    FORENSICS (FREE · 0 TOKENS)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Points to the exact file and area of code where the bug is located.
                  </p>
                </div>
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
              </div>

              <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5">
                <div>
                  <div className="font-mono text-xs font-bold text-amber-300">
                    WITNESS (1 TOKEN)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Explains <em>why</em> the bug happens in beginner-friendly terms.
                  </p>
                </div>
                <FileWarning className="h-4 w-4 shrink-0 text-amber-400" />
              </div>

              <div className="flex items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-950/20 p-3.5">
                <div>
                  <div className="font-mono text-xs font-bold text-red-300">
                    TIP-OFF (2 TOKENS)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Flags the exact line in your editor and gives the direct clue toward the fix.
                  </p>
                </div>
                <Users className="h-4 w-4 shrink-0 text-red-400" />
              </div>

              <p className="pt-1 font-mono text-[11px] text-slate-400">
                Winning Criteria: First team to solve Exhibits A–E and reveal the secret code wins. Unused Clue Tokens serve as the tie-breaker.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
