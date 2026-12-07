import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Eye,
  FlaskConical,
  ImagePlus,
  Maximize2,
  Monitor,
  MonitorOff,
  Radio,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Unlock,
  X,
} from 'lucide-react';
import type {
  AiProctorMode,
  ProctorEvent,
  RtcSignalPayload,
  ScreenFramePayload,
  Team,
} from '../../shared/types.js';
import {
  computeUnifiedThreatScore,
  type AiToolClass,
  type MlPredictionResult,
  type RegionOcrInput,
  type VisualFeatureVector,
} from '../../shared/proctorFeatures.js';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient.js';
import { useEvent } from '../services/syncClient.js';
import { TRAINED_PROCTOR_MODEL } from '../ml/trainedProctorModel.js';
import {
  analyzeScreenLocally,
  analyzeTextLocally,
  getOnlineTrainingStats,
  resetOnlineFeedback,
  trainOnlineFeedback,
  type LocalProctorScanResult,
} from '../ml/localProctorEngine.js';

interface AdminCctvPanelProps {
  adminPin: string;
  onActionNotice: (msg: string) => void;
}

interface AlertScanMeta {
  regions: RegionOcrInput;
  ocrText: string;
  ocrSnippet: string;
  probability: number;
  linearProbability: number;
  mlpProbability: number;
  ensembleAgreement: 'unanimous' | 'split';
  topClasses: Array<{ tool: AiToolClass; probability: number }>;
  matchedSignals: string[];
  visualFeatures: VisualFeatureVector;
  inferenceMs: number;
  fastPathUsed: boolean;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export function computeTeamIntegrity(
  teamId: string,
  events: ProctorEvent[]
): 'CLEAN' | 'WATCH' | 'FLAGGED' {
  const mine = events.filter((e) => e.teamId === teamId);
  const highCount = mine.filter((e) => e.severity === 'high').length;
  const medCount = mine.filter((e) => e.severity === 'medium').length;
  if (highCount >= 2 || mine.some((e) => e.type === 'AI_VISION_VIOLATION')) {
    return 'FLAGGED';
  }
  if (highCount === 1 || medCount >= 2) {
    return 'WATCH';
  }
  return 'CLEAN';
}

function AgeBadge({ timestamp }: { timestamp: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ageSec = Math.max(0, Math.round((now - timestamp) / 1000));
  return (
    <span className="absolute right-2 top-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
      {ageSec <= 3 ? 'LIVE' : `${ageSec}s ago`}
    </span>
  );
}

interface CctvTileCardProps {
  team: Team;
  frame?: ScreenFramePayload;
  integrity: 'CLEAN' | 'WATCH' | 'FLAGGED';
  threat: { score: number; level: 'SAFE' | 'ELEVATED' | 'HIGH' | 'CRITICAL' };
  violationCount: number;
  switchCount: number;
  scanning: boolean;
  onZoom: (teamId: string) => void;
  onScan: (frame: ScreenFramePayload) => void;
  onUnlock: (team: Team) => void;
}

const CctvTileCard = memo(function CctvTileCard({
  team,
  frame,
  integrity,
  threat,
  violationCount,
  switchCount,
  scanning,
  onZoom,
  onScan,
  onUnlock,
}: CctvTileCardProps) {
  const exhibitLabel =
    ['A', 'B', 'C', 'D', 'E'][(team.currentRoom || 1) - 1] || 'A';

  return (
    <div
      className={`card-hover overflow-hidden rounded-xl border bg-[#0B0E14] flex flex-col ${
        integrity === 'FLAGGED' || threat.level === 'CRITICAL'
          ? 'border-red-500/75'
          : integrity === 'WATCH' || threat.level === 'HIGH'
          ? 'border-amber-500/60'
          : 'border-slate-800'
      }`}
    >
      <button
        type="button"
        onClick={() => onZoom(team.id)}
        className="group relative aspect-video w-full overflow-hidden bg-[#080B10] text-left"
      >
        {frame?.sharingActive && frame.dataUrl ? (
          <>
            <img
              src={frame.dataUrl}
              alt={`${team.name} live screen`}
              decoding="async"
              className="h-full w-full object-cover"
            />
            <AgeBadge timestamp={frame.timestamp} />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-slate-500">
            <MonitorOff className="h-6 w-6 text-slate-600" />
            <span className="font-mono text-[10px] uppercase">
              {frame && !frame.sharingActive
                ? 'SCREEN SHARE STOPPED'
                : 'AWAITING STREAM'}
            </span>
          </div>
        )}
        {threat.score >= 28 && (
          <span
            className={`absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
              threat.level === 'CRITICAL'
                ? 'bg-red-600 text-white'
                : threat.level === 'HIGH'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-sky-500/80 text-white'
            }`}
          >
            THREAT {threat.score}
          </span>
        )}
        <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-1 font-mono text-[10px] text-slate-100 opacity-0 transition-opacity group-hover:opacity-100 inline-flex items-center gap-1">
          <Maximize2 className="h-3 w-3" />
          <span>1080p Live</span>
        </span>
      </button>

      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">
              {team.name}
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              Exhibit {exhibitLabel} · {team.hintTokens}🪙
              {switchCount > 0 && (
                <span className="ml-1.5 text-red-300 font-semibold tabular-nums">
                  · {switchCount} switch{switchCount === 1 ? '' : 'es'}
                </span>
              )}
              {violationCount > 0 && (
                <span className="ml-1.5 text-amber-300 font-semibold tabular-nums">
                  · {violationCount} alert{violationCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
          </div>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
              integrity === 'FLAGGED'
                ? 'bg-red-500/20 text-red-300'
                : integrity === 'WATCH'
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {integrity}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono">
          <span
            className={`inline-flex items-center gap-1 ${
              frame?.sharingActive
                ? frame.displaySurface === 'monitor'
                  ? 'text-emerald-400'
                  : 'text-amber-300'
                : 'text-red-400'
            }`}
          >
            <Monitor className="h-3 w-3" />
            {frame?.sharingActive
              ? frame.displaySurface === 'monitor'
                ? 'ENTIRE SCREEN'
                : frame.displaySurface.toUpperCase()
              : 'NO STREAM'}
          </span>

          <div className="flex items-center gap-1">
            {(switchCount >= 3 || integrity === 'FLAGGED') && (
              <button
                type="button"
                onClick={() => onUnlock(team)}
                className="btn-press inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-emerald-300 hover:bg-emerald-500/25"
                title="Remotely unlock 3-strike hard lockout"
              >
                <Unlock className="h-3 w-3" />
                <span>Unlock</span>
              </button>
            )}
            {frame?.sharingActive && frame.dataUrl && (
              <button
                type="button"
                disabled={scanning}
                onClick={() => onScan(frame)}
                className="btn-press inline-flex items-center gap-1 rounded border border-slate-700 bg-[#141923] px-2 py-0.5 text-amber-300 hover:border-amber-400 disabled:opacity-50"
              >
                <ScanSearch className="h-3 w-3" />
                <span>{scanning ? 'Scanning...' : 'ML Scan'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export function AdminCctvPanel({
  adminPin,
  onActionNotice,
}: AdminCctvPanelProps) {
  const {
    snapshot,
    latestFrames,
    aiAlerts,
    dismissAiAlert,
    broadcastAiAlert,
    sendFocusStream,
    sendRtcSignal,
    sendProctorUnlock,
    onRtcSignal,
    adminRequest,
  } = useEvent();

  const [zoomTeamId, setZoomTeamId] = useState<string | null>(null);
  const [eventFilter, setEventFilter] = useState<'all' | 'high' | 'tab'>('all');
  const [scanningTeamId, setScanningTeamId] = useState<string | null>(null);
  const [scanResultNote, setScanResultNote] = useState<string | null>(null);
  const [rtcStreamMode, setRtcStreamMode] = useState<'connecting' | 'webrtc' | 'fallback'>(
    'connecting'
  );
  const [onlineUpdates, setOnlineUpdates] = useState<number>(
    () => getOnlineTrainingStats().feedbackCount
  );
  const [alertMetaMap, setAlertMetaMap] = useState<Record<string, AlertScanMeta>>({});
  const [latestMlByTeam, setLatestMlByTeam] = useState<
    Record<string, { prob: number; streak: number }>
  >({});

  // Interactive ML Lab State
  const [testLabOpen, setTestLabOpen] = useState(false);
  const [testLabMode, setTestLabMode] = useState<'text' | 'image'>('text');
  const [testLabUrl, setTestLabUrl] = useState('localhost:4000/play | chatgpt.com/c/new');
  const [testLabText, setTestLabText] = useState(
    'Message ChatGPT Ask anything Here is the fixed React Native component Copy code'
  );
  const [imageScanBusy, setImageScanBusy] = useState(false);
  const [imageScanPreview, setImageScanPreview] = useState<string | null>(null);
  const [imageScanResult, setImageScanResult] = useState<LocalProctorScanResult | null>(
    null
  );

  const lastAnalyzedAtRef = useRef<Record<string, number>>({});
  const inFlightRef = useRef<number>(0);
  const zoomVideoRef = useRef<HTMLVideoElement | null>(null);
  const zoomRemoteStreamRef = useRef<MediaStream | null>(null);

  const aiMode = snapshot.settings.aiProctorMode ?? 'off';
  const metrics = TRAINED_PROCTOR_MODEL.metrics;

  const testLabResult: MlPredictionResult | null = useMemo(() => {
    const trimmed = testLabText.trim();
    const urlTrimmed = testLabUrl.trim();
    if (!trimmed && !urlTrimmed) return null;
    return analyzeTextLocally(trimmed, urlTrimmed);
  }, [testLabText, testLabUrl, onlineUpdates]);

  // Expose live scan helper on window ONLY inside AdminConsole for Playwright/DevTools verification
  useEffect(() => {
    (window as unknown as { __case404AnalyzeImage?: typeof analyzeScreenLocally }).__case404AnalyzeImage =
      analyzeScreenLocally;
    return () => {
      delete (window as unknown as { __case404AnalyzeImage?: typeof analyzeScreenLocally })
        .__case404AnalyzeImage;
    };
  }, []);

  // Negotiate direct 1-to-1 1080p WebRTC stream + fast HD fallback while Zoom Modal is open
  useEffect(() => {
    if (!zoomTeamId) {
      setRtcStreamMode('connecting');
      return;
    }

    const sessionId = `rtc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let disposed = false;
    let pc: RTCPeerConnection | null = null;
    const pendingIce: RTCIceCandidateInit[] = [];

    setRtcStreamMode('connecting');
    sendFocusStream({ teamId: zoomTeamId, active: true });
    sendRtcSignal({
      teamId: zoomTeamId,
      sessionId,
      sender: 'admin',
      kind: 'request',
    });

    const fallbackTimer = setTimeout(() => {
      if (!disposed) {
        setRtcStreamMode((prev) => (prev === 'webrtc' ? 'webrtc' : 'fallback'));
      }
    }, 3000);

    const unsub = onRtcSignal(async (signal: RtcSignalPayload) => {
      if (
        disposed ||
        signal.teamId !== zoomTeamId ||
        signal.sessionId !== sessionId ||
        signal.sender !== 'student'
      ) {
        return;
      }

      if (signal.kind === 'offer' && signal.sdp) {
        try {
          if (pc) pc.close();
          pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

          pc.ontrack = (ev) => {
            const remoteStream = ev.streams?.[0] ?? new MediaStream([ev.track]);
            zoomRemoteStreamRef.current = remoteStream;
            if (zoomVideoRef.current) {
              zoomVideoRef.current.srcObject = remoteStream;
              zoomVideoRef.current.play().catch(() => {});
            }
            setRtcStreamMode('webrtc');
          };

          pc.onicecandidate = (ev) => {
            if (ev.candidate && !disposed) {
              sendRtcSignal({
                teamId: zoomTeamId,
                sessionId,
                sender: 'admin',
                kind: 'ice',
                candidate: ev.candidate.toJSON(),
              });
            }
          };

          pc.onconnectionstatechange = () => {
            if (disposed || !pc) return;
            if (pc.connectionState === 'connected') {
              setRtcStreamMode('webrtc');
            } else if (
              pc.connectionState === 'failed' ||
              pc.connectionState === 'disconnected'
            ) {
              setRtcStreamMode('fallback');
            }
          };

          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          for (const cand of pendingIce.splice(0)) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendRtcSignal({
            teamId: zoomTeamId,
            sessionId,
            sender: 'admin',
            kind: 'answer',
            sdp: { type: answer.type, sdp: answer.sdp },
          });
        } catch {
          setRtcStreamMode('fallback');
        }
      } else if (signal.kind === 'ice' && signal.candidate) {
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
        } else {
          pendingIce.push(signal.candidate);
        }
      }
    });

    return () => {
      disposed = true;
      clearTimeout(fallbackTimer);
      unsub();
      if (pc) {
        try {
          pc.close();
        } catch {
          // ignore
        }
      }
      if (zoomVideoRef.current) {
        zoomVideoRef.current.srcObject = null;
      }
      zoomRemoteStreamRef.current = null;
      sendRtcSignal({
        teamId: zoomTeamId,
        sessionId,
        sender: 'admin',
        kind: 'stop',
      });
      sendFocusStream({ teamId: zoomTeamId, active: false });
    };
  }, [onRtcSignal, sendFocusStream, sendRtcSignal, zoomTeamId]);

  useEffect(() => {
    if (rtcStreamMode === 'webrtc' && zoomVideoRef.current && zoomRemoteStreamRef.current) {
      if (zoomVideoRef.current.srcObject !== zoomRemoteStreamRef.current) {
        zoomVideoRef.current.srcObject = zoomRemoteStreamRef.current;
        zoomVideoRef.current.play().catch(() => {});
      }
    }
  }, [rtcStreamMode]);

  const recordViolationOnBackend = useCallback(
    async (frame: ScreenFramePayload, res: LocalProctorScanResult) => {
      const pct = Math.round(res.probability * 100);
      const alertId = `ml_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const alert: ProctorEvent = {
        id: alertId,
        timestamp: Date.now(),
        teamId: frame.teamId,
        teamName: frame.teamName,
        type: 'AI_VISION_VIOLATION',
        severity: 'high',
        detail: `${res.detectedTool} (${pct}% Ensemble | L:${Math.round(
          res.linearProbability * 100
        )}% M:${Math.round(res.mlpProbability * 100)}%): ${res.reason}`,
        roomId: frame.roomId,
        detectedTool: res.detectedTool,
        screenshotDataUrl: frame.dataUrl,
      };

      setAlertMetaMap((prev) => ({
        ...prev,
        [alertId]: {
          regions: res.regions,
          ocrText: res.ocrText,
          ocrSnippet: res.ocrSnippet,
          probability: res.probability,
          linearProbability: res.linearProbability,
          mlpProbability: res.mlpProbability,
          ensembleAgreement: res.ensembleAgreement,
          topClasses: res.topClasses,
          matchedSignals: res.matchedSignals,
          visualFeatures: res.visualFeatures,
          inferenceMs: res.inferenceMs,
          fastPathUsed: res.fastPathUsed,
        },
      }));

      broadcastAiAlert(alert);

      if (isSupabaseConfigured && supabase) {
        await supabase.rpc('log_proctor_event', {
          p_team_id: frame.teamId,
          p_type: 'AI_VISION_VIOLATION',
          p_severity: 'high',
          p_detail: alert.detail,
          p_room_id: frame.roomId,
          p_detected_tool: alert.detectedTool ?? null,
        });
      } else {
        await fetch(`/api/teams/${frame.teamId}/proctor`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'AI_VISION_VIOLATION',
            severity: 'high',
            detail: alert.detail,
            roomId: frame.roomId,
            detectedTool: alert.detectedTool,
          }),
        }).catch(() => {});
      }
    },
    [broadcastAiAlert]
  );

  const analyzeFrame = useCallback(
    async (frame: ScreenFramePayload, manual = false) => {
      if (!frame.dataUrl || !frame.sharingActive) return;
      if (!manual && inFlightRef.current >= 1) return;

      inFlightRef.current += 1;
      if (manual) setScanningTeamId(frame.teamId);
      lastAnalyzedAtRef.current[frame.teamId] = Date.now();

      try {
        const res = await analyzeScreenLocally(frame.dataUrl);
        const pct = Math.round(res.probability * 100);

        setLatestMlByTeam((prev) => {
          const prevEntry = prev[frame.teamId];
          const streak = res.violation ? (prevEntry?.streak ?? 0) + 1 : 0;
          return { ...prev, [frame.teamId]: { prob: res.probability, streak } };
        });

        if (manual) {
          const sigText =
            res.matchedSignals.length > 0
              ? ` | Signals: ${res.matchedSignals.slice(0, 3).join(', ')}`
              : '';
          setScanResultNote(
            res.violation
              ? `FLAGGED (${frame.teamName} · ${pct}% · ${res.inferenceMs}ms${
                  res.fastPathUsed ? ' FAST-PATH' : ''
                }): ${res.detectedTool}${sigText}`
              : `CLEAN (${frame.teamName} · ${100 - pct}% safe · ${res.inferenceMs}ms): ${res.reason}`
          );
        }

        if (res.violation) {
          await recordViolationOnBackend(frame, res);
        }
      } catch (err) {
        if (manual) {
          setScanResultNote(
            err instanceof Error ? err.message : 'Local ML scan failed.'
          );
        }
      } finally {
        inFlightRef.current = Math.max(0, inFlightRef.current - 1);
        if (manual) setScanningTeamId(null);
      }
    },
    [recordViolationOnBackend]
  );

  const handleTileScan = useCallback(
    (frame: ScreenFramePayload) => {
      void analyzeFrame(frame, true);
    },
    [analyzeFrame]
  );

  const handleRemoteUnlock = useCallback(
    (targetTeam: Team) => {
      sendProctorUnlock(targetTeam.id);
      onActionNotice(`Sent remote lockout unlock signal to ${targetTeam.name}.`);
    },
    [onActionNotice, sendProctorUnlock]
  );

  const handleLabImageUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setImageScanBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      setImageScanPreview(dataUrl);
      const res = await analyzeScreenLocally(dataUrl);
      setImageScanResult(res);
    } catch (err) {
      setScanResultNote(
        err instanceof Error ? err.message : 'Screenshot inspection failed.'
      );
    } finally {
      setImageScanBusy(false);
    }
  };

  // Automatic Smart / Continuous Custom ML monitoring loop
  useEffect(() => {
    if (aiMode === 'off') return;

    const minIntervalMs = aiMode === 'continuous' ? 12000 : 35000;
    const now = Date.now();

    Object.values(latestFrames).forEach((frame) => {
      if (!frame.sharingActive || !frame.dataUrl) return;
      const last = lastAnalyzedAtRef.current[frame.teamId] ?? 0;
      const isEventFrame = frame.trigger === 'event' && now - last >= 6000;
      const isDuePeriodic = now - last >= minIntervalMs;

      if (isEventFrame || isDuePeriodic) {
        void analyzeFrame(frame, false);
      }
    });
  }, [aiMode, analyzeFrame, latestFrames]);

  const setProctorMode = async (mode: AiProctorMode) => {
    try {
      await adminRequest('/api/admin/settings', adminPin, {
        aiProctorMode: mode,
      });
      onActionNotice(`Custom ML Ensemble v2 set to ${mode.toUpperCase()}`);
    } catch (err) {
      onActionNotice(
        `Error: ${err instanceof Error ? err.message : 'Failed to update mode'}`
      );
    }
  };

  const issuePenalty = async (teamId: string, teamName: string, alertId?: string) => {
    try {
      await adminRequest(`/api/admin/team/${teamId}/override`, adminPin, {
        recordAiOffence: true,
      });
      if (alertId) dismissAiAlert(alertId);
      onActionNotice(`Issued No-AI penalty to ${teamName}`);
    } catch (err) {
      onActionNotice(
        `Error: ${err instanceof Error ? err.message : 'Penalty failed'}`
      );
    }
  };

  const handleTrainFeedback = (alert: ProctorEvent, isViolation: boolean) => {
    const meta = alertMetaMap[alert.id];
    const input: string | RegionOcrInput = meta?.regions ?? alert.detail;
    const { feedbackCount } = trainOnlineFeedback(
      input,
      meta?.visualFeatures,
      isViolation
    );
    setOnlineUpdates(feedbackCount);
    if (!isViolation) {
      dismissAiAlert(alert.id);
    }
    onActionNotice(
      `Ensemble updated online (+1 ${isViolation ? 'Confirmed AI' : 'Marked Safe'} sample, ${feedbackCount} total updates).`
    );
  };

  const zoomedTeam: Team | null = useMemo(() => {
    if (!zoomTeamId) return null;
    return snapshot.teams.find((t) => t.id === zoomTeamId) ?? null;
  }, [snapshot.teams, zoomTeamId]);

  const zoomedFrame = zoomTeamId ? latestFrames[zoomTeamId] : undefined;

  const handleZoomMlScan = () => {
    if (!zoomedTeam) return;
    const v = zoomVideoRef.current;
    if (rtcStreamMode === 'webrtc' && v && v.readyState >= 2 && v.videoWidth > 0) {
      const c = document.createElement('canvas');
      const targetW = Math.min(1280, v.videoWidth);
      const targetH = Math.round((targetW * v.videoHeight) / Math.max(1, v.videoWidth));
      c.width = targetW;
      c.height = targetH;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(v, 0, 0, targetW, targetH);
        const liveDataUrl = c.toDataURL('image/jpeg', 0.86);
        void analyzeFrame(
          {
            teamId: zoomedTeam.id,
            teamName: zoomedTeam.name,
            roomId: zoomedTeam.currentRoom,
            timestamp: Date.now(),
            dataUrl: liveDataUrl,
            displaySurface: zoomedFrame?.displaySurface ?? 'monitor',
            sharingActive: true,
            trigger: 'manual',
          },
          true
        );
        return;
      }
    }
    if (zoomedFrame?.sharingActive && zoomedFrame.dataUrl) {
      void analyzeFrame(zoomedFrame, true);
    }
  };

  // Pre-group proctor events once per update + Unified Threat Score per squad
  const { teamIntegrityMap, teamViolationCounts, teamSwitchCounts, teamThreatMap } = useMemo(() => {
    const grouped = new Map<string, ProctorEvent[]>();
    for (const ev of snapshot.proctorEvents ?? []) {
      const list = grouped.get(ev.teamId);
      if (list) list.push(ev);
      else grouped.set(ev.teamId, [ev]);
    }
    const integrityMap = new Map<string, 'CLEAN' | 'WATCH' | 'FLAGGED'>();
    const counts = new Map<string, number>();
    const switches = new Map<string, number>();
    const threats = new Map<string, { score: number; level: 'SAFE' | 'ELEVATED' | 'HIGH' | 'CRITICAL' }>();

    const recentCutoff = Date.now() - 5 * 60 * 1000;
    for (const team of snapshot.rankedTeams) {
      const list = grouped.get(team.id) ?? [];
      counts.set(team.id, list.length);
      switches.set(
        team.id,
        list.filter((e) => e.type === 'TAB_SWITCH' || e.type === 'WINDOW_BLUR').length
      );
      integrityMap.set(team.id, computeTeamIntegrity(team.id, list));

      const recent = list.filter((e) => e.timestamp >= recentCutoff);
      const mlEntry = latestMlByTeam[team.id];
      threats.set(
        team.id,
        computeUnifiedThreatScore({
          mlProbability: mlEntry?.prob ?? 0,
          consecutiveFlags: mlEntry?.streak ?? 0,
          recentTabSwitches: recent.filter(
            (e) => e.type === 'TAB_SWITCH' || e.type === 'WINDOW_BLUR'
          ).length,
          recentPasteBlocks: recent.filter((e) => e.type === 'PASTE_BLOCKED').length,
          recentSplitScreens: recent.filter((e) => e.type === 'SPLIT_SCREEN_DETECTED').length,
        })
      );
    }
    return {
      teamIntegrityMap: integrityMap,
      teamViolationCounts: counts,
      teamSwitchCounts: switches,
      teamThreatMap: threats,
    };
  }, [latestMlByTeam, snapshot.proctorEvents, snapshot.rankedTeams]);

  const filteredEvents = useMemo(() => {
    const evs = snapshot.proctorEvents ?? [];
    if (eventFilter === 'high') {
      return evs.filter((e) => e.severity === 'high');
    }
    if (eventFilter === 'tab') {
      return evs.filter(
        (e) =>
          e.type === 'TAB_SWITCH' ||
          e.type === 'WINDOW_BLUR' ||
          e.type === 'FULLSCREEN_EXIT' ||
          e.type === 'SPLIT_SCREEN_DETECTED'
      );
    }
    return evs;
  }, [eventFilter, snapshot.proctorEvents]);

  return (
    <div className="space-y-6">
      {/* Custom Trained V2 Neural+Linear Ensemble Master Bar */}
      <div className="rounded-2xl border border-slate-800 bg-[#141923] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-dossier text-lg text-[#F3E8D2]">
                  CUSTOM AI PROCTOR v2.0 (NEURAL + LINEAR ENSEMBLE)
                </h2>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                  3-ZONE ROI OCR + {TRAINED_PROCTOR_MODEL.mlpHiddenSize}-UNIT MLP · ZERO API KEY
                </span>
                {onlineUpdates > 0 && (
                  <span className="rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-sky-300">
                    +{onlineUpdates} ONLINE TRAINED
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Cascaded URL/Tab fast-path + 16 visual layout detectors + 2-Layer ReLU Neural Network &amp; Linear Ensemble across{' '}
                <span className="text-slate-200">
                  12 classes (ChatGPT, Gemini, Claude, Copilot, Perplexity, DeepSeek, Grok, AI Overview, Cursor/Bolt/v0, AI Extensions, AI Prompts)
                </span>
                .
              </p>
              <div className="mt-2 flex flex-wrap gap-2 font-mono text-[10px] text-slate-300">
                <span className="rounded border border-slate-700 bg-[#0B0E14] px-2 py-0.5">
                  5-Fold CV F1: <strong className="text-emerald-300">{(metrics.f1Score * 100).toFixed(1)}%</strong>
                </span>
                <span className="rounded border border-slate-700 bg-[#0B0E14] px-2 py-0.5">
                  Ensemble Acc: <strong className="text-emerald-300">{(metrics.accuracy * 100).toFixed(1)}%</strong>{' '}
                  (Lin {(metrics.linearAccuracy * 100).toFixed(0)}% / MLP {(metrics.mlpAccuracy * 100).toFixed(0)}%)
                </span>
                <span className="rounded border border-slate-700 bg-[#0B0E14] px-2 py-0.5">
                  12-Class Tool Acc: <strong className="text-amber-300">{(metrics.toolAccuracy * 100).toFixed(1)}%</strong>
                </span>
                <span className="rounded border border-slate-700 bg-[#0B0E14] px-2 py-0.5">
                  FPR: <strong className="text-sky-300">{(metrics.falsePositiveRate * 100).toFixed(2)}%</strong> ·{' '}
                  TP={metrics.confusionMatrix.tp} FP={metrics.confusionMatrix.fp} TN={metrics.confusionMatrix.tn} FN={metrics.confusionMatrix.fn}
                </span>
                <span className="rounded border border-slate-700 bg-[#0B0E14] px-2 py-0.5">
                  Features: <strong>{metrics.featureCount}</strong> ({metrics.totalSamples} samples)
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B0E14] p-1">
              {(['off', 'smart', 'continuous'] as AiProctorMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setProctorMode(mode)}
                  className={`btn-press rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                    aiMode === mode
                      ? mode === 'off'
                        ? 'bg-slate-700 text-white'
                        : 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode === 'smart' ? 'Smart (Rec)' : mode}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTestLabOpen((o) => !o)}
                className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0E14] px-2.5 py-1 font-mono text-[11px] text-amber-300 hover:border-amber-400"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>{testLabOpen ? 'Hide V2 Model Lab' : 'V2 Model Lab (Test Image / Prompt)'}</span>
              </button>
              {onlineUpdates > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    resetOnlineFeedback();
                    setOnlineUpdates(0);
                    onActionNotice('Reset local online ML fine-tuning deltas.');
                  }}
                  className="btn-press inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0B0E14] px-2 py-1 font-mono text-[10px] text-slate-400 hover:text-white"
                  title="Reset live fine-tuning feedback"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset Online</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Interactive V2 Model Test Lab (Screenshot Upload + Region Text Simulator) */}
        {testLabOpen && (
          <div className="rounded-xl border border-amber-500/30 bg-[#0B0E14] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold uppercase text-amber-300">
                  V2 Ensemble Diagnostics Lab
                </span>
                <div className="flex rounded-lg border border-slate-800 bg-[#141923] p-0.5 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setTestLabMode('text')}
                    className={`rounded px-2 py-0.5 ${
                      testLabMode === 'text' ? 'bg-amber-400 font-bold text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Region Text / URL
                  </button>
                  <button
                    type="button"
                    onClick={() => setTestLabMode('image')}
                    className={`rounded px-2 py-0.5 ${
                      testLabMode === 'image' ? 'bg-amber-400 font-bold text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Real Screenshot OCR
                  </button>
                </div>
              </div>

              {testLabMode === 'text' && (
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                  {[
                    ['Split ChatGPT', 'localhost:4000/play | chatgpt.com/c/new', 'CASE #404 Exhibit A Message ChatGPT fix this react native bug'],
                    ['Background Gemini Tab', 'CASE #404 | Google Gemini - Chrome localhost:4000/play', 'CASE #404 Exhibit B Screen.tsx Phone Simulator'],
                    ['Cursor AI Agent', 'cursor.com Screen.tsx', 'Cursor Composer Agent Apply Fix Accept Diff Ctrl+L'],
                    ['Google AI Overview', 'google.com/search?q=react+native+fix', 'AI Overview Generative AI is experimental To fix invisible View set flex 1'],
                    ['Case #404 Rules [Safe]', 'localhost:4000/rules CASE #404', '4.1 NO AI RULE ChatGPT Gemini Copilot Claude disallowed SHARE ENTIRE SCREEN'],
                  ].map(([lbl, u, b]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        setTestLabUrl(u);
                        setTestLabText(b);
                      }}
                      className="rounded border border-slate-700 bg-[#141923] px-2 py-0.5 text-slate-300 hover:border-amber-400 hover:text-white"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {testLabMode === 'text' ? (
              <div className="space-y-2.5">
                <div className="grid gap-2 md:grid-cols-2">
                  <input
                    type="text"
                    value={testLabUrl}
                    onChange={(e) => setTestLabUrl(e.target.value)}
                    placeholder="Zone 1: Top URL Bar / Browser Tabs..."
                    className="w-full rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 font-mono text-xs text-sky-200 focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={testLabText}
                    onChange={(e) => setTestLabText(e.target.value)}
                    placeholder="Zone 2 & 3: Screen Body / Prompt Text..."
                    className="w-full rounded-lg border border-slate-700 bg-[#141923] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {testLabResult && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#141923] px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                          testLabResult.violation
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {testLabResult.violation
                          ? `AI DETECTED: ${testLabResult.detectedTool}`
                          : 'CLEAN (SAFE)'}
                      </span>
                      <span className="font-mono text-slate-200">
                        Ensemble: <strong>{Math.round(testLabResult.probability * 100)}%</strong>{' '}
                        <span className="text-slate-400">
                          (Lin {Math.round(testLabResult.linearProbability * 100)}% / MLP{' '}
                          {Math.round(testLabResult.mlpProbability * 100)}% ·{' '}
                          {testLabResult.ensembleAgreement})
                        </span>
                      </span>
                      {testLabResult.matchedSignals.length > 0 && (
                        <span className="font-mono text-[11px] text-amber-300">
                          Signals: {testLabResult.matchedSignals.slice(0, 4).join(', ')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const res = trainOnlineFeedback(
                            { urlBarText: testLabUrl, bodyText: testLabText },
                            undefined,
                            true
                          );
                          setOnlineUpdates(res.feedbackCount);
                        }}
                        className="btn-press rounded border border-red-500/40 bg-red-500/15 px-2 py-1 font-mono text-[10px] font-bold text-red-200 hover:bg-red-500/25"
                      >
                        Train as AI
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = trainOnlineFeedback(
                            { urlBarText: testLabUrl, bodyText: testLabText },
                            undefined,
                            false
                          );
                          setOnlineUpdates(res.feedbackCount);
                        }}
                        className="btn-press rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        Train as Safe
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleLabImageUpload(e.dataTransfer.files?.[0]);
                  }}
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-700 bg-[#141923]/60 px-4 py-5 text-center hover:border-amber-400"
                >
                  <ImagePlus className="h-6 w-6 text-amber-400" />
                  <span className="font-mono text-xs text-slate-200">
                    {imageScanBusy
                      ? 'Running 3-Zone ROI OCR + 16-Feature Vision + Neural Ensemble...'
                      : 'Click or Drag & Drop a real laptop screenshot (PNG/JPG/WebP) to inspect with V2 ML'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleLabImageUpload(e.target.files?.[0])}
                  />
                </label>

                {imageScanResult && (
                  <div className="grid gap-3 rounded-xl border border-slate-800 bg-[#141923] p-3.5 md:grid-cols-12">
                    {imageScanPreview && (
                      <img
                        src={imageScanPreview}
                        alt="Uploaded screenshot preview"
                        className="md:col-span-4 rounded-lg border border-slate-700 object-contain max-h-48 w-full bg-black"
                      />
                    )}
                    <div className="md:col-span-8 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                            imageScanResult.violation
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {imageScanResult.violation
                            ? `AI DETECTED: ${imageScanResult.detectedTool}`
                            : 'CLEAN (SAFE)'}
                        </span>
                        <span className="font-mono text-slate-200">
                          {Math.round(imageScanResult.probability * 100)}% Ensemble (Lin{' '}
                          {Math.round(imageScanResult.linearProbability * 100)}% / MLP{' '}
                          {Math.round(imageScanResult.mlpProbability * 100)}%) ·{' '}
                          {imageScanResult.inferenceMs}ms
                          {imageScanResult.fastPathUsed ? ' · URL FAST-PATH' : ''}
                        </span>
                      </div>

                      <div className="grid gap-1 font-mono text-[10px] text-slate-300">
                        <div>
                          <strong className="text-sky-300">Zone 1 (URL/Tabs):</strong>{' '}
                          {imageScanResult.regions.urlBarText || '(none)'}
                        </div>
                        {!imageScanResult.fastPathUsed && (
                          <>
                            <div>
                              <strong className="text-amber-300">Zone 2 (Composer):</strong>{' '}
                              {imageScanResult.regions.composerText || '(none)'}
                            </div>
                            <div className="line-clamp-2">
                              <strong className="text-slate-400">Zone 3 (Body):</strong>{' '}
                              {imageScanResult.regions.bodyText || '(none)'}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {imageScanResult.topClasses.map((tc) => (
                          <span
                            key={tc.tool}
                            className="rounded border border-slate-700 bg-[#0B0E14] px-2 py-0.5 font-mono text-[10px] text-slate-300"
                          >
                            {tc.tool}: <strong>{Math.round(tc.probability * 100)}%</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {scanResultNote && (
          <div className="rounded-lg border border-sky-500/40 bg-sky-950/30 px-3 py-2 font-mono text-xs text-sky-200">
            {scanResultNote}
          </div>
        )}
      </div>

      {/* Red AI Evidence Alerts Strip */}
      {aiAlerts.length > 0 && (
        <div className="rounded-2xl border-2 border-red-500/70 bg-red-950/35 p-5 space-y-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-red-300">
            <ShieldAlert className="h-4 w-4 text-red-400 animate-pulse" />
            <span>CUSTOM ML V2 AI-USAGE ALERTS ({aiAlerts.length})</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {aiAlerts.map((alert) => {
              const meta = alertMetaMap[alert.id];
              return (
                <div
                  key={alert.id}
                  className="overflow-hidden rounded-xl border border-red-500/50 bg-[#0B0E14] flex flex-col"
                >
                  {alert.screenshotDataUrl && (
                    <img
                      src={alert.screenshotDataUrl}
                      alt={`Evidence from ${alert.teamName}`}
                      className="h-36 w-full object-cover border-b border-red-500/30"
                    />
                  )}
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-white">
                          {alert.teamName}
                        </span>
                        <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-300">
                          {alert.detectedTool || 'AI DETECTED'}
                        </span>
                      </div>

                      {meta && (
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-300">
                          <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-red-200">
                            Ensemble {Math.round(meta.probability * 100)}%
                          </span>
                          <span>
                            Lin {Math.round(meta.linearProbability * 100)}% · MLP{' '}
                            {Math.round(meta.mlpProbability * 100)}%
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              meta.ensembleAgreement === 'unanimous'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {meta.ensembleAgreement.toUpperCase()}
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-red-200/90">{alert.detail}</p>

                      {meta?.topClasses?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {meta.topClasses.slice(0, 3).map((tc) => (
                            <span
                              key={tc.tool}
                              className="rounded border border-slate-700 bg-[#141923] px-1.5 py-0.5 font-mono text-[9px] text-slate-300"
                            >
                              {tc.tool} {Math.round(tc.probability * 100)}%
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {meta?.matchedSignals?.length ? (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {meta.matchedSignals.slice(0, 4).map((sig) => (
                            <span
                              key={sig}
                              className="rounded border border-red-500/30 bg-red-950/40 px-1.5 py-0.5 font-mono text-[9px] text-red-200"
                            >
                              {sig}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {meta?.ocrSnippet && (
                        <p className="rounded border border-slate-800 bg-[#141923] p-1.5 font-mono text-[10px] text-slate-400 line-clamp-2">
                          {meta.ocrSnippet}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            issuePenalty(alert.teamId, alert.teamName, alert.id)
                          }
                          className="btn-press flex-1 rounded-lg bg-red-500 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-red-400"
                        >
                          Issue AI Penalty
                        </button>
                        <button
                          type="button"
                          onClick={() => dismissAiAlert(alert.id)}
                          className="btn-press rounded-lg border border-slate-700 px-3 py-1.5 font-mono text-[11px] text-slate-300 hover:text-white"
                        >
                          Dismiss
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleTrainFeedback(alert, true)}
                          className="btn-press flex-1 inline-flex items-center justify-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 py-1 font-mono text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20"
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span>Confirm AI (+Train)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTrainFeedback(alert, false)}
                          className="btn-press flex-1 inline-flex items-center justify-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 py-1 font-mono text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                        >
                          <ThumbsDown className="h-3 w-3" />
                          <span>Mark Safe (+Train)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Forensic CCTV Wall */}
      <div className="rounded-2xl border border-slate-800 bg-[#141923] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#1A2232] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-amber-400" />
            <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-slate-100">
              Live Forensic CCTV Wall ({snapshot.rankedTeams.length} Squads)
            </h2>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            720p crisp grid · Unified Threat Score · Click any squad for 1080p zero-lag live video
          </span>
        </div>

        {snapshot.rankedTeams.length === 0 ? (
          <div className="p-10 text-center font-mono text-xs text-slate-500">
            No active squads yet. Screen feeds appear live as teams enter the Workbench.
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {snapshot.rankedTeams.map((team) => (
              <CctvTileCard
                key={team.id}
                team={team}
                frame={latestFrames[team.id]}
                integrity={teamIntegrityMap.get(team.id) ?? 'CLEAN'}
                threat={
                  teamThreatMap.get(team.id) ?? { score: 0, level: 'SAFE' }
                }
                violationCount={teamViolationCounts.get(team.id) ?? 0}
                switchCount={teamSwitchCounts.get(team.id) ?? 0}
                scanning={scanningTeamId === team.id}
                onZoom={setZoomTeamId}
                onScan={handleTileScan}
                onUnlock={handleRemoteUnlock}
              />
            ))}
          </div>
        )}
      </div>

      {/* Real-Time Integrity Telemetry Log */}
      <div className="rounded-2xl border border-slate-800 bg-[#141923] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#1A2232] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-slate-100">
              Integrity Telemetry Feed ({filteredEvents.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All Alerts'],
                ['tab', 'Tab / Fullscreen / Blur'],
                ['high', 'High Severity'],
              ] as const
            ).map(([f, label]) => (
              <button
                key={f}
                type="button"
                onClick={() => setEventFilter(f)}
                className={`btn-press rounded-lg px-2.5 py-1 font-mono text-[11px] uppercase ${
                  eventFilter === f
                    ? 'bg-amber-400 font-bold text-slate-950'
                    : 'border border-slate-700 bg-[#0B0E14] text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/70">
          {filteredEvents.length === 0 ? (
            <div className="p-8 text-center font-mono text-xs text-slate-500">
              <CheckCircle2 className="mx-auto mb-2 h-5 w-5 text-emerald-500/70" />
              All clear — no integrity violations recorded yet.
            </div>
          ) : (
            filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      ev.severity === 'high'
                        ? 'bg-red-500/20 text-red-300'
                        : ev.severity === 'medium'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {ev.type.replace(/_/g, ' ')}
                  </span>
                  <span className="font-bold text-slate-100">{ev.teamName}</span>
                  <span className="truncate text-slate-400">{ev.detail}</span>
                </div>
                <span className="font-mono text-[10px] text-slate-500">
                  {new Date(ev.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Zoom Modal for Individual 1080p Live Inspection */}
      {zoomedTeam && (
        <div
          className="drawer-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomTeamId(null);
          }}
        >
          <div className="stamp-enter w-full max-w-6xl overflow-hidden rounded-2xl border border-amber-500/40 bg-[#141923] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#1A2232] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Eye className="h-4 w-4 text-amber-400" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-100">
                      {zoomedTeam.name} ({zoomedTeam.code})
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        rtcStreamMode === 'webrtc'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      <Radio className="h-3 w-3 animate-pulse" />
                      {rtcStreamMode === 'webrtc'
                        ? 'LIVE 1080p VIDEO (ZERO-LAG)'
                        : rtcStreamMode === 'connecting'
                        ? 'CONNECTING LIVE STREAM...'
                        : 'HD LIVE STREAM (700ms)'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {zoomedTeam.members.join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setZoomTeamId(null)}
                className="btn-press rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-[#080B10] p-4 flex items-center justify-center">
              <video
                ref={zoomVideoRef}
                autoPlay
                playsInline
                muted
                className={
                  rtcStreamMode === 'webrtc'
                    ? 'mx-auto max-h-[74vh] w-full rounded-lg border border-emerald-500/30 object-contain bg-black'
                    : 'hidden'
                }
              />

              {rtcStreamMode !== 'webrtc' && (
                zoomedFrame?.sharingActive && zoomedFrame.dataUrl ? (
                  <img
                    src={zoomedFrame.dataUrl}
                    alt={`${zoomedTeam.name} zoomed screen`}
                    decoding="async"
                    className="mx-auto max-h-[74vh] rounded-lg border border-slate-800 object-contain"
                  />
                ) : (
                  <div className="flex h-72 flex-col items-center justify-center gap-2 text-slate-500">
                    <MonitorOff className="h-8 w-8" />
                    <span className="font-mono text-xs">
                      No live screen frame available
                    </span>
                  </div>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#141923] px-5 py-3">
              <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  Tokens: <strong className="text-amber-300">{zoomedTeam.hintTokens}</strong> · AI Offences:{' '}
                  <strong className="text-red-300">{zoomedTeam.aiOffences ?? 0}/3</strong> · Tab Switches:{' '}
                  <strong className="text-red-300">{teamSwitchCounts.get(zoomedTeam.id) ?? 0}</strong> · Alerts:{' '}
                  <strong className="text-slate-200">{teamViolationCounts.get(zoomedTeam.id) ?? 0}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {(rtcStreamMode === 'webrtc' ||
                  (zoomedFrame?.sharingActive && zoomedFrame.dataUrl)) && (
                  <button
                    type="button"
                    disabled={scanningTeamId === zoomedTeam.id}
                    onClick={handleZoomMlScan}
                    className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 font-mono text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    <ScanSearch className="h-3.5 w-3.5" />
                    <span>
                      {scanningTeamId === zoomedTeam.id
                        ? 'Scanning...'
                        : 'Scan with Custom ML v2'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoteUnlock(zoomedTeam)}
                  className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 font-mono text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>Unlock Squad</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(zoomedTeam.disqualified)}
                  onClick={() => issuePenalty(zoomedTeam.id, zoomedTeam.name)}
                  className="btn-press rounded-lg bg-red-600 px-3.5 py-2 font-mono text-xs font-bold text-white hover:bg-red-500 disabled:opacity-40"
                >
                  Issue AI Penalty
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
