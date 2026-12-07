import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import type {
  BroadcastAlert,
  EventPhase,
  HintTier,
  ProctorEventType,
  ProctorSeverity,
  RoomId,
} from '../shared/types.js';
import { ADMIN_PIN, EventStore } from './store.js';
import {
  analyzeWithCustomProctorModel,
  getProctorModelMetadata,
} from './proctorAi.js';

const PORT = Number(process.env.PORT || 4000);

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const store = new EventStore();

function emitSnapshot() {
  io.emit('state:update', store.getSnapshot());
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const pin = String(req.header('x-admin-pin') || '').trim();
  if (pin !== ADMIN_PIN) {
    res.status(401).json({ error: 'Invalid Chief Inspector Passcode.' });
    return;
  }
  next();
}

// Health & Full State
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    serverTime: Date.now(),
    ...getProctorModelMetadata(),
  });
});

app.get('/api/proctor-analyze', (_req, res) => {
  res.json(getProctorModelMetadata());
});

app.post('/api/proctor-analyze', async (req, res) => {
  const result = await analyzeWithCustomProctorModel({
    text: req.body?.text,
    ocrText: req.body?.ocrText,
    urlBarText: req.body?.urlBarText,
    composerText: req.body?.composerText,
    bodyText: req.body?.bodyText,
    visualFeatures: req.body?.visualFeatures,
  });
  res.json(result);
});

app.post('/api/teams/:id/proctor', (req, res) => {
  try {
    const { type, severity, detail, roomId, detectedTool } = req.body as {
      type: ProctorEventType;
      severity: ProctorSeverity;
      detail: string;
      roomId?: number;
      detectedTool?: string;
    };
    const event = store.logProctorEvent(String(req.params.id), {
      type,
      severity,
      detail,
      roomId,
      detectedTool,
    });
    const snapshot = store.getSnapshot();
    io.emit('state:update', snapshot);
    res.json({ event, snapshot });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to log proctor event.' });
  }
});

app.post('/api/proctor/verify-unlock', (req, res) => {
  const pin = String(req.body?.pin || '').trim().toUpperCase();
  const snap = store.getSnapshot();
  const mentorPin = String(snap.settings.mentorPin || 'HINT404').trim().toUpperCase();
  const adminPin = String(ADMIN_PIN || 'IEEE2026').trim().toUpperCase();
  if (!pin || (pin !== mentorPin && pin !== adminPin)) {
    res.status(401).json({ ok: false, error: 'Invalid Mentor PIN or Chief Inspector Passcode.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/state', (_req, res) => {
  res.json(store.getSnapshot());
});

// Squad Registration / Resume
app.post('/api/teams/register', (req, res) => {
  try {
    const { name, secretCode, members, code } = req.body as {
      name?: string;
      secretCode?: string;
      members?: string[];
      code?: string;
    };
    const result = store.registerTeam({ name, secretCode, members, code });
    emitSnapshot();
    res.json({ team: result.team, created: result.created, snapshot: store.getSnapshot() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
  }
});

// Room Clear
app.post('/api/teams/:id/clear', (req, res) => {
  try {
    const roomId = Number(req.body?.roomId) as RoomId;
    if (![1, 2, 3, 4, 5].includes(roomId)) {
      res.status(400).json({ error: 'Invalid roomId.' });
      return;
    }
    const victoryFlag = typeof req.body?.victoryFlag === 'string' ? req.body.victoryFlag : undefined;
    const { team, activity } = store.clearRoom(String(req.params.id), roomId, victoryFlag);
    const snapshot = store.getSnapshot();
    io.emit('state:update', snapshot);
    if (activity) {
      io.emit('activity:new', activity);
    }
    res.json({ team, activity, snapshot });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to clear room.' });
  }
});

// Hint Unlock
app.post('/api/teams/:id/hint', (req, res) => {
  try {
    const roomId = Number(req.body?.roomId) as RoomId;
    const tier = Number(req.body?.tier) as HintTier;
    const mentorPin = typeof req.body?.mentorPin === 'string' ? req.body.mentorPin : undefined;

    if (![1, 2, 3, 4, 5].includes(roomId) || ![0, 1, 2].includes(tier)) {
      res.status(400).json({ error: 'Invalid roomId or hint tier.' });
      return;
    }

    const { team } = store.unlockHint(String(req.params.id), roomId, tier, mentorPin);
    const snapshot = store.getSnapshot();
    io.emit('state:update', snapshot);
    res.json({ team, snapshot });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to unlock hint.' });
  }
});

// Admin Auth
app.post('/api/admin/auth', (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (pin !== ADMIN_PIN) {
    res.status(401).json({ ok: false, error: 'Incorrect Chief Inspector Passcode.' });
    return;
  }
  res.json({ ok: true, snapshot: store.getSnapshot() });
});

// Admin Timer Control
app.post('/api/admin/timer', requireAdmin, (req, res) => {
  const { action, durationSeconds } = req.body as {
    action: 'start' | 'pause' | 'reset' | 'set';
    durationSeconds?: number;
  };
  if (!['start', 'pause', 'reset', 'set'].includes(action)) {
    res.status(400).json({ error: 'Invalid timer action.' });
    return;
  }
  store.controlTimer(action, durationSeconds);
  const snapshot = store.getSnapshot();
  io.emit('state:update', snapshot);
  res.json({ snapshot });
});

// Admin Phase Control
app.post('/api/admin/phase', requireAdmin, (req, res) => {
  const phase = req.body?.phase as EventPhase;
  if (!['briefing', 'active', 'paused', 'debrief'].includes(phase)) {
    res.status(400).json({ error: 'Invalid phase.' });
    return;
  }
  store.setPhase(phase);
  const snapshot = store.getSnapshot();
  io.emit('state:update', snapshot);
  res.json({ snapshot });
});

// Admin Settings
app.post('/api/admin/settings', requireAdmin, (req, res) => {
  const { requireMentorPin, mentorPin, aiProctorMode, strictLockdown } = req.body as {
    requireMentorPin?: boolean;
    mentorPin?: string;
    aiProctorMode?: 'off' | 'smart' | 'continuous';
    strictLockdown?: boolean;
  };
  store.updateSettings({ requireMentorPin, mentorPin, aiProctorMode, strictLockdown });
  const snapshot = store.getSnapshot();
  io.emit('state:update', snapshot);
  res.json({ snapshot });
});

// Admin HQ Broadcast
app.post('/api/admin/broadcast', requireAdmin, (req, res) => {
  const message = String(req.body?.message || '').trim();
  const severity = (req.body?.severity || 'info') as BroadcastAlert['severity'];
  if (!message) {
    res.status(400).json({ error: 'Broadcast message cannot be empty.' });
    return;
  }
  const alert = store.broadcast(message, severity);
  const snapshot = store.getSnapshot();
  io.emit('broadcast:alert', alert);
  io.emit('state:update', snapshot);
  res.json({ alert, snapshot });
});

// Admin Team Override
app.post('/api/admin/team/:id/override', requireAdmin, (req, res) => {
  try {
    const { adjustTokens, forceClearRoom, recordAiOffence, remove } = req.body as {
      adjustTokens?: number;
      forceClearRoom?: RoomId;
      recordAiOffence?: boolean;
      remove?: boolean;
    };
    store.overrideTeam(String(req.params.id), {
      adjustTokens,
      forceClearRoom,
      recordAiOffence,
      remove,
    });
    const snapshot = store.getSnapshot();
    io.emit('state:update', snapshot);
    res.json({ snapshot });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Override failed.' });
  }
});

// Admin Seed Demo Teams
app.post('/api/admin/seed', requireAdmin, (_req, res) => {
  store.seedDemoTeams();
  const snapshot = store.getSnapshot();
  io.emit('state:update', snapshot);
  res.json({ snapshot });
});

// Admin Reset Event
app.post('/api/admin/reset', requireAdmin, (_req, res) => {
  store.resetAll();
  const snapshot = store.getSnapshot();
  io.emit('state:update', snapshot);
  res.json({ snapshot });
});

// Socket.IO connection
io.on('connection', (socket) => {
  socket.emit('state:update', store.getSnapshot());
  socket.on('proctor:frame', (frame) => {
    socket.broadcast.emit('proctor:frame', frame);
  });
  socket.on('proctor:event', (ev) => {
    socket.broadcast.emit('proctor:event', ev);
  });
  socket.on('proctor:focus', (payload) => {
    socket.broadcast.emit('proctor:focus', payload);
  });
  socket.on('proctor:rtc', (signal) => {
    socket.broadcast.emit('proctor:rtc', signal);
  });
  socket.on('proctor:unlock', (payload) => {
    socket.broadcast.emit('proctor:unlock', payload);
  });
  socket.on('proctor:ai-alert', (alert) => {
    socket.broadcast.emit('proctor:ai-alert', alert);
  });
});

// Serve static Vite build in production or if dist exists
const distDir = path.resolve(process.cwd(), 'dist');
if (process.env.NODE_ENV === 'production' || fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

function getLocalLanIp(): string | null {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

httpServer.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLocalLanIp();
  console.log(`\n🕵️  IEEE CASE #404 Crime Lab Server listening on http://localhost:${PORT}`);
  if (lanIp) {
    console.log(`📡 Campus Wi-Fi LAN URL: http://${lanIp}:${PORT}`);
  }
  console.log(`🔐 Admin Passcode: ${ADMIN_PIN}\n`);
});
