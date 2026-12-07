import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Coins,
  FolderOpen,
  Lightbulb,
  Lock,
  Monitor,
  MonitorOff,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { EXHIBITS, getExhibitById } from '../engine/exhibits.js';
import { compileExhibit } from '../engine/sandboxCompiler.js';
import { useEvent } from '../services/syncClient.js';
import { useScreenShare } from '../contexts/ScreenShareContext.js';
import { useProctorMonitor } from '../hooks/useProctorMonitor.js';
import type { RoomId } from '../../shared/types.js';
import { RedStringTracker } from '../components/RedStringTracker.js';
import { CodeEditorPane } from '../components/CodeEditorPane.js';
import { ForensicConsole, type ConsoleEntry } from '../components/ForensicConsole.js';
import { PhoneSimulator } from '../components/PhoneSimulator.js';
import { HintLabDrawer } from '../components/HintLabDrawer.js';
import { EvidenceNotebook } from '../components/EvidenceNotebook.js';
import { InterrogationModal } from '../components/InterrogationModal.js';
import { SecurityLockdownGate } from '../components/SecurityLockdownGate.js';
import { TabSwitchAlertModal } from '../components/TabSwitchAlertModal.js';

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function Workbench() {
  const { currentTeam, snapshot, clearRoom, unlockHint, verifyUnlockPin } = useEvent();
  const {
    status: shareStatus,
    isPromptingShare,
    startScreenShare,
    captureNow,
    setActiveRoomForCapture,
  } = useScreenShare();

  const [activeRoom, setActiveRoom] = useState<RoomId>(() => {
    const cur = currentTeam?.currentRoom;
    if (cur && cur >= 1 && cur <= 5) return cur as RoomId;
    return 1;
  });

  useEffect(() => {
    setActiveRoomForCapture(activeRoom);
  }, [activeRoom, setActiveRoomForCapture]);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  });

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const {
    reportEvent,
    recentViolation,
    dismissViolation,
    strikeCount,
    tabSwitchCount,
    tabSwitchPopup,
    tabSwitchHardLocked,
    dismissTabSwitchPopup,
    unlockAfterMentorAuth,
  } = useProctorMonitor({
    enabled: Boolean(currentTeam && !currentTeam.disqualified),
    roomId: activeRoom,
    teamId: currentTeam?.id,
    lockInputs: true,
    suspendFocusAlerts: isPromptingShare,
    onTriggerCapture: (tr) => captureNow(tr, activeRoom),
  });

  const [pendingSolve, setPendingSolve] = useState<{
    roomId: RoomId;
    victoryFlag?: string;
  } | null>(null);

  // Keep activeRoom synced if team checks in or advances
  useEffect(() => {
    if (currentTeam && currentTeam.currentRoom >= 1 && currentTeam.currentRoom <= 5) {
      setActiveRoom((prev) => {
        const maxUnlocked = Math.min(5, Object.keys(currentTeam.clearedRooms).length + 1);
        return prev > maxUnlocked ? (maxUnlocked as RoomId) : prev;
      });
    }
  }, [currentTeam]);

  const exhibit = useMemo(() => getExhibitById(activeRoom), [activeRoom]);

  const storageKey = `case404_files_${currentTeam?.id ?? 'guest'}_room_${activeRoom}`;

  const [files, setFiles] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved) as Record<string, string>;
    } catch {
      // ignore
    }
    return { ...exhibit.starterFiles };
  });

  const [activeFile, setActiveFile] = useState<string>(exhibit.entryFile);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [runtimeCrash, setRuntimeCrash] = useState<string | null>(null);
  const [hintDrawerOpen, setHintDrawerOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [unreadClue, setUnreadClue] = useState(false);

  // Reload files when switching rooms or team
  useEffect(() => {
    let loaded = { ...exhibit.starterFiles };
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        loaded = { ...exhibit.starterFiles, ...(JSON.parse(saved) as Record<string, string>) };
      }
    } catch {
      // ignore
    }
    setFiles(loaded);
    setActiveFile(exhibit.entryFile);
    setRuntimeCrash(null);
  }, [exhibit, storageKey]);

  const appendConsole = useCallback(
    (level: ConsoleEntry['level'], text: string) => {
      setConsoleEntries((prev) =>
        [
          {
            id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            timestamp: nowTimeLabel(),
            level,
            text,
          },
          ...prev,
        ].slice(0, 40)
      );
    },
    []
  );

  // Listen for runtime errors dispatched from TouchableOpacity in rnShim.tsx
  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<string>;
      const msg = custom.detail || 'Unknown runtime error';
      setRuntimeCrash(msg);
      appendConsole('error', msg);
    };
    window.addEventListener('sandbox-runtime-error', handler);
    return () => window.removeEventListener('sandbox-runtime-error', handler);
  }, [appendConsole]);

  const handleChangeCode = useCallback(
    (filename: string, nextCode: string) => {
      setRuntimeCrash(null);
      setFiles((prev) => {
        const updated = { ...prev, [filename]: nextCode };
        try {
          localStorage.setItem(storageKey, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    },
    [storageKey]
  );

  const handleResetFile = useCallback(
    (filename: string) => {
      const original = exhibit.starterFiles[filename];
      if (original === undefined) return;
      handleChangeCode(filename, original);
      appendConsole('info', `Restored ${filename} to original broken starter code.`);
    },
    [appendConsole, exhibit.starterFiles, handleChangeCode]
  );

  const handleRoomSolved = useCallback(
    async (roomId: number, victoryFlag?: string) => {
      const targetId = roomId as RoomId;
      if (currentTeam?.clearedRooms[targetId]) {
        return;
      }
      setPendingSolve({ roomId: targetId, victoryFlag });
    },
    [currentTeam?.clearedRooms]
  );

  const handleRuntimeError = useCallback(
    (stack: string) => {
      setRuntimeCrash(stack);
      appendConsole('error', stack);
    },
    [appendConsole]
  );

  const compiled = useMemo(() => {
    return compileExhibit(files, {
      roomId: activeRoom,
      onRoomSolved: handleRoomSolved,
      onLog: (msg) => appendConsole('info', msg),
      onRuntimeError: handleRuntimeError,
    });
  }, [activeRoom, appendConsole, files, handleRoomSolved, handleRuntimeError]);

  // Hint state for active exhibit
  const unlockedHints = currentTeam?.hintsUnlocked ?? {};
  const freeUnlocked = Boolean(unlockedHints[`${activeRoom}:0`]);
  const tier2Unlocked = Boolean(unlockedHints[`${activeRoom}:2`]);
  const hint2 = exhibit.hints[2];
  const buggyFileHint = freeUnlocked ? exhibit.bugFile : null;
  const highlightedFile = tier2Unlocked ? hint2.targetFile ?? null : null;
  const highlightedLine = tier2Unlocked ? hint2.targetLine ?? null : null;

  const isRoomCleared = Boolean(currentTeam?.clearedRooms[activeRoom]);
  const isCaseClosed = Boolean(currentTeam?.finishedAt);
  const strictLockdown = snapshot.settings.strictLockdown !== false;
  const isLockedOut =
    (strictLockdown && (!isFullscreen || shareStatus !== 'monitor') && !currentTeam?.disqualified) ||
    Boolean(tabSwitchPopup) ||
    tabSwitchHardLocked;

  // Block keyboard navigation/actions underneath while locked out (except Mentor Unlock PIN input)
  useEffect(() => {
    if (!isLockedOut) return;
    const blockKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-mentor-unlock-input="1"]')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    return () => window.removeEventListener('keydown', blockKeys, true);
  }, [isLockedOut]);

  if (!currentTeam) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="relative flex h-[calc(100vh-66px)] flex-col bg-[#0B0E14]">
      <SecurityLockdownGate
        strictLockdown={strictLockdown && !currentTeam.disqualified && !tabSwitchPopup && !tabSwitchHardLocked}
        isFullscreen={isFullscreen}
        shareStatus={shareStatus}
        onStartScreenShare={startScreenShare}
      />

      <TabSwitchAlertModal
        popup={tabSwitchPopup}
        onAcknowledge={dismissTabSwitchPopup}
        onVerifyMentorUnlock={verifyUnlockPin}
        onMentorUnlocked={unlockAfterMentorAuth}
      />

      {currentTeam.disqualified && (
        <div className="flex items-center justify-center gap-2 border-b border-red-500 bg-red-950/85 px-4 py-2 font-mono text-xs font-bold text-red-200">
          <ShieldAlert className="h-4 w-4 text-red-400 shrink-0" />
          <span>
            SQUAD DISQUALIFIED — 3rd No-AI Rule Offence recorded by Host.
          </span>
        </div>
      )}

      {recentViolation && !isLockedOut && (
        <div
          role="alert"
          className="toast-enter flex items-center justify-between gap-3 border-b border-red-500/70 bg-red-950/90 px-4 py-2 font-mono text-xs text-red-100"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-400 animate-pulse" />
            <span className="truncate font-bold text-red-200">
              PROCTOR STRIKE #{strikeCount} ({recentViolation.type.replace(/_/g, ' ')}):
            </span>
            <span className="truncate text-red-100/90">
              {recentViolation.message} — Live screenshot sent to Chief Inspector.
            </span>
          </div>
          <button
            type="button"
            onClick={dismissViolation}
            aria-label="Dismiss alert"
            className="btn-press rounded p-1 text-red-300 hover:bg-red-900/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {shareStatus !== 'monitor' && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 text-xs ${
            shareStatus === 'partial'
              ? 'border-amber-500/40 bg-amber-950/40 text-amber-200'
              : 'border-red-500/50 bg-red-950/50 text-red-200'
          }`}
        >
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <MonitorOff className="h-3.5 w-3.5 shrink-0" />
            <span>
              {shareStatus === 'partial'
                ? 'Screen Proctor Alert: You shared a single tab/window. Please share your ENTIRE SCREEN.'
                : 'Screen Proctoring Inactive: Share your ENTIRE SCREEN to stay compliant.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => startScreenShare()}
            className="btn-press inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-950 hover:bg-amber-300"
          >
            <Monitor className="h-3 w-3" />
            <span>Share Entire Screen</span>
          </button>
        </div>
      )}

      {isLockedOut ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center text-slate-400">
          <Lock className="h-10 w-10 text-red-400" />
          <div className="font-mono text-xs font-bold uppercase tracking-widest text-red-300">
            SECURITY LOCKDOWN — EVIDENCE VAULT SEALED
          </div>
          <p className="max-w-md text-xs text-slate-500">
            Evidence code, phone simulator, and Clue Lab are unmounted until Entire Screen sharing, Fullscreen mode, and Proctor clearance are restored.
          </p>
        </div>
      ) : (
        <>
      {/* Workbench Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#121722] px-4 py-2">
        <RedStringTracker
          team={currentTeam}
          activeRoom={activeRoom}
          onSelectRoom={(id) => setActiveRoom(id)}
        />

        <div className="flex flex-wrap items-center gap-2">
          {tabSwitchCount > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/60 bg-red-500/15 px-2 py-1 font-mono text-[10px] font-bold text-red-300 tabular-nums"
              title="Total screen/tab switches recorded in this session"
            >
              <ShieldAlert className="h-3 w-3" />
              <span>Switches: {tabSwitchCount}</span>
            </span>
          )}
          {shareStatus === 'monitor' && isFullscreen && (
            <span
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-300"
              title="Top-High Proctoring & Entire Screen Lock active"
            >
              <ShieldCheck className="h-3 w-3" />
              <span>TOP-HIGH LOCK ON</span>
            </span>
          )}
          {shareStatus === 'monitor' && !isFullscreen && (
            <span
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-300"
              title="Entire screen live monitoring active"
            >
              <Monitor className="h-3 w-3" />
              <span>CCTV ON</span>
            </span>
          )}
          {/* 5-Letter Secret Code Progress (D-E-B-U-G) */}
          <div
            className="hidden xl:flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 py-1"
            title="Secret Code Letters (Solve Exhibits A–E to reveal)"
          >
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              CODE:
            </span>
            {EXHIBITS.map((ex) => {
              const solved = Boolean(currentTeam.clearedRooms[ex.id]);
              return (
                <span
                  key={ex.id}
                  className={`flex h-6 w-6 items-center justify-center rounded border font-mono text-xs font-bold ${
                    solved
                      ? 'letter-reveal border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-800 bg-[#141923] text-slate-600'
                  }`}
                >
                  {solved ? ex.letter : '?'}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setNotebookOpen(true);
              setUnreadClue(false);
            }}
            className="btn-press relative flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1A2232] px-3 py-1.5 font-mono text-xs font-semibold text-[#F3E8D2] hover:border-amber-400/60"
          >
            <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
            <span>Evidence ({Object.keys(currentTeam.clearedRooms ?? {}).length}/5)</span>
            {unreadClue && (
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setHintDrawerOpen(true)}
            className="btn-press flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-bold text-amber-300 hover:bg-amber-500/25"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Clue Lab</span>
            <span
              className={`ml-1 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] ${
                currentTeam.hintTokens < 0
                  ? 'bg-red-500 text-white'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              <Coins className="h-2.5 w-2.5" />
              {currentTeam.hintTokens}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split-Pane Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left: Code Editor + Forensic Console */}
        <div className="flex min-h-[420px] flex-col border-b border-slate-800 lg:col-span-7 xl:col-span-8 lg:border-b-0 lg:border-r">
          <div className="min-h-0 flex-[2.2]">
            <CodeEditorPane
              files={files}
              activeFile={activeFile}
              onSelectFile={setActiveFile}
              onChangeCode={handleChangeCode}
              onResetFile={handleResetFile}
              highlightedFile={highlightedFile}
              highlightedLine={highlightedLine}
              buggyFileHint={buggyFileHint}
              onProctorAlert={reportEvent}
            />
          </div>
          <div className="min-h-[160px] flex-1">
            <ForensicConsole
              entries={consoleEntries}
              onClear={() => setConsoleEntries([])}
            />
          </div>
        </div>

        {/* Right: Confiscated Smartphone Simulator */}
        <div className="min-h-[580px] overflow-y-auto lg:col-span-5 xl:col-span-4">
          <PhoneSimulator
            exhibit={exhibit}
            RenderedComponent={compiled.Component}
            compileError={compiled.error}
            runtimeCrash={runtimeCrash}
            onDismissCrash={() => setRuntimeCrash(null)}
            onRuntimeError={handleRuntimeError}
            isRoomCleared={isRoomCleared}
            isCaseClosed={isCaseClosed}
            victoryFlag={currentTeam?.victoryFlag ?? null}
            onNextRoom={() => {
              if (activeRoom < 5) {
                setActiveRoom((activeRoom + 1) as RoomId);
              }
            }}
            resetKey={`${activeRoom}-${Object.values(files).join('').length}`}
          />
        </div>
      </div>

      {/* Drawers */}
      <HintLabDrawer
        open={hintDrawerOpen}
        onClose={() => setHintDrawerOpen(false)}
        exhibit={exhibit}
        team={currentTeam}
        requireMentorPin={snapshot.settings.requireMentorPin}
        onUnlockHint={unlockHint}
        onJumpToFile={(file) => {
          if (files[file] !== undefined) setActiveFile(file);
        }}
      />

      <EvidenceNotebook
        open={notebookOpen}
        onClose={() => setNotebookOpen(false)}
        team={currentTeam}
      />

      <InterrogationModal
        exhibit={pendingSolve ? getExhibitById(pendingSolve.roomId) : null}
        onPass={async () => {
          if (!pendingSolve) return;
          const solved = pendingSolve;
          const solvedEx = getExhibitById(solved.roomId);
          setPendingSolve(null);
          appendConsole(
            'success',
            `${solvedEx.codeName} SOLVED! Secret letter "${solvedEx.letter}" logged.`
          );
          setUnreadClue(true);
          await clearRoom(solved.roomId, solved.victoryFlag);
          captureNow('event', solved.roomId);
        }}
        onWrongAttempt={(chosen) => {
          if (!pendingSolve) return;
          reportEvent(
            'FAILED_INTERROGATION',
            'medium',
            `Wrong Rule 4.5 explanation on Exhibit ${String.fromCharCode(64 + pendingSolve.roomId)}: "${chosen}"`
          );
        }}
        onCancel={() => setPendingSolve(null)}
      />
        </>
      )}
    </div>
  );
}
