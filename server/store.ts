import fs from 'node:fs';
import path from 'node:path';
import type {
  ActivityItem,
  AdminSettings,
  BroadcastAlert,
  EventPhase,
  EventSnapshot,
  HintTier,
  ProctorEvent,
  ProctorEventType,
  ProctorSeverity,
  RoomId,
  Team,
  TimerState,
} from '../shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DATA_FILE = path.join(DATA_DIR, 'event-state.json');

export const ADMIN_PIN = process.env.ADMIN_PIN || 'IEEE2026';
export const DEFAULT_MENTOR_PIN = process.env.MENTOR_PIN || 'HINT404';
export const DEFAULT_DURATION_SECONDS = 60 * 60; // 60 minutes

interface PersistedState {
  phase: EventPhase;
  timer: TimerState;
  teams: Team[];
  teamSecrets?: Record<string, string>;
  activities: ActivityItem[];
  proctorEvents?: ProctorEvent[];
  latestBroadcast: BroadcastAlert | null;
  settings: AdminSettings;
}

function createInitialState(): PersistedState {
  return {
    phase: 'briefing',
    timer: {
      durationSeconds: DEFAULT_DURATION_SECONDS,
      remainingSeconds: DEFAULT_DURATION_SECONDS,
      startedAt: null,
      running: false,
    },
    teams: [],
    teamSecrets: {},
    activities: [],
    proctorEvents: [],
    latestBroadcast: null,
    settings: {
      requireMentorPin: false,
      mentorPin: DEFAULT_MENTOR_PIN,
      aiProctorMode: 'off',
      strictLockdown: true,
    },
  };
}

export function getEffectiveRemainingSeconds(timer: TimerState, now = Date.now()): number {
  if (!timer.running || timer.startedAt === null) {
    return Math.max(0, Math.round(timer.remainingSeconds));
  }
  const elapsedSeconds = (now - timer.startedAt) / 1000;
  return Math.max(0, Math.round(timer.remainingSeconds - elapsedSeconds));
}

export function getRankedTeams(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => {
    const aDq = Boolean(a.disqualified);
    const bDq = Boolean(b.disqualified);
    if (aDq !== bDq) return aDq ? 1 : -1;

    const aFinished = a.finishedAt !== null;
    const bFinished = b.finishedAt !== null;

    if (aFinished && bFinished) {
      const aDur = a.finishDurationMs ?? Number.MAX_SAFE_INTEGER;
      const bDur = b.finishDurationMs ?? Number.MAX_SAFE_INTEGER;
      if (Math.abs(aDur - bDur) > 1000) {
        return aDur - bDur;
      }
      // Tie-breaker: unused hint tokens descending
      if (b.hintTokens !== a.hintTokens) {
        return b.hintTokens - a.hintTokens;
      }
      return (a.finishedAt ?? 0) - (b.finishedAt ?? 0);
    }

    if (aFinished !== bFinished) {
      return aFinished ? -1 : 1;
    }

    const aCleared = Object.keys(a.clearedRooms).length;
    const bCleared = Object.keys(b.clearedRooms).length;
    if (bCleared !== aCleared) {
      return bCleared - aCleared;
    }

    if (b.hintTokens !== a.hintTokens) {
      return b.hintTokens - a.hintTokens;
    }

    const aLast = a.lastClearAt ?? a.joinedAt;
    const bLast = b.lastClearAt ?? b.joinedAt;
    return aLast - bLast;
  });
}

function makeCode(existingCodes: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = 'DET-';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `DET-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export class EventStore {
  private state: PersistedState;

  constructor() {
    this.state = this.load();
  }

  private load(): PersistedState {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        const base = createInitialState();
        return {
          phase: parsed.phase ?? base.phase,
          timer: parsed.timer ?? base.timer,
          teams: Array.isArray(parsed.teams) ? parsed.teams : [],
          teamSecrets: parsed.teamSecrets ?? {},
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          proctorEvents: Array.isArray(parsed.proctorEvents) ? parsed.proctorEvents : [],
          latestBroadcast: parsed.latestBroadcast ?? null,
          settings: {
            requireMentorPin: parsed.settings?.requireMentorPin ?? false,
            mentorPin: parsed.settings?.mentorPin ?? DEFAULT_MENTOR_PIN,
            aiProctorMode: parsed.settings?.aiProctorMode ?? 'off',
            strictLockdown: parsed.settings?.strictLockdown ?? true,
          },
        };
      }
    } catch (err) {
      console.error('[store] Failed to read persisted state, starting fresh:', err);
    }
    return createInitialState();
  }

  private save(): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmpPath = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf-8');
      fs.renameSync(tmpPath, DATA_FILE);
    } catch (err) {
      console.error('[store] Failed to persist state:', err);
    }
  }

  private pushActivity(item: Omit<ActivityItem, 'id'>): ActivityItem {
    const entry: ActivityItem = {
      ...item,
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    this.state.activities = [entry, ...this.state.activities].slice(0, 60);
    return entry;
  }

  getSnapshot(): EventSnapshot {
    const now = Date.now();
    // Auto-pause if countdown reached 0 while running
    if (this.state.timer.running) {
      const rem = getEffectiveRemainingSeconds(this.state.timer, now);
      if (rem <= 0) {
        this.state.timer = {
          ...this.state.timer,
          remainingSeconds: 0,
          startedAt: null,
          running: false,
        };
        this.save();
      }
    }

    return {
      phase: this.state.phase,
      timer: this.state.timer,
      teams: this.state.teams,
      rankedTeams: getRankedTeams(this.state.teams),
      activities: this.state.activities,
      proctorEvents: this.state.proctorEvents ?? [],
      latestBroadcast: this.state.latestBroadcast,
      settings: {
        ...this.state.settings,
        strictLockdown: this.state.settings.strictLockdown ?? true,
      },
      serverTime: now,
    };
  }

  registerTeam(input: {
    name?: string;
    secretCode?: string;
    members?: string[];
    code?: string;
  }): {
    team: Team;
    created: boolean;
  } {
    const trimmedCode = input.code?.trim().toUpperCase();
    if (trimmedCode) {
      const existingByCode = this.state.teams.find(
        (t) => t.code.toUpperCase() === trimmedCode
      );
      if (!existingByCode) {
        throw new Error(`No squad found with Case Code "${trimmedCode}".`);
      }
      return { team: existingByCode, created: false };
    }

    const cleanName = (input.name ?? '').trim();
    if (!cleanName) {
      throw new Error('Team Name is required.');
    }

    const cleanSecret = (input.secretCode ?? '').trim();
    if (cleanSecret.length < 2) {
      throw new Error('Team Secret Code must be at least 2 characters.');
    }

    const existingByName = this.state.teams.find(
      (t) => t.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existingByName) {
      const savedSecret = this.state.teamSecrets?.[existingByName.id];
      if (savedSecret && savedSecret.toLowerCase() !== cleanSecret.toLowerCase()) {
        throw new Error('Incorrect Team Secret Code for this team.');
      }
      if (!savedSecret) {
        this.state.teamSecrets = {
          ...(this.state.teamSecrets ?? {}),
          [existingByName.id]: cleanSecret,
        };
        this.save();
      }
      return { team: existingByName, created: false };
    }

    const cleanMembers = (input.members ?? [])
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 3);
    if (cleanMembers.length === 0) {
      cleanMembers.push('Lead Detective');
    }

    const existingCodes = new Set(this.state.teams.map((t) => t.code));
    const now = Date.now();
    const team: Team = {
      id: `team_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      code: makeCode(existingCodes),
      name: cleanName,
      members: cleanMembers,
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

    this.state.teamSecrets = {
      ...(this.state.teamSecrets ?? {}),
      [team.id]: cleanSecret,
    };
    this.state.teams.push(team);
    this.pushActivity({
      timestamp: now,
      teamId: team.id,
      teamName: team.name,
      type: 'join',
      message: `Squad "${team.name}" (${team.code}) checked into the Digital Crime Lab.`,
    });
    this.save();
    return { team, created: true };
  }

  clearRoom(
    teamId: string,
    roomId: RoomId,
    victoryFlag?: string
  ): { team: Team; activity: ActivityItem | null } {
    const team = this.state.teams.find((t) => t.id === teamId);
    if (!team) {
      throw new Error('Squad not found.');
    }

    const now = Date.now();
    if (team.clearedRooms[roomId]) {
      return { team, activity: null };
    }

    team.clearedRooms[roomId] = now;
    team.lastClearAt = now;
    if (roomId < 5) {
      team.currentRoom = Math.max(team.currentRoom, roomId + 1);
    } else {
      team.currentRoom = 5;
      team.finishedAt = now;
      // Elapsed duration: prefer elapsed event clock if active, else team join time
      const remaining = getEffectiveRemainingSeconds(this.state.timer, now);
      const clockElapsedMs = Math.max(
        1000,
        (this.state.timer.durationSeconds - remaining) * 1000
      );
      const personalElapsedMs = Math.max(1000, now - team.joinedAt);
      team.finishDurationMs =
        this.state.timer.running || this.state.timer.remainingSeconds < this.state.timer.durationSeconds
          ? clockElapsedMs
          : personalElapsedMs;
      team.victoryFlag = victoryFlag || 'IEEE{DEBUG_CASE_404}';
    }

    const roomTitles: Record<number, string> = {
      1: 'Exhibit A: The Invisible Evidence',
      2: 'Exhibit B: The Dead Wire',
      3: 'Exhibit C: The Rigged Lock',
      4: 'Exhibit D: The Tampered Trail',
      5: 'Exhibit E: The Redacted Dossier',
    };

    const activity = this.pushActivity({
      timestamp: now,
      teamId: team.id,
      teamName: team.name,
      type: roomId === 5 ? 'victory' : 'clear',
      roomId,
      message:
        roomId === 5
          ? `CASE CLOSED! Squad "${team.name}" cracked Exhibit E & unlocked DEBUG (${team.hintTokens} tokens unused)!`
          : `Squad "${team.name}" solved ${roomTitles[roomId]}.`,
    });

    this.save();
    return { team, activity };
  }

  unlockHint(
    teamId: string,
    roomId: RoomId,
    tier: HintTier,
    mentorPin?: string
  ): { team: Team } {
    const team = this.state.teams.find((t) => t.id === teamId);
    if (!team) {
      throw new Error('Squad not found.');
    }

    const key = `${roomId}:${tier}`;
    if (team.hintsUnlocked[key]) {
      return { team };
    }

    if (tier > 0 && this.state.settings.requireMentorPin) {
      if ((mentorPin ?? '').trim().toUpperCase() !== this.state.settings.mentorPin.toUpperCase()) {
        throw new Error('Invalid Mentor PIN. Ask an IEEE Hint Mentor to unlock this tier.');
      }
    }

    const cost = tier; // 0 = Free, 1 = 1 Token, 2 = 2 Tokens
    if (team.hintTokens < cost) {
      throw new Error(`Not enough Hint Tokens (need ${cost}, remaining ${team.hintTokens}).`);
    }

    team.hintTokens -= cost;
    team.hintsUnlocked[key] = true;

    if (cost > 0) {
      this.pushActivity({
        timestamp: Date.now(),
        teamId: team.id,
        teamName: team.name,
        type: 'hint',
        roomId,
        message: `Squad "${team.name}" spent ${cost} Hint Token${cost > 1 ? 's' : ''} on Exhibit 0${roomId}.`,
      });
    }

    this.save();
    return { team };
  }

  controlTimer(action: 'start' | 'pause' | 'reset' | 'set', durationSeconds?: number): TimerState {
    const now = Date.now();
    const t = this.state.timer;

    if (action === 'start') {
      if (!t.running) {
        t.startedAt = now;
        t.running = true;
        if (this.state.phase === 'briefing' || this.state.phase === 'paused') {
          this.state.phase = 'active';
        }
      }
    } else if (action === 'pause') {
      if (t.running) {
        t.remainingSeconds = getEffectiveRemainingSeconds(t, now);
        t.startedAt = null;
        t.running = false;
        if (this.state.phase === 'active') {
          this.state.phase = 'paused';
        }
      }
    } else if (action === 'reset') {
      const targetDur = durationSeconds ?? t.durationSeconds;
      this.state.timer = {
        durationSeconds: targetDur,
        remainingSeconds: targetDur,
        startedAt: null,
        running: false,
      };
    } else if (action === 'set' && typeof durationSeconds === 'number' && durationSeconds > 0) {
      this.state.timer = {
        durationSeconds,
        remainingSeconds: durationSeconds,
        startedAt: t.running ? now : null,
        running: t.running,
      };
    }

    this.save();
    return this.state.timer;
  }

  setPhase(phase: EventPhase): EventPhase {
    this.state.phase = phase;
    if (phase === 'active' && !this.state.timer.running) {
      this.state.timer.startedAt = Date.now();
      this.state.timer.running = true;
    } else if ((phase === 'paused' || phase === 'debrief') && this.state.timer.running) {
      this.state.timer.remainingSeconds = getEffectiveRemainingSeconds(this.state.timer);
      this.state.timer.startedAt = null;
      this.state.timer.running = false;
    }
    this.save();
    return this.state.phase;
  }

  updateSettings(partial: Partial<AdminSettings>): AdminSettings {
    if (typeof partial.requireMentorPin === 'boolean') {
      this.state.settings.requireMentorPin = partial.requireMentorPin;
    }
    if (typeof partial.mentorPin === 'string' && partial.mentorPin.trim()) {
      this.state.settings.mentorPin = partial.mentorPin.trim().toUpperCase();
    }
    if (
      partial.aiProctorMode === 'off' ||
      partial.aiProctorMode === 'smart' ||
      partial.aiProctorMode === 'continuous'
    ) {
      this.state.settings.aiProctorMode = partial.aiProctorMode;
    }
    if (typeof partial.strictLockdown === 'boolean') {
      this.state.settings.strictLockdown = partial.strictLockdown;
    }
    this.save();
    return this.state.settings;
  }

  logProctorEvent(
    teamId: string,
    input: {
      type: ProctorEventType;
      severity: ProctorSeverity;
      detail: string;
      roomId?: number;
      detectedTool?: string;
    }
  ): ProctorEvent {
    const team = this.state.teams.find((t) => t.id === teamId);
    const entry: ProctorEvent = {
      id: `proc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      teamId,
      teamName: team?.name || 'Unknown Squad',
      type: input.type,
      severity: input.severity,
      detail: input.detail,
      roomId: input.roomId,
      detectedTool: input.detectedTool,
    };
    this.state.proctorEvents = [entry, ...(this.state.proctorEvents ?? [])].slice(0, 120);
    this.save();
    return entry;
  }

  broadcast(message: string, severity: BroadcastAlert['severity'] = 'info'): BroadcastAlert {
    const alert: BroadcastAlert = {
      id: `bc_${Date.now()}`,
      message: message.trim(),
      severity,
      createdAt: Date.now(),
    };
    this.state.latestBroadcast = alert;
    this.pushActivity({
      timestamp: alert.createdAt,
      teamId: 'HQ',
      teamName: 'HQ Dispatch',
      type: 'admin',
      message: `[HQ DISPATCH] ${alert.message}`,
    });
    this.save();
    return alert;
  }

  overrideTeam(
    teamId: string,
    payload: {
      adjustTokens?: number;
      forceClearRoom?: RoomId;
      recordAiOffence?: boolean;
      remove?: boolean;
    }
  ): void {
    const idx = this.state.teams.findIndex((t) => t.id === teamId);
    if (idx === -1) throw new Error('Squad not found.');

    if (payload.remove) {
      const removed = this.state.teams[idx];
      this.state.teams.splice(idx, 1);
      if (this.state.teamSecrets) {
        delete this.state.teamSecrets[removed.id];
      }
      this.pushActivity({
        timestamp: Date.now(),
        teamId: removed.id,
        teamName: removed.name,
        type: 'admin',
        message: `HQ removed squad "${removed.name}" from roster.`,
      });
      this.save();
      return;
    }

    const team = this.state.teams[idx];
    if (typeof payload.adjustTokens === 'number') {
      team.hintTokens = Math.max(-10, Math.min(5, team.hintTokens + payload.adjustTokens));
    }
    if (payload.recordAiOffence) {
      const nextOffence = (team.aiOffences ?? 0) + 1;
      team.aiOffences = nextOffence;
      if (nextOffence === 1) {
        team.hintTokens = Math.max(-10, team.hintTokens - 1);
        this.pushActivity({
          timestamp: Date.now(),
          teamId: team.id,
          teamName: team.name,
          type: 'admin',
          message: `NO-AI VIOLATION #1: Squad "${team.name}" lost 1 clue token.`,
        });
      } else if (nextOffence === 2) {
        team.hintTokens = Math.max(-10, team.hintTokens - 2);
        this.pushActivity({
          timestamp: Date.now(),
          teamId: team.id,
          teamName: team.name,
          type: 'admin',
          message: `NO-AI VIOLATION #2: Squad "${team.name}" lost 2 clue tokens.`,
        });
      } else {
        team.disqualified = true;
        this.pushActivity({
          timestamp: Date.now(),
          teamId: team.id,
          teamName: team.name,
          type: 'admin',
          message: `DISQUALIFIED (3rd No-AI Offence): Squad "${team.name}".`,
        });
      }
    }
    if (payload.forceClearRoom) {
      this.clearRoom(teamId, payload.forceClearRoom);
      return;
    }
    this.save();
  }

  seedDemoTeams(): Team[] {
    const now = Date.now();
    this.state.phase = 'active';
    if (!this.state.timer.running) {
      this.state.timer = {
        durationSeconds: DEFAULT_DURATION_SECONDS,
        remainingSeconds: 34 * 60 + 18,
        startedAt: now,
        running: true,
      };
    }

    const demo: Team[] = [
      {
        id: 'demo_1',
        code: 'DET-404A',
        name: 'Syntax Sleuths',
        members: ['Aarav K', 'Meera S', 'Rohan D'],
        currentRoom: 5,
        clearedRooms: {
          1: now - 23 * 60_000,
          2: now - 19 * 60_000,
          3: now - 14 * 60_000,
          4: now - 8 * 60_000,
          5: now - 3 * 60_000,
        },
        hintTokens: 3,
        hintsUnlocked: { '2:0': true },
        joinedAt: now - 26 * 60_000,
        finishedAt: now - 3 * 60_000,
        finishDurationMs: 22 * 60_000 + 42_000,
        lastClearAt: now - 3 * 60_000,
        victoryFlag: 'IEEE{R0GU3_1NT3RN_C4UGHT}',
      },
      {
        id: 'demo_2',
        code: 'DET-771B',
        name: 'Null Pointers',
        members: ['Diya R', 'Karthik V'],
        currentRoom: 5,
        clearedRooms: {
          1: now - 22 * 60_000,
          2: now - 17 * 60_000,
          3: now - 12 * 60_000,
          4: now - 6 * 60_000,
          5: now - 1 * 60_000,
        },
        hintTokens: 2,
        hintsUnlocked: { '3:1': true },
        joinedAt: now - 26 * 60_000,
        finishedAt: now - 1 * 60_000,
        finishDurationMs: 24 * 60_000 + 15_000,
        lastClearAt: now - 1 * 60_000,
        victoryFlag: 'IEEE{R0GU3_1NT3RN_C4UGHT}',
      },
      {
        id: 'demo_3',
        code: 'DET-902C',
        name: 'Binary Bandits',
        members: ['Sneha P', 'Vikram N', 'Ananya M'],
        currentRoom: 5,
        clearedRooms: {
          1: now - 20 * 60_000,
          2: now - 15 * 60_000,
          3: now - 10 * 60_000,
          4: now - 4 * 60_000,
        },
        hintTokens: 2,
        hintsUnlocked: { '4:1': true },
        joinedAt: now - 25 * 60_000,
        finishedAt: null,
        finishDurationMs: null,
        lastClearAt: now - 4 * 60_000,
        victoryFlag: null,
      },
      {
        id: 'demo_4',
        code: 'DET-318D',
        name: 'Stack Tracers',
        members: ['Rahul J', 'Nisha T'],
        currentRoom: 4,
        clearedRooms: {
          1: now - 18 * 60_000,
          2: now - 13 * 60_000,
          3: now - 7 * 60_000,
        },
        hintTokens: 1,
        hintsUnlocked: { '3:2': true },
        joinedAt: now - 25 * 60_000,
        finishedAt: null,
        finishDurationMs: null,
        lastClearAt: now - 7 * 60_000,
        victoryFlag: null,
      },
      {
        id: 'demo_5',
        code: 'DET-559E',
        name: 'Byte Forensics',
        members: ['Pooja G', 'Siddharth L', 'Tanvi B'],
        currentRoom: 3,
        clearedRooms: {
          1: now - 16 * 60_000,
          2: now - 9 * 60_000,
        },
        hintTokens: 3,
        hintsUnlocked: {},
        joinedAt: now - 24 * 60_000,
        finishedAt: null,
        finishDurationMs: null,
        lastClearAt: now - 9 * 60_000,
        victoryFlag: null,
      },
      {
        id: 'demo_6',
        code: 'DET-640F',
        name: 'Cold Case Coders',
        members: ['Arjun M', 'Kavya R'],
        currentRoom: 2,
        clearedRooms: {
          1: now - 11 * 60_000,
        },
        hintTokens: 2,
        hintsUnlocked: { '1:1': true },
        joinedAt: now - 22 * 60_000,
        finishedAt: null,
        finishDurationMs: null,
        lastClearAt: now - 11 * 60_000,
        victoryFlag: null,
      },
    ];

    // Keep any already-registered non-demo teams alongside seeded demo squads
    const nonDemo = this.state.teams.filter((t) => !t.id.startsWith('demo_'));
    this.state.teams = [...nonDemo, ...demo];

    this.state.activities = [
      {
        id: 'act_demo_1',
        timestamp: now - 1 * 60_000,
        teamId: 'demo_2',
        teamName: 'Null Pointers',
        type: 'victory',
        roomId: 5,
        message: 'CASE CLOSED! Squad "Null Pointers" cracked Exhibit 05 & deployed the fix (2 tokens unused)!',
      },
      {
        id: 'act_demo_2',
        timestamp: now - 3 * 60_000,
        teamId: 'demo_1',
        teamName: 'Syntax Sleuths',
        type: 'victory',
        roomId: 5,
        message: 'CASE CLOSED! Squad "Syntax Sleuths" cracked Exhibit 05 & deployed the fix (3 tokens unused)!',
      },
      {
        id: 'act_demo_3',
        timestamp: now - 4 * 60_000,
        teamId: 'demo_3',
        teamName: 'Binary Bandits',
        type: 'clear',
        roomId: 4,
        message: 'Squad "Binary Bandits" cracked Exhibit 04: The Tampered Trail.',
      },
      {
        id: 'act_demo_4',
        timestamp: now - 7 * 60_000,
        teamId: 'demo_4',
        teamName: 'Stack Tracers',
        type: 'clear',
        roomId: 3,
        message: 'Squad "Stack Tracers" cracked Exhibit 03: The Rigged Lock.',
      },
    ];

    this.save();
    return this.state.teams;
  }

  resetAll(): void {
    this.state = createInitialState();
    this.save();
  }
}
