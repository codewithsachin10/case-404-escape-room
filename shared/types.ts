export type EventPhase = 'briefing' | 'active' | 'paused' | 'debrief';

export type RoomId = 1 | 2 | 3 | 4 | 5;

export type HintTier = 0 | 1 | 2;

export type AiProctorMode = 'off' | 'smart' | 'continuous';

export type ProctorEventType =
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'FULLSCREEN_EXIT'
  | 'COPY_BLOCKED'
  | 'PASTE_BLOCKED'
  | 'SHORTCUT_BLOCKED'
  | 'RIGHT_CLICK_BLOCKED'
  | 'SPLIT_SCREEN_DETECTED'
  | 'PAGE_LEAVE_ATTEMPT'
  | 'SUSPICIOUS_INJECTION'
  | 'AI_EXTENSION_DETECTED'
  | 'DEVTOOLS_OPEN'
  | 'FAILED_INTERROGATION'
  | 'TAB_ONLY_SHARE'
  | 'SCREEN_SHARE_STOPPED'
  | 'SCREEN_SHARE_DECLINED'
  | 'AI_VISION_VIOLATION';

export type ProctorSeverity = 'low' | 'medium' | 'high';

export interface ProctorEvent {
  id: string;
  timestamp: number;
  teamId: string;
  teamName: string;
  type: ProctorEventType;
  severity: ProctorSeverity;
  detail: string;
  roomId?: number;
  detectedTool?: string;
  screenshotDataUrl?: string;
}

export interface ScreenFramePayload {
  teamId: string;
  teamName: string;
  roomId: number;
  timestamp: number;
  dataUrl: string;
  displaySurface: 'monitor' | 'window' | 'browser' | 'unknown';
  sharingActive: boolean;
  trigger: 'periodic' | 'event' | 'manual';
}

export interface Team {
  id: string;
  code: string;
  name: string;
  members: string[];
  currentRoom: number;
  clearedRooms: Record<number, number>; // roomId -> timestamp ms
  hintTokens: number;
  hintsUnlocked: Record<string, boolean>; // `${roomId}:${tier}` -> true
  joinedAt: number;
  finishedAt: number | null;
  finishDurationMs: number | null;
  lastClearAt: number | null;
  victoryFlag: string | null;
  aiOffences?: number;
  disqualified?: boolean;
}

export interface ActivityItem {
  id: string;
  timestamp: number;
  teamId: string;
  teamName: string;
  type: 'join' | 'clear' | 'hint' | 'victory' | 'admin';
  message: string;
  roomId?: number;
}

export interface BroadcastAlert {
  id: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  createdAt: number;
}

export interface TimerState {
  durationSeconds: number;
  remainingSeconds: number;
  startedAt: number | null;
  running: boolean;
}

export interface AdminSettings {
  requireMentorPin: boolean;
  mentorPin: string;
  aiProctorMode: AiProctorMode;
  strictLockdown?: boolean;
}

export interface RtcSignalPayload {
  teamId: string;
  sessionId: string;
  sender: 'admin' | 'student';
  kind: 'request' | 'offer' | 'answer' | 'ice' | 'stop';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface FocusStreamPayload {
  teamId: string;
  active: boolean;
}

export interface EventSnapshot {
  phase: EventPhase;
  timer: TimerState;
  teams: Team[];
  rankedTeams: Team[];
  activities: ActivityItem[];
  proctorEvents: ProctorEvent[];
  latestBroadcast: BroadcastAlert | null;
  settings: AdminSettings;
  serverTime: number;
}
