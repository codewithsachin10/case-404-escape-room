import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProctorEventType, ProctorSeverity, RoomId } from '../../shared/types.js';
import { useEvent } from '../services/syncClient.js';

interface UseProctorMonitorOptions {
  enabled: boolean;
  roomId: RoomId;
  teamId?: string;
  lockInputs?: boolean;
  suspendFocusAlerts?: boolean;
  onTriggerCapture?: (trigger: 'event') => void;
}

export interface StudentViolationAlert {
  id: string;
  type: ProctorEventType;
  message: string;
  timestamp: number;
}

export interface TabSwitchPopupState {
  id: string;
  switchNumber: number;
  source: 'tab' | 'window';
  reason: string;
  awaySeconds: number | null;
  timestamp: number;
  cooldownSeconds: number;
  hardLocked: boolean;
}

export const HARD_LOCK_THRESHOLD = 3;

const AI_EXTENSION_SELECTORS = [
  '#monica-content-root',
  '#merlin-root',
  '[id*="harpa-ai"]',
  '[id*="chatgpt-sidebar"]',
  '[class*="monica-widget"]',
  '[data-copilot-sidebar]',
  '#sider-ai-chat',
  '[id*="sider"]',
  '[id*="maxai"]',
  '[id*="perplexity"]',
  '[id*="blackbox"]',
  '[id*="claude-"]',
  '[class*="copilot"]',
];

function switchStorageKey(teamId?: string): string {
  return `case404_tab_switches_${teamId || 'active'}`;
}

function hardLockStorageKey(teamId?: string): string {
  return `case404_tab_locked_${teamId || 'active'}`;
}

function readStoredSwitchCount(teamId?: string): number {
  const key = switchStorageKey(teamId);
  try {
    const raw =
      (typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null) ??
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null);
    const parsed = Number(raw || '0');
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function writeStoredSwitchCount(teamId: string | undefined, count: number): void {
  const key = switchStorageKey(teamId);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, String(count));
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, String(count));
  } catch {
    // ignore
  }
}

function readStoredHardLock(teamId?: string): boolean {
  const key = hardLockStorageKey(teamId);
  try {
    return (
      (typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1') ||
      (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(key) === '1')
    );
  } catch {
    return false;
  }
}

function writeStoredHardLock(teamId: string | undefined, locked: boolean): void {
  const key = hardLockStorageKey(teamId);
  try {
    if (locked) {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, '1');
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, '1');
    } else {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

function computeCooldownSeconds(switchNumber: number): number {
  if (switchNumber >= HARD_LOCK_THRESHOLD) return 0;
  if (switchNumber === 2) return 10;
  return 5;
}

function playWarningChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [680, 520].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.08, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.12);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 450);
  } catch {
    // ignore audio autoplay restrictions
  }
}

export function useProctorMonitor({
  enabled,
  roomId,
  teamId,
  lockInputs = false,
  suspendFocusAlerts = false,
  onTriggerCapture,
}: UseProctorMonitorOptions) {
  const { logProctorEvent, onProctorUnlock } = useEvent();

  const [recentViolation, setRecentViolation] = useState<StudentViolationAlert | null>(null);
  const [strikeCount, setStrikeCount] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(() =>
    readStoredSwitchCount(teamId)
  );
  const [tabSwitchHardLocked, setTabSwitchHardLocked] = useState<boolean>(() =>
    readStoredHardLock(teamId)
  );
  const [tabSwitchPopup, setTabSwitchPopup] = useState<TabSwitchPopupState | null>(() => {
    const locked = readStoredHardLock(teamId);
    if (!locked) return null;
    const count = Math.max(HARD_LOCK_THRESHOLD, readStoredSwitchCount(teamId));
    return {
      id: `sw_persisted_${Date.now()}`,
      switchNumber: count,
      source: 'tab',
      reason: 'Workbench hard-locked after repeated screen/tab switches',
      awaySeconds: null,
      timestamp: Date.now(),
      cooldownSeconds: 0,
      hardLocked: true,
    };
  });

  const tabSwitchCountRef = useRef<number>(tabSwitchCount);
  const hiddenAtRef = useRef<number | null>(null);
  const lastVisibilityEventAtRef = useRef<number>(0);
  const lastBlurLogRef = useRef<number>(0);
  const lastDevtoolsLogRef = useRef<number>(0);
  const lastSplitLogRef = useRef<number>(0);
  const lastTypeAtRef = useRef<Record<string, number>>({});
  const followUpCaptureTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const extensionFlaggedRef = useRef(false);

  // Sync persisted count & hard-lock state when teamId changes
  useEffect(() => {
    const stored = readStoredSwitchCount(teamId);
    const locked = readStoredHardLock(teamId);
    tabSwitchCountRef.current = stored;
    setTabSwitchCount(stored);
    setTabSwitchHardLocked(locked);
    if (locked) {
      setTabSwitchPopup({
        id: `sw_persisted_${Date.now()}`,
        switchNumber: Math.max(HARD_LOCK_THRESHOLD, stored),
        source: 'tab',
        reason: 'Workbench hard-locked after repeated screen/tab switches',
        awaySeconds: null,
        timestamp: Date.now(),
        cooldownSeconds: 0,
        hardLocked: true,
      });
    }
  }, [teamId]);

  const dismissViolation = useCallback(() => {
    setRecentViolation(null);
  }, []);

  const dismissTabSwitchPopup = useCallback(() => {
    setTabSwitchPopup((prev) => {
      if (prev?.hardLocked || tabSwitchHardLocked) {
        return prev;
      }
      return null;
    });
  }, [tabSwitchHardLocked]);

  const unlockAfterMentorAuth = useCallback(() => {
    writeStoredHardLock(teamId, false);
    setTabSwitchHardLocked(false);
    setTabSwitchPopup(null);
    logProctorEvent({
      type: 'TAB_SWITCH',
      severity: 'low',
      detail: `Hard lockout cleared by Mentor PIN verification (${tabSwitchCountRef.current} total switches).`,
      roomId,
    }).catch(() => {});
  }, [logProctorEvent, roomId, teamId]);

  // Listen for Remote Admin Unlock broadcast from Chief Inspector
  useEffect(() => {
    if (!teamId) return;
    return onProctorUnlock((targetTeamId) => {
      if (targetTeamId !== teamId) return;
      writeStoredHardLock(teamId, false);
      setTabSwitchHardLocked(false);
      setTabSwitchPopup(null);
    });
  }, [onProctorUnlock, teamId]);

  const triggerDualCapture = useCallback(() => {
    onTriggerCapture?.('event');
    if (followUpCaptureTimerRef.current) {
      clearTimeout(followUpCaptureTimerRef.current);
    }
    followUpCaptureTimerRef.current = setTimeout(() => {
      onTriggerCapture?.('event');
      followUpCaptureTimerRef.current = null;
    }, 800);
  }, [onTriggerCapture]);

  const reportEvent = useCallback(
    (
      type: ProctorEventType,
      severity: ProctorSeverity,
      detail: string,
      detectedTool?: string,
      options?: { cooldownMs?: number; silentBanner?: boolean; dualCapture?: boolean }
    ) => {
      if (!enabled) return;

      const now = Date.now();
      const cooldown = options?.cooldownMs ?? 0;
      if (cooldown > 0) {
        const last = lastTypeAtRef.current[type] ?? 0;
        if (now - last < cooldown) return;
      }
      lastTypeAtRef.current[type] = now;

      logProctorEvent({
        type,
        severity,
        detail,
        roomId,
        detectedTool,
      }).catch(() => {});

      if (!options?.silentBanner && severity !== 'low') {
        setStrikeCount((c) => c + 1);
        setRecentViolation({
          id: `v_${now}_${Math.random().toString(36).slice(2, 5)}`,
          type,
          message: detail,
          timestamp: now,
        });
      }

      if (options?.dualCapture) {
        triggerDualCapture();
      } else if (severity !== 'low') {
        onTriggerCapture?.('event');
      }
    },
    [enabled, logProctorEvent, onTriggerCapture, roomId, triggerDualCapture]
  );

  useEffect(() => {
    return () => {
      if (followUpCaptureTimerRef.current) {
        clearTimeout(followUpCaptureTimerRef.current);
      }
    };
  }, []);

  // Instant Tab/Window Switch Counter, Escalating Cooldown Popup & 3-Strike Hard Lock
  useEffect(() => {
    if (!enabled) return;
    const exhibitLabel = String.fromCharCode(64 + roomId);

    const recordScreenSwitch = (source: 'tab' | 'window', reason: string) => {
      const nextCount = tabSwitchCountRef.current + 1;
      tabSwitchCountRef.current = nextCount;
      setTabSwitchCount(nextCount);
      writeStoredSwitchCount(teamId, nextCount);

      const hardLocked = nextCount >= HARD_LOCK_THRESHOLD;
      if (hardLocked) {
        writeStoredHardLock(teamId, true);
        setTabSwitchHardLocked(true);
      }

      const now = Date.now();
      const eventType: ProctorEventType = source === 'tab' ? 'TAB_SWITCH' : 'WINDOW_BLUR';

      reportEvent(
        eventType,
        'high',
        hardLocked
          ? `HARD LOCKOUT Switch #${nextCount}: ${reason} (Exhibit ${exhibitLabel})`
          : `Switch #${nextCount}: ${reason} (Exhibit ${exhibitLabel})`,
        undefined,
        { dualCapture: true }
      );

      setTabSwitchPopup({
        id: `sw_${now}_${nextCount}`,
        switchNumber: nextCount,
        source,
        reason,
        awaySeconds: null,
        timestamp: now,
        cooldownSeconds: computeCooldownSeconds(nextCount),
        hardLocked,
      });

      return nextCount;
    };

    const onVisibilityChange = () => {
      if (suspendFocusAlerts) return;
      const now = Date.now();

      if (document.hidden) {
        hiddenAtRef.current = now;
        lastVisibilityEventAtRef.current = now;
        recordScreenSwitch('tab', 'You switched away to another browser tab or desktop app');
      } else if (hiddenAtRef.current !== null) {
        const awaySec = Math.max(1, Math.round((now - hiddenAtRef.current) / 1000));
        hiddenAtRef.current = null;
        lastVisibilityEventAtRef.current = now;

        const currentCount = Math.max(1, tabSwitchCountRef.current);
        const hardLocked = currentCount >= HARD_LOCK_THRESHOLD || readStoredHardLock(teamId);
        playWarningChime();

        setTabSwitchPopup((prev) =>
          prev
            ? { ...prev, awaySeconds: awaySec, hardLocked }
            : {
                id: `sw_${now}_${currentCount}`,
                switchNumber: currentCount,
                source: 'tab',
                reason: `Returned to Case #404 after ${awaySec}s outside this screen`,
                awaySeconds: awaySec,
                timestamp: now,
                cooldownSeconds: computeCooldownSeconds(currentCount),
                hardLocked,
              }
        );

        reportEvent(
          'TAB_SWITCH',
          awaySec >= 10 || hardLocked ? 'high' : 'medium',
          `Switch #${currentCount} return: Back on Exhibit ${exhibitLabel} after ${awaySec}s away`,
          undefined,
          { dualCapture: false, silentBanner: true }
        );
      }
    };

    const onWindowBlur = () => {
      if (suspendFocusAlerts) return;
      const now = Date.now();
      if (
        document.hidden ||
        now - lastVisibilityEventAtRef.current < 750 ||
        now - lastBlurLogRef.current < 2000
      ) {
        return;
      }
      lastBlurLogRef.current = now;
      playWarningChime();
      recordScreenSwitch(
        'window',
        'You clicked outside or switched away from the Case #404 window'
      );
    };

    const onPageHide = () => {
      if (suspendFocusAlerts) return;
      reportEvent(
        'PAGE_LEAVE_ATTEMPT',
        'high',
        `Page unload / navigation attempt on Exhibit ${exhibitLabel}`,
        undefined,
        { cooldownMs: 2000, silentBanner: true }
      );
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [enabled, reportEvent, roomId, suspendFocusAlerts, teamId]);

  // Global Lockdown: Block DevTools/Source/Print/Save Shortcuts, Copy/Cut/Paste & Right-Click
  useEffect(() => {
    if (!enabled || !lockInputs) return;
    const exhibitLabel = String.fromCharCode(64 + roomId);

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      const isDevToolsCombo =
        e.key === 'F12' ||
        (mod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (e.metaKey && e.altKey && (key === 'i' || key === 'j' || key === 'c'));

      if (isDevToolsCombo) {
        e.preventDefault();
        e.stopPropagation();
        reportEvent(
          'DEVTOOLS_OPEN',
          'high',
          `Blocked DevTools shortcut (${e.key === 'F12' ? 'F12' : `Cmd/Ctrl+Shift+${key.toUpperCase()}`}) on Exhibit ${exhibitLabel}`,
          undefined,
          { cooldownMs: 1200 }
        );
        return;
      }

      if (mod && (key === 'u' || key === 's' || key === 'p')) {
        e.preventDefault();
        e.stopPropagation();
        reportEvent(
          'SHORTCUT_BLOCKED',
          'medium',
          `Blocked restricted shortcut (Cmd/Ctrl+${key.toUpperCase()}) on Exhibit ${exhibitLabel}`,
          undefined,
          { cooldownMs: 1200 }
        );
      }
    };

    const isInsideEditor = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('.cm-editor'));

    const onCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
      if (isInsideEditor(e.target)) return;
      reportEvent(
        'COPY_BLOCKED',
        'medium',
        `Blocked global ${e.type} attempt on Exhibit ${exhibitLabel}`,
        undefined,
        { cooldownMs: 1500 }
      );
    };

    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      if (isInsideEditor(e.target)) return;
      reportEvent(
        'PASTE_BLOCKED',
        'medium',
        `Blocked global paste attempt on Exhibit ${exhibitLabel}`,
        undefined,
        { cooldownMs: 1500 }
      );
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      if (isInsideEditor(e.target)) return;
      reportEvent(
        'RIGHT_CLICK_BLOCKED',
        'low',
        `Blocked context menu / Inspect click on Exhibit ${exhibitLabel}`,
        undefined,
        { cooldownMs: 3000, silentBanner: true }
      );
    };

    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
    document.addEventListener('paste', onPaste, true);
    document.addEventListener('contextmenu', onContextMenu, true);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('copy', onCopyOrCut, true);
      document.removeEventListener('cut', onCopyOrCut, true);
      document.removeEventListener('paste', onPaste, true);
      document.removeEventListener('contextmenu', onContextMenu, true);
    };
  }, [enabled, lockInputs, reportEvent, roomId]);

  // AI extension DOM scan, Docked DevTools heuristic, & Split-screen detection
  useEffect(() => {
    if (!enabled) return;
    const exhibitLabel = String.fromCharCode(64 + roomId);

    const checkEnvironment = () => {
      if (!extensionFlaggedRef.current) {
        const matched = AI_EXTENSION_SELECTORS.find((sel) =>
          Boolean(document.querySelector(sel))
        );
        if (matched) {
          extensionFlaggedRef.current = true;
          reportEvent(
            'AI_EXTENSION_DETECTED',
            'high',
            `Injected AI browser extension overlay detected (${matched})`,
            matched,
            { dualCapture: true }
          );
        }
      }

      const now = Date.now();
      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;
      if (
        (widthDiff > 200 || heightDiff > 220) &&
        now - lastDevtoolsLogRef.current > 30000
      ) {
        lastDevtoolsLogRef.current = now;
        reportEvent(
          'DEVTOOLS_OPEN',
          'high',
          `Browser DevTools panel appears open on Exhibit ${exhibitLabel} (delta ${widthDiff}x${heightDiff}px)`,
          undefined,
          { dualCapture: true }
        );
      }

      const availW = window.screen?.availWidth || window.innerWidth;
      const availH = window.screen?.availHeight || window.innerHeight;
      const isNarrowed =
        !document.fullscreenElement &&
        availW >= 900 &&
        (window.innerWidth < availW * 0.85 || window.innerHeight < availH * 0.8);

      if (isNarrowed && now - lastSplitLogRef.current > 15000) {
        lastSplitLogRef.current = now;
        reportEvent(
          'SPLIT_SCREEN_DETECTED',
          'high',
          `Split-screen or resized browser window detected (${window.innerWidth}x${window.innerHeight})`,
          undefined,
          { dualCapture: true }
        );
      }
    };

    const interval = setInterval(checkEnvironment, 6000);
    window.addEventListener('resize', checkEnvironment);
    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', checkEnvironment);
    };
  }, [enabled, reportEvent, roomId]);

  return {
    reportEvent,
    recentViolation,
    dismissViolation,
    strikeCount,
    tabSwitchCount,
    tabSwitchPopup,
    tabSwitchHardLocked,
    dismissTabSwitchPopup,
    unlockAfterMentorAuth,
  };
}
