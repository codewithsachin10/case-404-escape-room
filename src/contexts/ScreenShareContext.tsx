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
import type { RtcSignalPayload } from '../../shared/types.js';
import { useEvent } from '../services/syncClient.js';

export type ScreenShareStatus =
  | 'idle'
  | 'monitor'
  | 'partial'
  | 'stopped'
  | 'declined'
  | 'unsupported';

interface ScreenShareContextValue {
  status: ScreenShareStatus;
  displaySurface: 'monitor' | 'window' | 'browser' | 'unknown';
  isStreaming: boolean;
  isPromptingShare: boolean;
  startScreenShare: () => Promise<boolean>;
  stopScreenShare: () => void;
  captureNow: (trigger?: 'periodic' | 'event' | 'manual', roomId?: number) => void;
  setActiveRoomForCapture: (roomId: number) => void;
}

const ScreenShareContext = createContext<ScreenShareContextValue | null>(null);

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

const SUPPORTS_WEBP = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    return c.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
})();

function encodeCanvasAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(canvas.toDataURL('image/jpeg', quality));
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () =>
            resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve(canvas.toDataURL('image/jpeg', quality));
          reader.readAsDataURL(blob);
        },
        mimeType,
        quality
      );
      return;
    }
    resolve(canvas.toDataURL(mimeType, quality));
  });
}

export function ScreenShareProvider({ children }: { children: ReactNode }) {
  const {
    currentTeam,
    broadcastScreenFrame,
    logProctorEvent,
    onFocusStream,
    onRtcSignal,
    sendRtcSignal,
  } = useEvent();

  const [status, setStatus] = useState<ScreenShareStatus>('idle');
  const [displaySurface, setDisplaySurface] = useState<
    'monitor' | 'window' | 'browser' | 'unknown'
  >('unknown');
  const [focusedByAdmin, setFocusedByAdmin] = useState(false);
  const [isPromptingShare, setIsPromptingShare] = useState(false);
  const promptGraceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRoomRef = useRef<number>(1);
  const lastCaptureAtRef = useRef<number>(0);
  const encodingRef = useRef<boolean>(false);
  const currentTeamRef = useRef(currentTeam);
  const displaySurfaceRef = useRef(displaySurface);
  const focusedByAdminRef = useRef(false);

  const rtcPcRef = useRef<RTCPeerConnection | null>(null);
  const rtcSessionIdRef = useRef<string | null>(null);
  const rtcConnectedRef = useRef<boolean>(false);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  useEffect(() => {
    currentTeamRef.current = currentTeam;
  }, [currentTeam]);

  useEffect(() => {
    displaySurfaceRef.current = displaySurface;
  }, [displaySurface]);

  const closeRtcPeer = useCallback(() => {
    if (rtcPcRef.current) {
      try {
        rtcPcRef.current.onicecandidate = null;
        rtcPcRef.current.onconnectionstatechange = null;
        rtcPcRef.current.close();
      } catch {
        // ignore
      }
      rtcPcRef.current = null;
    }
    rtcSessionIdRef.current = null;
    rtcConnectedRef.current = false;
    pendingIceRef.current = [];
  }, []);

  const setActiveRoomForCapture = useCallback((roomId: number) => {
    activeRoomRef.current = roomId;
  }, []);

  const stopScreenShare = useCallback(() => {
    closeRtcPeer();
    setFocusedByAdmin(false);
    focusedByAdminRef.current = false;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [closeRtcPeer]);

  const captureNow = useCallback(
    (trigger: 'periodic' | 'event' | 'manual' = 'manual', roomOverride?: number) => {
      const team = currentTeamRef.current;
      const video = videoRef.current;
      if (!team || !streamRef.current || !video) return;
      if (video.readyState < 2 || video.videoWidth === 0) return;

      const now = Date.now();
      if (trigger === 'event' && now - lastCaptureAtRef.current < 550) {
        return;
      }
      if (encodingRef.current) return;
      lastCaptureAtRef.current = now;
      encodingRef.current = true;

      if (!canvasRef.current) {
        canvasRef.current = document.createElement('canvas');
      }
      const canvas = canvasRef.current;
      const isFocusedHd = focusedByAdminRef.current && !rtcConnectedRef.current;
      const targetWidth = isFocusedHd
        ? Math.min(1440, video.videoWidth)
        : Math.min(1280, video.videoWidth);
      const aspect = video.videoHeight / Math.max(1, video.videoWidth);
      const targetHeight = Math.max(360, Math.round(targetWidth * aspect));

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        encodingRef.current = false;
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

      const mime = SUPPORTS_WEBP ? 'image/webp' : 'image/jpeg';
      const quality = isFocusedHd ? 0.84 : 0.80;

      void (async () => {
        try {
          let dataUrl = await encodeCanvasAsync(canvas, mime, quality);
          // Stay safely under Supabase Realtime Broadcast payload cap (~250 KB)
          if (dataUrl.length > 220_000) {
            dataUrl = await encodeCanvasAsync(canvas, mime, 0.66);
          }
          if (!dataUrl || !currentTeamRef.current) return;
          broadcastScreenFrame({
            teamId: team.id,
            teamName: team.name,
            roomId: roomOverride ?? activeRoomRef.current,
            timestamp: Date.now(),
            dataUrl,
            displaySurface: displaySurfaceRef.current,
            sharingActive: Boolean(streamRef.current),
            trigger,
          });
        } finally {
          encodingRef.current = false;
        }
      })();
    },
    [broadcastScreenFrame]
  );

  // Subscribe to Admin Zoom Focus & Live WebRTC Signaling
  useEffect(() => {
    const unsubFocus = onFocusStream((payload) => {
      const team = currentTeamRef.current;
      if (!team || payload.teamId !== team.id) return;
      focusedByAdminRef.current = payload.active;
      setFocusedByAdmin(payload.active);
      if (payload.active) {
        captureNow('manual');
      }
    });

    const unsubRtc = onRtcSignal(async (signal: RtcSignalPayload) => {
      const team = currentTeamRef.current;
      if (!team || signal.teamId !== team.id || signal.sender !== 'admin') return;

      if (signal.kind === 'stop') {
        if (!rtcSessionIdRef.current || rtcSessionIdRef.current === signal.sessionId) {
          closeRtcPeer();
          focusedByAdminRef.current = false;
          setFocusedByAdmin(false);
        }
        return;
      }

      if (signal.kind === 'request') {
        const stream = streamRef.current;
        const videoTrack = stream?.getVideoTracks()[0];
        if (!stream || !videoTrack || videoTrack.readyState !== 'live') {
          return;
        }

        closeRtcPeer();
        rtcSessionIdRef.current = signal.sessionId;

        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        rtcPcRef.current = pc;

        const sender = pc.addTrack(videoTrack, stream);
        try {
          const params = sender.getParameters();
          params.encodings = params.encodings?.length
            ? params.encodings.map((enc) => ({ ...enc, maxBitrate: 2_500_000 }))
            : [{ maxBitrate: 2_500_000 }];
          params.degradationPreference = 'maintain-resolution';
          await sender.setParameters(params).catch(() => {});
        } catch {
          // ignore if browser restricts setParameters on screen track
        }

        pc.onicecandidate = (ev) => {
          if (ev.candidate && rtcSessionIdRef.current === signal.sessionId) {
            sendRtcSignal({
              teamId: team.id,
              sessionId: signal.sessionId,
              sender: 'student',
              kind: 'ice',
              candidate: ev.candidate.toJSON(),
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (rtcSessionIdRef.current !== signal.sessionId) return;
          rtcConnectedRef.current = pc.connectionState === 'connected';
          if (
            pc.connectionState === 'failed' ||
            pc.connectionState === 'closed' ||
            pc.connectionState === 'disconnected'
          ) {
            rtcConnectedRef.current = false;
          }
        };

        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendRtcSignal({
            teamId: team.id,
            sessionId: signal.sessionId,
            sender: 'student',
            kind: 'offer',
            sdp: { type: offer.type, sdp: offer.sdp },
          });
        } catch {
          closeRtcPeer();
        }
        return;
      }

      const pc = rtcPcRef.current;
      if (!pc || rtcSessionIdRef.current !== signal.sessionId) return;

      if (signal.kind === 'answer' && signal.sdp) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const queued = pendingIceRef.current.splice(0);
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
        } catch {
          // ignore stale answer
        }
      } else if (signal.kind === 'ice' && signal.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
        } else {
          pendingIceRef.current.push(signal.candidate);
        }
      }
    });

    return () => {
      unsubFocus();
      unsubRtc();
    };
  }, [captureNow, closeRtcPeer, onFocusStream, onRtcSignal, sendRtcSignal]);

  const startScreenShare = useCallback(async (): Promise<boolean> => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getDisplayMedia
    ) {
      setStatus('unsupported');
      return false;
    }

    if (promptGraceTimerRef.current) {
      clearTimeout(promptGraceTimerRef.current);
      promptGraceTimerRef.current = null;
    }
    setIsPromptingShare(true);

    try {
      stopScreenShare();

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 15, max: 30 },
        } as MediaTrackConstraints,
        audio: false,
      });

      const [videoTrack] = stream.getVideoTracks();
      if (!videoTrack) {
        setStatus('declined');
        return false;
      }

      try {
        if ('contentHint' in videoTrack) {
          videoTrack.contentHint = 'detail';
        }
      } catch {
        // ignore
      }

      const settings = videoTrack.getSettings() as MediaTrackSettings & {
        displaySurface?: string;
      };
      const surfaceRaw = settings.displaySurface || 'unknown';
      const surface: 'monitor' | 'window' | 'browser' | 'unknown' =
        surfaceRaw === 'monitor' ||
        surfaceRaw === 'window' ||
        surfaceRaw === 'browser'
          ? surfaceRaw
          : 'unknown';

      // Strictly reject non-monitor shares immediately so students cannot bypass with a single tab/window
      if (surface !== 'monitor') {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
        setDisplaySurface(surface);
        displaySurfaceRef.current = surface;
        setStatus('partial');
        logProctorEvent({
          type: 'TAB_ONLY_SHARE',
          severity: 'high',
          detail: `Rejected non-monitor share ("${surface}") — Entire Screen required.`,
          roomId: activeRoomRef.current,
        }).catch(() => {});
        return false;
      }

      setDisplaySurface(surface);
      displaySurfaceRef.current = surface;
      streamRef.current = stream;

      if (!videoRef.current) {
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        videoRef.current = v;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => {});
      setStatus('monitor');

      let endedReported = false;
      const handleStreamTerminated = (reason: string) => {
        if (endedReported) return;
        endedReported = true;
        closeRtcPeer();
        if (streamRef.current === stream) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // ignore
            }
          });
          streamRef.current = null;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
        setStatus('stopped');
        setFocusedByAdmin(false);
        focusedByAdminRef.current = false;
        const activeTeam = currentTeamRef.current;
        if (activeTeam) {
          broadcastScreenFrame({
            teamId: activeTeam.id,
            teamName: activeTeam.name,
            roomId: activeRoomRef.current,
            timestamp: Date.now(),
            dataUrl: '',
            displaySurface: surface,
            sharingActive: false,
            trigger: 'event',
          });
          logProctorEvent({
            type: 'SCREEN_SHARE_STOPPED',
            severity: 'high',
            detail: reason,
            roomId: activeRoomRef.current,
          }).catch(() => {});
        }
      };

      videoTrack.onended = () => {
        handleStreamTerminated('Squad stopped Entire Screen sharing mid-investigation.');
      };

      let mutedSince: number | null = null;
      videoTrack.onmute = () => {
        mutedSince = Date.now();
      };
      videoTrack.onunmute = () => {
        mutedSince = null;
      };

      // Capture an initial crisp HD frame right after stream warms up
      setTimeout(() => captureNow('manual'), 450);

      // Attach watchdog checker callback onto track metadata via closure interval when status is 'monitor'
      const trackMonitor = setInterval(() => {
        if (streamRef.current !== stream) {
          clearInterval(trackMonitor);
          return;
        }
        const dead =
          videoTrack.readyState !== 'live' ||
          !videoTrack.enabled ||
          (mutedSince !== null && Date.now() - mutedSince > 3500);
        if (dead) {
          clearInterval(trackMonitor);
          handleStreamTerminated(
            'Entire Screen share track ended or was revoked by browser/OS.'
          );
        }
      }, 1000);

      return true;
    } catch {
      setStatus('declined');
      if (currentTeamRef.current) {
        logProctorEvent({
          type: 'SCREEN_SHARE_DECLINED',
          severity: 'high',
          detail: 'Squad declined or canceled screen share prompt.',
          roomId: activeRoomRef.current,
        }).catch(() => {});
      }
      return false;
    } finally {
      promptGraceTimerRef.current = setTimeout(() => {
        setIsPromptingShare(false);
        promptGraceTimerRef.current = null;
      }, 500);
    }
  }, [broadcastScreenFrame, captureNow, closeRtcPeer, logProctorEvent, stopScreenShare]);

  // Adaptive capture loop: 2.5s crisp 720p grid OR 700ms 1440p HD while Admin zooms
  useEffect(() => {
    if (!currentTeam || (status !== 'monitor' && status !== 'partial')) return;
    const intervalMs = focusedByAdmin ? 700 : 2500;
    const interval = setInterval(() => {
      if (focusedByAdmin && rtcConnectedRef.current) {
        // Keep a light 5s thumbnail pulse synced even when WebRTC 1080p stream is connected
        if (Date.now() - lastCaptureAtRef.current < 5000) return;
      }
      captureNow('periodic');
    }, intervalMs);
    return () => clearInterval(interval);
  }, [captureNow, currentTeam, focusedByAdmin, status]);

  useEffect(() => {
    return () => {
      if (promptGraceTimerRef.current) {
        clearTimeout(promptGraceTimerRef.current);
      }
      stopScreenShare();
    };
  }, [stopScreenShare]);

  const isStreaming = status === 'monitor';

  const value = useMemo<ScreenShareContextValue>(
    () => ({
      status,
      displaySurface,
      isStreaming,
      isPromptingShare,
      startScreenShare,
      stopScreenShare,
      captureNow,
      setActiveRoomForCapture,
    }),
    [
      captureNow,
      displaySurface,
      isPromptingShare,
      isStreaming,
      setActiveRoomForCapture,
      startScreenShare,
      status,
      stopScreenShare,
    ]
  );

  return (
    <ScreenShareContext.Provider value={value}>
      {children}
    </ScreenShareContext.Provider>
  );
}

export function useScreenShare() {
  const ctx = useContext(ScreenShareContext);
  if (!ctx) throw new Error('useScreenShare must be used within ScreenShareProvider');
  return ctx;
}
