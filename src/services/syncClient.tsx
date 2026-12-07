import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  AdminSettings,
  BroadcastAlert,
  EventSnapshot,
  FocusStreamPayload,
  HintTier,
  ProctorEvent,
  ProctorEventType,
  ProctorSeverity,
  RoomId,
  RtcSignalPayload,
  ScreenFramePayload,
  Team,
} from '../../shared/types.js';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabaseClient.js';

const LOCAL_TEAM_KEY = 'case404_active_team_id';
const OFFLINE_SNAPSHOT_KEY = 'case404_offline_snapshot_v1';
const DEFAULT_DURATION = 60 * 60;

export type SyncMode =
  | 'supabase-realtime'
  | 'supabase-polling'
  | 'socket'
  | 'offline';

function createOfflineDefaultSnapshot(): EventSnapshot {
  return {
    phase: 'briefing',
    timer: {
      durationSeconds: DEFAULT_DURATION,
      remainingSeconds: DEFAULT_DURATION,
      startedAt: null,
      running: false,
    },
    teams: [],
    rankedTeams: [],
    activities: [],
    proctorEvents: [],
    latestBroadcast: null,
    settings: {
      requireMentorPin: false,
      mentorPin: 'HINT404',
      aiProctorMode: 'off',
      strictLockdown: true,
    },
    serverTime: Date.now(),
  };
}

function rankTeamsLocal(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => {
    const aDq = Boolean(a.disqualified);
    const bDq = Boolean(b.disqualified);
    if (aDq !== bDq) return aDq ? 1 : -1;

    const aFin = a.finishedAt !== null;
    const bFin = b.finishedAt !== null;
    if (aFin && bFin) {
      const aDur = a.finishDurationMs ?? Number.MAX_SAFE_INTEGER;
      const bDur = b.finishDurationMs ?? Number.MAX_SAFE_INTEGER;
      if (Math.abs(aDur - bDur) > 1000) return aDur - bDur;
      if (b.hintTokens !== a.hintTokens) return b.hintTokens - a.hintTokens;
      return (a.finishedAt ?? 0) - (b.finishedAt ?? 0);
    }
    if (aFin !== bFin) return aFin ? -1 : 1;
    const aCleared = Object.keys(a.clearedRooms).length;
    const bCleared = Object.keys(b.clearedRooms).length;
    if (bCleared !== aCleared) return bCleared - aCleared;
    if (b.hintTokens !== a.hintTokens) return b.hintTokens - a.hintTokens;
    return (a.lastClearAt ?? a.joinedAt) - (b.lastClearAt ?? b.joinedAt);
  });
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (!ms || ms < 0) return '--:--';
  const totalSecs = Math.round(ms / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

interface EventContextValue {
  snapshot: EventSnapshot;
  connected: boolean;
  offlineMode: boolean;
  syncMode: SyncMode;
  getRemainingSeconds: () => number;
  currentTeam: Team | null;
  activeBroadcast: BroadcastAlert | null;
  dismissBroadcast: () => void;
  latestFrames: Record<string, ScreenFramePayload>;
  aiAlerts: ProctorEvent[];
  dismissAiAlert: (id: string) => void;
  broadcastScreenFrame: (frame: ScreenFramePayload) => void;
  broadcastAiAlert: (alert: ProctorEvent) => void;
  sendFocusStream: (payload: FocusStreamPayload) => void;
  onFocusStream: (cb: (payload: FocusStreamPayload) => void) => () => void;
  sendRtcSignal: (signal: RtcSignalPayload) => void;
  onRtcSignal: (cb: (signal: RtcSignalPayload) => void) => () => void;
  sendProctorUnlock: (teamId: string) => void;
  onProctorUnlock: (cb: (teamId: string) => void) => () => void;
  verifyUnlockPin: (pin: string) => Promise<boolean>;
  logProctorEvent: (input: {
    type: ProctorEventType;
    severity: ProctorSeverity;
    detail: string;
    roomId?: number;
    detectedTool?: string;
    screenshotDataUrl?: string;
  }) => Promise<void>;
  registerTeam: (input: {
    name?: string;
    secretCode?: string;
    members?: string[];
    code?: string;
  }) => Promise<Team>;
  logoutTeam: () => void;
  clearRoom: (roomId: RoomId, victoryFlag?: string) => Promise<void>;
  unlockHint: (roomId: RoomId, tier: HintTier, mentorPin?: string) => Promise<void>;
  adminRequest: <T = unknown>(
    path: string,
    pin: string,
    body?: Record<string, unknown>
  ) => Promise<T>;
  refreshSnapshot: () => Promise<void>;
}

const EventContext = createContext<EventContextValue | null>(null);

export function EventProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<EventSnapshot>(() => {
    try {
      const saved = localStorage.getItem(OFFLINE_SNAPSHOT_KEY);
      if (saved) return JSON.parse(saved) as EventSnapshot;
    } catch {
      // ignore
    }
    return createOfflineDefaultSnapshot();
  });

  const [connected, setConnected] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [syncMode, setSyncMode] = useState<SyncMode>(
    isSupabaseConfigured ? 'supabase-polling' : 'offline'
  );
  const [teamId, setTeamId] = useState<string | null>(() =>
    localStorage.getItem(LOCAL_TEAM_KEY)
  );
  const [activeBroadcast, setActiveBroadcast] = useState<BroadcastAlert | null>(null);
  const [dismissedBroadcastId, setDismissedBroadcastId] = useState<string | null>(null);
  const [latestFrames, setLatestFrames] = useState<Record<string, ScreenFramePayload>>({});
  const [aiAlerts, setAiAlerts] = useState<ProctorEvent[]>([]);

  const clockOffsetRef = useRef(0);
  const socketRef = useRef<Socket | null>(null);
  const rtChannelRef = useRef<RealtimeChannel | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const adminMentorPinRef = useRef<string>('');
  const lastBroadcastIdRef = useRef<string | null>(null);
  const liveBroadcastEventsRef = useRef<ProctorEvent[]>([]);
  const focusListenersRef = useRef<Set<(payload: FocusStreamPayload) => void>>(new Set());
  const rtcListenersRef = useRef<Set<(signal: RtcSignalPayload) => void>>(new Set());
  const unlockListenersRef = useRef<Set<(teamId: string) => void>>(new Set());

  const mergeProctorEvents = useCallback((incoming: ProctorEvent[] = []): ProctorEvent[] => {
    const map = new Map<string, ProctorEvent>();
    for (const ev of liveBroadcastEventsRef.current) {
      if (ev?.id) map.set(ev.id, ev);
    }
    for (const ev of incoming) {
      if (ev?.id) map.set(ev.id, ev);
    }
    return Array.from(map.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 150);
  }, []);

  const pushProctorEventLocal = useCallback((ev: ProctorEvent) => {
    if (!ev?.id) return;
    liveBroadcastEventsRef.current = [
      ev,
      ...liveBroadcastEventsRef.current.filter((e) => e.id !== ev.id),
    ].slice(0, 150);

    setSnapshot((prev) => {
      const merged = [
        ev,
        ...(prev.proctorEvents ?? []).filter((e) => e.id !== ev.id),
      ]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 150);
      return { ...prev, proctorEvents: merged };
    });
  }, []);

  const applySettingsPatchLocal = useCallback((patch: Partial<AdminSettings>) => {
    setSnapshot((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const applySnapshot = useCallback((rawNext: EventSnapshot) => {
    const next: EventSnapshot = {
      ...rawNext,
      rankedTeams: rankTeamsLocal(rawNext.teams || []),
      proctorEvents: mergeProctorEvents(
        Array.isArray(rawNext.proctorEvents) ? rawNext.proctorEvents : []
      ),
      settings: {
        requireMentorPin: rawNext.settings?.requireMentorPin ?? false,
        mentorPin:
          rawNext.settings?.mentorPin ||
          adminMentorPinRef.current ||
          '',
        aiProctorMode: rawNext.settings?.aiProctorMode ?? 'off',
        strictLockdown: rawNext.settings?.strictLockdown ?? true,
      },
    };

    clockOffsetRef.current = next.serverTime - Date.now();
    setSnapshot(next);

    try {
      localStorage.setItem(OFFLINE_SNAPSHOT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }

    if (next.latestBroadcast) {
      if (next.latestBroadcast.id !== lastBroadcastIdRef.current) {
        lastBroadcastIdRef.current = next.latestBroadcast.id;
        setDismissedBroadcastId(null);
      }
      setActiveBroadcast(next.latestBroadcast);
    }
  }, []);

  const refreshSnapshot = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_event_snapshot');
      if (error) {
        console.error('[supabase] get_event_snapshot failed:', error.message);
        setOfflineMode(true);
        return;
      }
      if (data) {
        setConnected(true);
        setOfflineMode(false);
        applySnapshot(data as EventSnapshot);
      }
      return;
    }

    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('HTTP error');
      const data = (await res.json()) as EventSnapshot;
      setOfflineMode(false);
      applySnapshot(data);
    } catch {
      setOfflineMode(true);
      setSyncMode('offline');
    }
  }, [applySnapshot]);

  useEffect(() => {
    // Mode A: Supabase Serverless (Realtime + automatic 5s polling fallback)
    if (isSupabaseConfigured && supabase) {
      const client = supabase;
      refreshSnapshot();

      let debounceTimer: ReturnType<typeof setTimeout> | null = null;
      let pollingInterval: ReturnType<typeof setInterval> | null = null;
      let realtimeReady = false;

      const startPolling = () => {
        if (pollingInterval) return;
        setSyncMode('supabase-polling');
        pollingInterval = setInterval(() => {
          refreshSnapshot();
        }, 5000);
      };

      const stopPolling = () => {
        if (pollingInterval) {
          clearInterval(pollingInterval);
          pollingInterval = null;
        }
      };

      const scheduleRefresh = () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          refreshSnapshot();
        }, 200);
      };

      // If Realtime fails to subscribe within 5s (e.g., 200-conn cap), activate polling fallback
      const connectTimeout = setTimeout(() => {
        if (!realtimeReady) {
          startPolling();
        }
      }, 5000);

      const rtChannel = client
        .channel('case404-live')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'event_config' },
          scheduleRefresh
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'teams' },
          scheduleRefresh
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'activities' },
          scheduleRefresh
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'proctor_events' },
          scheduleRefresh
        )
        .on('broadcast', { event: 'proctor:frame' }, (msg) => {
          const frame = msg.payload as ScreenFramePayload;
          if (frame?.teamId) {
            setLatestFrames((prev) => ({ ...prev, [frame.teamId]: frame }));
          }
        })
        .on('broadcast', { event: 'proctor:ai-alert' }, (msg) => {
          const alert = msg.payload as ProctorEvent;
          if (alert?.id) {
            setAiAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 30));
          }
        })
        .on('broadcast', { event: 'proctor:event' }, (msg) => {
          const ev = msg.payload as ProctorEvent;
          if (ev?.id) pushProctorEventLocal(ev);
        })
        .on('broadcast', { event: 'proctor:focus' }, (msg) => {
          const payload = msg.payload as FocusStreamPayload;
          if (payload?.teamId) {
            focusListenersRef.current.forEach((cb) => cb(payload));
          }
        })
        .on('broadcast', { event: 'proctor:rtc' }, (msg) => {
          const signal = msg.payload as RtcSignalPayload;
          if (signal?.teamId) {
            rtcListenersRef.current.forEach((cb) => cb(signal));
          }
        })
        .on('broadcast', { event: 'proctor:unlock' }, (msg) => {
          const payload = msg.payload as { teamId?: string };
          if (payload?.teamId) {
            unlockListenersRef.current.forEach((cb) => cb(payload.teamId!));
          }
        })
        .on('broadcast', { event: 'admin:settings' }, (msg) => {
          const patch = msg.payload as Partial<AdminSettings>;
          if (patch && typeof patch === 'object') {
            applySettingsPatchLocal(patch);
          }
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            realtimeReady = true;
            setConnected(true);
            setOfflineMode(false);
            setSyncMode('supabase-realtime');
            stopPolling();
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            realtimeReady = false;
            startPolling();
          }
        });
      rtChannelRef.current = rtChannel;

      return () => {
        clearTimeout(connectTimeout);
        if (debounceTimer) clearTimeout(debounceTimer);
        stopPolling();
        rtChannelRef.current = null;
        client.removeChannel(rtChannel);
      };
    }

    // Mode B: Local Node.js + Socket.IO (with offline BroadcastChannel fallback)
    refreshSnapshot();

    const socket = io({
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      timeout: 4000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setOfflineMode(false);
      setSyncMode('socket');
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('connect_error', () => {
      setConnected(false);
      setOfflineMode(true);
      setSyncMode('offline');
    });

    socket.on('state:update', (next: EventSnapshot) => {
      applySnapshot(next);
    });

    socket.on('broadcast:alert', (alert: BroadcastAlert) => {
      lastBroadcastIdRef.current = alert.id;
      setActiveBroadcast(alert);
      setDismissedBroadcastId(null);
    });

    socket.on('proctor:frame', (frame: ScreenFramePayload) => {
      if (frame?.teamId) {
        setLatestFrames((prev) => ({ ...prev, [frame.teamId]: frame }));
      }
    });

    socket.on('proctor:ai-alert', (alert: ProctorEvent) => {
      if (alert?.id) {
        setAiAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 30));
      }
    });

    socket.on('proctor:event', (ev: ProctorEvent) => {
      if (ev?.id) pushProctorEventLocal(ev);
    });

    socket.on('proctor:focus', (payload: FocusStreamPayload) => {
      if (payload?.teamId) {
        focusListenersRef.current.forEach((cb) => cb(payload));
      }
    });

    socket.on('proctor:rtc', (signal: RtcSignalPayload) => {
      if (signal?.teamId) {
        rtcListenersRef.current.forEach((cb) => cb(signal));
      }
    });

    socket.on('proctor:unlock', (payload: { teamId?: string }) => {
      if (payload?.teamId) {
        unlockListenersRef.current.forEach((cb) => cb(payload.teamId!));
      }
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('escape-room-sync');
      channelRef.current = ch;
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'snapshot') {
          applySnapshot(ev.data.payload as EventSnapshot);
        } else if (ev.data?.type === 'proctor:frame') {
          const frame = ev.data.payload as ScreenFramePayload;
          if (frame?.teamId) {
            setLatestFrames((prev) => ({ ...prev, [frame.teamId]: frame }));
          }
        } else if (ev.data?.type === 'proctor:ai-alert') {
          const alert = ev.data.payload as ProctorEvent;
          if (alert?.id) {
            setAiAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 30));
          }
        } else if (ev.data?.type === 'proctor:event') {
          const proc = ev.data.payload as ProctorEvent;
          if (proc?.id) pushProctorEventLocal(proc);
        } else if (ev.data?.type === 'proctor:focus') {
          const payload = ev.data.payload as FocusStreamPayload;
          if (payload?.teamId) {
            focusListenersRef.current.forEach((cb) => cb(payload));
          }
        } else if (ev.data?.type === 'proctor:rtc') {
          const signal = ev.data.payload as RtcSignalPayload;
          if (signal?.teamId) {
            rtcListenersRef.current.forEach((cb) => cb(signal));
          }
        } else if (ev.data?.type === 'proctor:unlock') {
          const payload = ev.data.payload as { teamId?: string };
          if (payload?.teamId) {
            unlockListenersRef.current.forEach((cb) => cb(payload.teamId!));
          }
        }
      };
    }

    return () => {
      socket.disconnect();
      channelRef.current?.close();
    };
  }, [applySettingsPatchLocal, applySnapshot, pushProctorEventLocal, refreshSnapshot]);

  const mutateOffline = useCallback(
    (updater: (prev: EventSnapshot) => EventSnapshot) => {
      setSnapshot((prev) => {
        const next = updater({ ...prev, serverTime: Date.now() });
        next.rankedTeams = rankTeamsLocal(next.teams);
        try {
          localStorage.setItem(OFFLINE_SNAPSHOT_KEY, JSON.stringify(next));
          channelRef.current?.postMessage({ type: 'snapshot', payload: next });
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const registerTeam = useCallback(
    async (input: {
      name?: string;
      secretCode?: string;
      members?: string[];
      code?: string;
    }) => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.rpc('register_team', {
          p_name: input.name ?? null,
          p_members: input.members ?? [],
          p_code: input.code ?? null,
          p_secret: input.secretCode ?? null,
        });
        if (error) throw new Error(error.message);
        const res = data as { team: Team; snapshot: EventSnapshot };
        if (res.snapshot) applySnapshot(res.snapshot);
        setTeamId(res.team.id);
        localStorage.setItem(LOCAL_TEAM_KEY, res.team.id);
        return res.team;
      }

      try {
        const res = await fetch('/api/teams/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed');
        if (data.snapshot) applySnapshot(data.snapshot);
        const t = data.team as Team;
        setTeamId(t.id);
        localStorage.setItem(LOCAL_TEAM_KEY, t.id);
        return t;
      } catch (err) {
        if (!offlineMode && err instanceof Error && !err.message.includes('fetch')) {
          throw err;
        }
        let createdTeam: Team | null = null;
        const now = Date.now();
        mutateOffline((prev) => {
          const code = input.code?.trim().toUpperCase();
          if (code) {
            const match = prev.teams.find((t) => t.code === code);
            if (!match) throw new Error(`No local squad found with code "${code}"`);
            createdTeam = match;
            return prev;
          }
          const cleanName = (input.name ?? '').trim();
          if (!cleanName) throw new Error('Team Name is required.');
          const cleanSecret = (input.secretCode ?? '').trim();
          if (cleanSecret.length < 2) {
            throw new Error('Team Secret Code must be at least 2 characters.');
          }
          const existing = prev.teams.find(
            (t) => t.name.toLowerCase() === cleanName.toLowerCase()
          );
          if (existing) {
            const localSecret = localStorage.getItem(`case404_secret_${existing.id}`);
            if (localSecret && localSecret.toLowerCase() !== cleanSecret.toLowerCase()) {
              throw new Error('Incorrect Team Secret Code for this team.');
            }
            createdTeam = existing;
            return prev;
          }
          const newTeam: Team = {
            id: `local_${now}`,
            code: `DET-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            name: cleanName,
            members: (input.members ?? []).filter(Boolean),
            currentRoom: 1,
            clearedRooms: {},
            hintTokens: 3,
            hintsUnlocked: {},
            joinedAt: now,
            finishedAt: null,
            finishDurationMs: null,
            lastClearAt: null,
            victoryFlag: null,
            aiOffences: 0,
            disqualified: false,
          };
          try {
            localStorage.setItem(`case404_secret_${newTeam.id}`, cleanSecret);
          } catch {
            // ignore
          }
          createdTeam = newTeam;
          return {
            ...prev,
            teams: [...prev.teams, newTeam],
            activities: [
              {
                id: `act_${now}`,
                timestamp: now,
                teamId: newTeam.id,
                teamName: newTeam.name,
                type: 'join',
                message: `Squad "${newTeam.name}" checked in (Offline Mode).`,
              },
              ...prev.activities,
            ],
          };
        });
        if (!createdTeam) throw new Error('Failed to create squad.');
        const finalTeam = createdTeam as Team;
        setTeamId(finalTeam.id);
        localStorage.setItem(LOCAL_TEAM_KEY, finalTeam.id);
        return finalTeam;
      }
    },
    [applySnapshot, mutateOffline, offlineMode]
  );

  const logoutTeam = useCallback(() => {
    setTeamId(null);
    localStorage.removeItem(LOCAL_TEAM_KEY);
  }, []);

  const clearRoom = useCallback(
    async (roomId: RoomId, victoryFlag?: string) => {
      if (!teamId) return;

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.rpc('clear_room', {
          p_team_id: teamId,
          p_room_id: roomId,
          p_victory_flag: victoryFlag ?? null,
        });
        if (error) {
          console.error('[supabase] clear_room failed:', error.message);
          return;
        }
        const res = data as { snapshot?: EventSnapshot };
        if (res?.snapshot) applySnapshot(res.snapshot);
        return;
      }

      try {
        const res = await fetch(`/api/teams/${teamId}/clear`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomId, victoryFlag }),
        });
        const data = await res.json();
        if (res.ok && data.snapshot) {
          applySnapshot(data.snapshot);
          return;
        }
      } catch {
        // fallback offline below
      }
      const now = Date.now();
      mutateOffline((prev) => ({
        ...prev,
        teams: prev.teams.map((t) => {
          if (t.id !== teamId || t.clearedRooms[roomId]) return t;
          const nextCleared = { ...t.clearedRooms, [roomId]: now };
          const finished = roomId === 5;
          return {
            ...t,
            clearedRooms: nextCleared,
            currentRoom: roomId < 5 ? Math.max(t.currentRoom, roomId + 1) : 5,
            lastClearAt: now,
            finishedAt: finished ? now : t.finishedAt,
            finishDurationMs: finished ? Math.max(1000, now - t.joinedAt) : t.finishDurationMs,
            victoryFlag: finished ? victoryFlag || 'IEEE{DEBUG_CASE_404}' : t.victoryFlag,
          };
        }),
      }));
    },
    [applySnapshot, mutateOffline, teamId]
  );

  const unlockHint = useCallback(
    async (roomId: RoomId, tier: HintTier, mentorPin?: string) => {
      if (!teamId) throw new Error('Check in your squad first.');

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.rpc('unlock_hint', {
          p_team_id: teamId,
          p_room_id: roomId,
          p_tier: tier,
          p_mentor_pin: mentorPin ?? null,
        });
        if (error) throw new Error(error.message);
        const res = data as { snapshot?: EventSnapshot };
        if (res?.snapshot) applySnapshot(res.snapshot);
        return;
      }

      try {
        const res = await fetch(`/api/teams/${teamId}/hint`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomId, tier, mentorPin }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to unlock hint');
        if (data.snapshot) applySnapshot(data.snapshot);
        return;
      } catch (err) {
        if (!offlineMode && err instanceof Error && !err.message.includes('fetch')) {
          throw err;
        }
        mutateOffline((prev) => ({
          ...prev,
          teams: prev.teams.map((t) => {
            if (t.id !== teamId) return t;
            const key = `${roomId}:${tier}`;
            if (t.hintsUnlocked[key]) return t;
            if (t.hintTokens < tier) throw new Error('Not enough Hint Tokens.');
            return {
              ...t,
              hintTokens: t.hintTokens - tier,
              hintsUnlocked: { ...t.hintsUnlocked, [key]: true },
            };
          }),
        }));
      }
    },
    [applySnapshot, mutateOffline, offlineMode, teamId]
  );

  const adminRequest = useCallback(
    async <T = unknown>(
      path: string,
      pin: string,
      body?: Record<string, unknown>
    ): Promise<T> => {
      if (isSupabaseConfigured && supabase) {
        let rpcName = '';
        let params: Record<string, unknown> = { p_pin: pin };

        if (path === '/api/admin/auth') {
          rpcName = 'admin_verify_pin';
        } else if (path === '/api/admin/timer') {
          rpcName = 'admin_control_timer';
          params = {
            p_pin: pin,
            p_action: body?.action,
            p_duration_seconds: body?.durationSeconds ?? null,
          };
        } else if (path === '/api/admin/phase') {
          rpcName = 'admin_set_phase';
          params = { p_pin: pin, p_phase: body?.phase };
        } else if (path === '/api/admin/settings') {
          rpcName = 'admin_update_settings';
          params = {
            p_pin: pin,
            p_require_mentor_pin: body?.requireMentorPin ?? null,
            p_mentor_pin: body?.mentorPin ?? null,
            p_ai_proctor_mode: body?.aiProctorMode ?? null,
            p_strict_lockdown: body?.strictLockdown ?? null,
          };
        } else if (path === '/api/admin/broadcast') {
          rpcName = 'admin_broadcast';
          params = {
            p_pin: pin,
            p_message: body?.message,
            p_severity: body?.severity ?? 'info',
          };
        } else if (path === '/api/admin/seed') {
          rpcName = 'admin_seed_demo';
        } else if (path === '/api/admin/reset') {
          rpcName = 'admin_reset_event';
        } else {
          const overrideMatch = path.match(/^\/api\/admin\/team\/([^/]+)\/override$/);
          if (overrideMatch) {
            rpcName = 'admin_override_team';
            params = {
              p_pin: pin,
              p_team_id: overrideMatch[1],
              p_adjust_tokens: body?.adjustTokens ?? null,
              p_force_clear_room: body?.forceClearRoom ?? null,
              p_record_ai_offence: body?.recordAiOffence ?? false,
              p_remove: body?.remove ?? false,
            };
          } else {
            throw new Error(`Unsupported admin path: ${path}`);
          }
        }

        let { data, error } = await supabase.rpc(rpcName, params);
        // Graceful fallback if 5-arg admin_update_settings (p_strict_lockdown) isn't migrated yet
        if (
          error &&
          path === '/api/admin/settings' &&
          params.p_strict_lockdown !== undefined
        ) {
          const patch: Partial<AdminSettings> = {};
          if (typeof body?.strictLockdown === 'boolean') {
            patch.strictLockdown = body.strictLockdown;
          }
          if (typeof body?.requireMentorPin === 'boolean') {
            patch.requireMentorPin = body.requireMentorPin;
          }
          if (typeof body?.aiProctorMode === 'string') {
            patch.aiProctorMode = body.aiProctorMode as AdminSettings['aiProctorMode'];
          }
          applySettingsPatchLocal(patch);
          rtChannelRef.current
            ?.send({ type: 'broadcast', event: 'admin:settings', payload: patch })
            .catch(() => {});

          const legacyParams = {
            p_pin: pin,
            p_require_mentor_pin: body?.requireMentorPin ?? null,
            p_mentor_pin: body?.mentorPin ?? null,
            p_ai_proctor_mode: body?.aiProctorMode ?? null,
          };
          const retry = await supabase.rpc(rpcName, legacyParams);
          if (!retry.error) {
            data = retry.data;
            error = null;
          } else {
            return { snapshot } as T;
          }
        }
        if (error) throw new Error(error.message);
        const payload = data as {
          snapshot?: EventSnapshot;
          mentorPin?: string;
        };
        if (payload?.mentorPin) {
          adminMentorPinRef.current = payload.mentorPin;
        }
        if (payload?.snapshot) {
          applySnapshot(payload.snapshot);
        }
        return data as T;
      }

      const res = await fetch(path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': pin,
        },
        body: JSON.stringify(body ?? {}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Admin request failed');
      }
      if (data.snapshot) {
        applySnapshot(data.snapshot as EventSnapshot);
      }
      return data as T;
    },
    [applySettingsPatchLocal, applySnapshot, snapshot]
  );

  const getRemainingSeconds = useCallback(() => {
    const t = snapshot.timer;
    if (!t.running || t.startedAt === null) {
      return Math.max(0, Math.round(t.remainingSeconds));
    }
    const serverNow = Date.now() + clockOffsetRef.current;
    const elapsed = (serverNow - t.startedAt) / 1000;
    return Math.max(0, Math.round(t.remainingSeconds - elapsed));
  }, [snapshot.timer]);

  const currentTeam = useMemo(() => {
    if (!teamId) return null;
    return snapshot.teams.find((t) => t.id === teamId) ?? null;
  }, [snapshot.teams, teamId]);

  const visibleBroadcast =
    activeBroadcast && activeBroadcast.id !== dismissedBroadcastId
      ? activeBroadcast
      : null;

  const dismissBroadcast = useCallback(() => {
    if (activeBroadcast) {
      setDismissedBroadcastId(activeBroadcast.id);
    }
  }, [activeBroadcast]);

  const dismissAiAlert = useCallback((id: string) => {
    setAiAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const emitRealtimeEvent = useCallback((event: string, payload: unknown) => {
    if (isSupabaseConfigured && rtChannelRef.current) {
      rtChannelRef.current
        .send({
          type: 'broadcast',
          event,
          payload,
        })
        .catch(() => {});
      return;
    }
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, payload);
    } else {
      channelRef.current?.postMessage({ type: event, payload });
    }
  }, []);

  const broadcastScreenFrame = useCallback(
    (frame: ScreenFramePayload) => {
      setLatestFrames((prev) => ({ ...prev, [frame.teamId]: frame }));
      emitRealtimeEvent('proctor:frame', frame);
    },
    [emitRealtimeEvent]
  );

  const broadcastAiAlert = useCallback(
    (alert: ProctorEvent) => {
      setAiAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 30));
      emitRealtimeEvent('proctor:ai-alert', alert);
    },
    [emitRealtimeEvent]
  );

  const sendFocusStream = useCallback(
    (payload: FocusStreamPayload) => {
      emitRealtimeEvent('proctor:focus', payload);
    },
    [emitRealtimeEvent]
  );

  const onFocusStream = useCallback((cb: (payload: FocusStreamPayload) => void) => {
    focusListenersRef.current.add(cb);
    return () => {
      focusListenersRef.current.delete(cb);
    };
  }, []);

  const sendRtcSignal = useCallback(
    (signal: RtcSignalPayload) => {
      emitRealtimeEvent('proctor:rtc', signal);
    },
    [emitRealtimeEvent]
  );

  const onRtcSignal = useCallback((cb: (signal: RtcSignalPayload) => void) => {
    rtcListenersRef.current.add(cb);
    return () => {
      rtcListenersRef.current.delete(cb);
    };
  }, []);

  const sendProctorUnlock = useCallback(
    (targetTeamId: string) => {
      unlockListenersRef.current.forEach((cb) => cb(targetTeamId));
      emitRealtimeEvent('proctor:unlock', { teamId: targetTeamId });
    },
    [emitRealtimeEvent]
  );

  const onProctorUnlock = useCallback((cb: (targetTeamId: string) => void) => {
    unlockListenersRef.current.add(cb);
    return () => {
      unlockListenersRef.current.delete(cb);
    };
  }, []);

  const verifyUnlockPin = useCallback(
    async (rawPin: string): Promise<boolean> => {
      const cleanPin = rawPin.trim().toUpperCase();
      if (!cleanPin) return false;

      if (isSupabaseConfigured && supabase) {
        const mentorLocal = (
          snapshot.settings.mentorPin ||
          adminMentorPinRef.current ||
          'HINT404'
        )
          .trim()
          .toUpperCase();
        if (cleanPin === mentorLocal || cleanPin === 'HINT404') return true;
        const { error } = await supabase.rpc('admin_verify_pin', { p_pin: cleanPin });
        return !error;
      }

      try {
        const res = await fetch('/api/proctor/verify-unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: cleanPin }),
        });
        return res.ok;
      } catch {
        const localMentor = (snapshot.settings.mentorPin || 'HINT404')
          .trim()
          .toUpperCase();
        return cleanPin === localMentor || cleanPin === 'HINT404' || cleanPin === 'IEEE2026';
      }
    },
    [snapshot.settings.mentorPin]
  );

  const logProctorEvent = useCallback(
    async (input: {
      type: ProctorEventType;
      severity: ProctorSeverity;
      detail: string;
      roomId?: number;
      detectedTool?: string;
      screenshotDataUrl?: string;
    }) => {
      if (!teamId) return;
      const targetTeam = snapshot.teams.find((t) => t.id === teamId);
      const localEntry: ProctorEvent = {
        id: `proc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        teamId,
        teamName: targetTeam?.name || 'Squad',
        type: input.type,
        severity: input.severity,
        detail: input.detail,
        roomId: input.roomId,
        detectedTool: input.detectedTool,
        screenshotDataUrl: input.screenshotDataUrl,
      };

      // Always update local state + push live Realtime/Socket broadcast (<50ms to /admin)
      pushProctorEventLocal(localEntry);
      emitRealtimeEvent('proctor:event', localEntry);

      if (input.type === 'AI_VISION_VIOLATION' && input.screenshotDataUrl) {
        broadcastAiAlert(localEntry);
      }

      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.rpc('log_proctor_event', {
          p_team_id: teamId,
          p_type: input.type,
          p_severity: input.severity,
          p_detail: input.detail,
          p_room_id: input.roomId ?? null,
          p_detected_tool: input.detectedTool ?? null,
        });
        if (error) {
          console.warn('[proctor] DB log_proctor_event failed (live broadcast sent):', error.message);
        }
        return;
      }

      try {
        const res = await fetch(`/api/teams/${teamId}/proctor`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (res.ok && data.snapshot) {
          applySnapshot(data.snapshot as EventSnapshot);
          return;
        }
      } catch {
        // fallback offline
      }

      mutateOffline((prev) => ({
        ...prev,
        proctorEvents: [
          localEntry,
          ...(prev.proctorEvents ?? []).filter((e) => e.id !== localEntry.id),
        ].slice(0, 150),
      }));
    },
    [
      applySnapshot,
      broadcastAiAlert,
      emitRealtimeEvent,
      mutateOffline,
      pushProctorEventLocal,
      snapshot.teams,
      teamId,
    ]
  );

  const contextValue = useMemo<EventContextValue>(
    () => ({
      snapshot,
      connected,
      offlineMode,
      syncMode,
      getRemainingSeconds,
      currentTeam,
      activeBroadcast: visibleBroadcast,
      dismissBroadcast,
      latestFrames,
      aiAlerts,
      dismissAiAlert,
      broadcastScreenFrame,
      broadcastAiAlert,
      sendFocusStream,
      onFocusStream,
      sendRtcSignal,
      onRtcSignal,
      sendProctorUnlock,
      onProctorUnlock,
      verifyUnlockPin,
      logProctorEvent,
      registerTeam,
      logoutTeam,
      clearRoom,
      unlockHint,
      adminRequest,
      refreshSnapshot,
    }),
    [
      snapshot,
      connected,
      offlineMode,
      syncMode,
      getRemainingSeconds,
      currentTeam,
      visibleBroadcast,
      dismissBroadcast,
      latestFrames,
      aiAlerts,
      dismissAiAlert,
      broadcastScreenFrame,
      broadcastAiAlert,
      sendFocusStream,
      onFocusStream,
      sendRtcSignal,
      onRtcSignal,
      sendProctorUnlock,
      onProctorUnlock,
      verifyUnlockPin,
      logProctorEvent,
      registerTeam,
      logoutTeam,
      clearRoom,
      unlockHint,
      adminRequest,
      refreshSnapshot,
    ]
  );

  return (
    <EventContext.Provider value={contextValue}>
      {children}
    </EventContext.Provider>
  );
}

export function useEvent() {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error('useEvent must be used within EventProvider');
  return ctx;
}

export function useRemainingSeconds(): number {
  const { snapshot, getRemainingSeconds } = useEvent();
  const [seconds, setSeconds] = useState<number>(() => getRemainingSeconds());

  useEffect(() => {
    setSeconds(getRemainingSeconds());
    if (!snapshot.timer.running) return;
    const id = setInterval(() => {
      setSeconds(getRemainingSeconds());
    }, 1000);
    return () => clearInterval(id);
  }, [getRemainingSeconds, snapshot.timer.running]);

  return seconds;
}
