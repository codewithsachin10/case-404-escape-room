import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coins,
  Maximize,
  Monitor,
  MonitorOff,
  ShieldAlert,
  Target,
  Users,
} from 'lucide-react';
import { useEvent } from '../services/syncClient.js';
import { useScreenShare } from '../contexts/ScreenShareContext.js';
import { useProctorMonitor } from '../hooks/useProctorMonitor.js';
import { TabSwitchAlertModal } from '../components/TabSwitchAlertModal.js';
import { preloadWorkbench } from '../App.js';

function readFullscreenState(): boolean {
  if (typeof document === 'undefined') return true;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function RulesPage() {
  const navigate = useNavigate();
  const { currentTeam, snapshot, verifyUnlockPin } = useEvent();
  const {
    status: shareStatus,
    startScreenShare,
    captureNow,
    isPromptingShare,
  } = useScreenShare();

  const {
    tabSwitchPopup,
    tabSwitchHardLocked,
    dismissTabSwitchPopup,
    unlockAfterMentorAuth,
  } = useProctorMonitor({
    enabled: Boolean(currentTeam && !currentTeam.disqualified),
    roomId: 1,
    teamId: currentTeam?.id,
    lockInputs: false,
    suspendFocusAlerts: isPromptingShare,
    onTriggerCapture: (tr) => captureNow(tr, 1),
  });

  const [acknowledged, setAcknowledged] = useState(
    () => sessionStorage.getItem('case404_rules_accepted') === '1'
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(readFullscreenState);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(readFullscreenState());
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  if (!currentTeam) {
    return <Navigate to="/login" replace />;
  }

  const strictLockdown = snapshot.settings.strictLockdown !== false;
  const screenCompliant = shareStatus === 'monitor';

  const handleShareScreenStep = async () => {
    if (sharingBusy) return;
    setGateError(null);
    setSharingBusy(true);
    try {
      const ok = await startScreenShare();
      if (!ok) {
        setGateError(
          'Entire Screen share is mandatory. Single-tab sharing, window sharing, or canceling is rejected.'
        );
      }
    } finally {
      setSharingBusy(false);
    }
  };

  const handleLaunchWorkbench = async () => {
    if (!acknowledged || launching || tabSwitchHardLocked || tabSwitchPopup) return;
    setGateError(null);

    if (strictLockdown && !screenCompliant) {
      setGateError('Complete Step 2 first: Share your ENTIRE SCREEN before entering.');
      return;
    }

    setLaunching(true);
    sessionStorage.setItem('case404_rules_accepted', '1');
    preloadWorkbench();

    try {
      if (strictLockdown && !readFullscreenState()) {
        try {
          await document.documentElement.requestFullscreen?.();
        } catch {
          // checked below
        }
        await new Promise((r) => setTimeout(r, 150));
      }

      const fsReady = readFullscreenState();
      setIsFullscreen(fsReady);

      if (strictLockdown && !fsReady) {
        setGateError(
          'Fullscreen Mode was blocked or exited. You cannot proceed without Fullscreen active.'
        );
        return;
      }

      navigate('/play');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="corkboard-grid page-enter min-h-[calc(100vh-66px)] px-4 py-8 pb-16">
      <TabSwitchAlertModal
        popup={tabSwitchPopup}
        onAcknowledge={dismissTabSwitchPopup}
        onVerifyMentorUnlock={verifyUnlockPin}
        onMentorUnlocked={unlockAfterMentorAuth}
      />

      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header Dossier Banner */}
        <div className="rounded-2xl border border-amber-500/40 bg-[#141923] p-6 shadow-2xl">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
                IEEE Society · App Development Team
              </div>
              <h1 className="mt-1 font-dossier text-3xl text-[#F3E8D2]">
                CASE #404: THE ROGUE INTERN
              </h1>
              <p className="mt-0.5 text-sm font-semibold text-slate-300">
                The Broken App Escape Room (Bug Hunt) — Official Rules of the Game
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-[#0B0E14] px-3.5 py-2 text-right font-mono text-xs">
              <div className="text-slate-400">SQUAD</div>
              <div className="font-bold text-amber-300">{currentTeam.name}</div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-950/20 p-4">
            <div className="mb-1 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
              <BookOpen className="h-4 w-4" />
              <span>STORY</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-200">
              A rogue intern pushed broken code to the campus fest app and quit two hours
              before launch. Your team of detectives must fix 5 broken screens (Exhibits A to E)
              and unlock the final secret code to save the launch.
            </p>
          </div>
        </div>

        {/* Rules Sections 1 to 4 */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* 1. TEAMS AND SETUP */}
          <section className="rounded-2xl border border-slate-800 bg-[#141923] p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2.5">
              <Users className="h-4 w-4 text-amber-400" />
              <h2 className="font-dossier text-lg text-[#F3E8D2]">
                1. TEAMS AND SETUP
              </h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
              <li><strong className="text-amber-300">1.1</strong> Each team has 2 or 3 members.</li>
              <li><strong className="text-amber-300">1.2</strong> Each team needs one laptop with a modern web browser. A smartphone is optional.</li>
              <li><strong className="text-amber-300">1.3</strong> Each team chooses a detective team name before starting.</li>
              <li><strong className="text-amber-300">1.4</strong> The event lasts 90 minutes: 15 minutes check-in and briefing, 60 minutes investigation, 15 minutes debrief and prizes.</li>
              <li><strong className="text-amber-300">1.5</strong> The clock starts when the host announces the start of the investigation.</li>
            </ul>
          </section>

          {/* 2. THE MISSION */}
          <section className="rounded-2xl border border-slate-800 bg-[#141923] p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2.5">
              <Target className="h-4 w-4 text-amber-400" />
              <h2 className="font-dossier text-lg text-[#F3E8D2]">
                2. THE MISSION
              </h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
              <li><strong className="text-amber-300">2.1</strong> There are 5 exhibits (rooms). Each exhibit is a broken screen in the fest app.</li>
              <li><strong className="text-amber-300">2.2</strong> Exhibits must be solved in order, from A to E.</li>
              <li><strong className="text-amber-300">2.3</strong> To solve an exhibit, find the bug in the code and fix it by typing the correction yourself.</li>
              <li><strong className="text-amber-300">2.4</strong> Prove the fix works in the phone preview (for example, tap the button or enter the PIN).</li>
              <li><strong className="text-amber-300">2.5</strong> A solved exhibit earns a SOLVED stamp and one letter. The five letters spell the secret code.</li>
              <li><strong className="text-amber-300">2.6</strong> The case is closed when Exhibit E is solved and the final code is revealed.</li>
            </ul>
          </section>

          {/* 3. CLUE TOKENS (HINTS) */}
          <section className="rounded-2xl border border-slate-800 bg-[#141923] p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2.5">
              <Coins className="h-4 w-4 text-amber-400" />
              <h2 className="font-dossier text-lg text-[#F3E8D2]">
                3. CLUE TOKENS (HINTS)
              </h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
              <li><strong className="text-amber-300">3.1</strong> Every team starts with 3 clue tokens.</li>
              <li><strong className="text-amber-300">3.2</strong> Hints can only be used on the exhibit the team is currently solving.</li>
              <li><strong className="text-emerald-300">3.3 Forensics (free):</strong> points to the area of the code where the bug is.</li>
              <li><strong className="text-amber-300">3.4 Witness (1 token):</strong> explains why the bug happens.</li>
              <li><strong className="text-red-300">3.5 Tip-off (2 tokens):</strong> gives the exact line and the fix.</li>
              <li><strong className="text-amber-300">3.6</strong> Tokens cannot be earned back.</li>
              <li><strong className="text-amber-300">3.7</strong> Mentors may only give hints through this token system.</li>
            </ul>
          </section>

          {/* 4. NO AI RULE */}
          <section className="rounded-2xl border border-red-500/40 bg-red-950/15 p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-red-500/30 pb-2.5">
              <ShieldAlert className="h-4 w-4 text-red-400" />
              <h2 className="font-dossier text-lg text-red-200">
                4. NO AI RULE
              </h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-200">
              <li><strong className="text-red-300">4.1</strong> The use of AI is NOT allowed during the investigation. This includes AI chatbots and assistants (such as ChatGPT, Gemini, Copilot, Claude and similar tools), AI code generators and auto-complete tools, and AI answers or summaries inside search engines.</li>
              <li><strong className="text-red-300">4.2</strong> Teams may use normal documentation and general learning resources (for example, how a language feature works), but may not search for the answers to the exhibits.</li>
              <li><strong className="text-red-300">4.3</strong> If a team is caught using AI, the team loses 1 clue token for each instance. If the team has no tokens left, its token count goes below zero and counts against it in the tie-break.</li>
              <li><strong className="text-red-300">4.4</strong> A second offence costs 2 clue tokens. A third offence disqualifies the team.</li>
              <li><strong className="text-red-300">4.5</strong> Mentors may ask any team to explain a fix. A team that cannot explain its own fix may lose clue tokens or face disqualification.</li>
            </ul>
          </section>
        </div>

        {/* Strict 3-Step Sequential Security Launchpad */}
        <div className="rounded-2xl border border-amber-500/40 bg-[#141923] p-5 space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <strong className="font-mono uppercase text-amber-300">
                  Strict Anti-Switch &amp; Fullscreen:
                </strong>{' '}
                Switching tabs or exiting Fullscreen immediately locks the Workbench. 3 switches triggers a permanent Mentor-unlock lockout.
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-100">
              <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <div>
                <strong className="font-mono uppercase text-sky-300">
                  Mandatory Entire Screen Share:
                </strong>{' '}
                Select <strong>Entire Screen</strong> in Chrome&apos;s prompt. Single-tab or window sharing is automatically rejected.
              </div>
            </div>
          </div>

          {/* Step 1: Official Rules Checkbox */}
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-800 bg-[#0B0E14] px-4 py-3 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="h-4 w-4 accent-amber-400"
            />
            <span>
              <strong>Step 1:</strong> We agree to follow all Official Rules (including No-AI, Strict Fullscreen, Tab-Switch Lockout &amp; Entire-Screen Proctoring).
            </span>
          </label>

          {/* Step 2 & Step 3 Sequential Action Row */}
          <div className="grid gap-3 md:grid-cols-2">
            <button
              type="button"
              disabled={!acknowledged || sharingBusy}
              onClick={handleShareScreenStep}
              className={`btn-press flex items-center justify-center gap-2 rounded-xl border px-5 py-3 font-mono text-xs font-bold uppercase transition-colors ${
                screenCompliant
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40'
              }`}
            >
              {screenCompliant ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>Step 2 Complete: Entire Screen Active</span>
                </>
              ) : shareStatus === 'partial' ? (
                <>
                  <MonitorOff className="h-4 w-4 text-red-400" />
                  <span>
                    {sharingBusy
                      ? 'Opening Screen Picker...'
                      : 'Step 2: Tab/Window Rejected — Share Entire Screen'}
                  </span>
                </>
              ) : (
                <>
                  <Monitor className="h-4 w-4" />
                  <span>
                    {sharingBusy
                      ? 'Select Entire Screen...'
                      : 'Step 2: Share Entire Screen (Required)'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={
                !acknowledged ||
                (strictLockdown && !screenCompliant) ||
                launching ||
                Boolean(tabSwitchPopup) ||
                tabSwitchHardLocked
              }
              onMouseEnter={() => preloadWorkbench()}
              onFocus={() => preloadWorkbench()}
              onClick={handleLaunchWorkbench}
              className="btn-press flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-mono text-xs font-bold uppercase text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Maximize className="h-4 w-4" />
              <span>
                {launching
                  ? 'Verifying Lockdown...'
                  : isFullscreen
                  ? 'Step 3: Launch Workbench Now'
                  : 'Step 3: Enter Fullscreen & Launch Workbench'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {gateError && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/60 bg-red-950/50 px-4 py-2.5 font-mono text-xs text-red-200"
            >
              {gateError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
