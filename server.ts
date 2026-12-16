import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface PassageSummary {
  id: string;
  title: string;
  text: string;
}

interface RoomPlayer {
  playerId: string;
  displayName: string;
  vehicleId: string;
  paintColor: string;
  ready: boolean;
  progress: number;
  correctChars: number;
  netWpm: number;
  accuracy: number;
  finished: boolean;
  finishTimeMs: number | null;
  placement: number | null;
  connected: boolean;
}

interface MultiplayerRoom {
  code: string;
  hostId: string;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  raceFormat: 'timed' | 'finish-line';
  maxPlayers: number;
  textCategory: string;
  durationSeconds: number;
  passageId: string;
  passageText: string;
  passageTitle: string;
  passageSequence: PassageSummary[];
  countdownValue: number;
  startedAt: number | null;
  createdAt: number;
  players: Map<string, RoomPlayer>;
  countdownTimer?: ReturnType<typeof setInterval>;
  raceTimeout?: ReturnType<typeof setTimeout>;
}

const rooms = new Map<string, MultiplayerRoom>();
const socketMeta = new WeakMap<WebSocket, { roomCode: string; playerId: string }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room: MultiplayerRoom) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    raceFormat: room.raceFormat,
    maxPlayers: room.maxPlayers,
    textCategory: room.textCategory,
    durationSeconds: room.durationSeconds,
    passageId: room.passageId,
    passageText: room.passageText,
    passageTitle: room.passageTitle,
    passageSequence: room.passageSequence,
    countdownValue: room.countdownValue,
    startedAt: room.startedAt,
    players: Array.from(room.players.values()),
  };
}

function broadcastRoom(wss: WebSocketServer, room: MultiplayerRoom) {
  const payload = JSON.stringify({ type: 'room:state', room: serializeRoom(room) });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      const meta = socketMeta.get(client);
      if (meta?.roomCode === room.code) {
        client.send(payload);
      }
    }
  });
}

function startCountdown(wss: WebSocketServer, room: MultiplayerRoom) {
  if (room.status !== 'waiting') return;
  if (room.players.size < 2) return;

  room.status = 'countdown';
  room.countdownValue = 3;
  broadcastRoom(wss, room);

  room.countdownTimer = setInterval(() => {
    room.countdownValue -= 1;
    if (room.countdownValue <= 0) {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      room.status = 'racing';
      room.countdownValue = 0;
      room.startedAt = Date.now();
      broadcastRoom(wss, room);

      const timeoutSec =
        room.raceFormat === 'finish-line'
          ? Math.max(300, room.durationSeconds * 3)
          : room.durationSeconds + 2;

      room.raceTimeout = setTimeout(() => {
        if (room.status === 'racing') {
          finalizeRoom(wss, room);
        }
      }, timeoutSec * 1000);
    } else {
      broadcastRoom(wss, room);
    }
  }, 1000);
}

function finalizeRoom(wss: WebSocketServer, room: MultiplayerRoom) {
  if (room.status === 'finished') return;
  if (room.countdownTimer) clearInterval(room.countdownTimer);
  if (room.raceTimeout) clearTimeout(room.raceTimeout);
  room.status = 'finished';

  const sorted = Array.from(room.players.values()).sort((a, b) => {
    if (room.raceFormat === 'timed') {
      if (b.correctChars !== a.correctChars) return b.correctChars - a.correctChars;
      if (b.netWpm !== a.netWpm) return b.netWpm - a.netWpm;
      return b.progress - a.progress;
    }

    if (a.finished && b.finished) {
      return (a.finishTimeMs ?? 999999) - (b.finishTimeMs ?? 999999);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (b.progress !== a.progress) return b.progress - a.progress;
    if (b.correctChars !== a.correctChars) return b.correctChars - a.correctChars;
    return b.netWpm - a.netWpm;
  });

  sorted.forEach((player, idx) => {
    player.placement = idx + 1;
  });

  broadcastRoom(wss, room);
}

// Cleanup abandoned rooms older than 60 minutes
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected && now - room.createdAt > 5 * 60 * 1000) {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      if (room.raceTimeout) clearTimeout(room.raceTimeout);
      rooms.delete(code);
    } else if (now - room.createdAt > 60 * 60 * 1000) {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      if (room.raceTimeout) clearTimeout(room.raceTimeout);
      rooms.delete(code);
    }
  }
}, 60 * 1000);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', activeRooms: rooms.size });
  });

  app.get('/api/multiplayer/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found or expired.' });
      return;
    }
    res.json({ room: serializeRoom(room) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'room:create') {
          const code = generateRoomCode();
          const playerId = String(msg.playerId || '').slice(0, 64);
          const displayName = String(msg.displayName || 'Driver').slice(0, 40);
          const vehicleId = String(msg.vehicleId || 'car-apex-gt').slice(0, 64);
          const paintColor = String(msg.paintColor || '#F97316').slice(0, 20);
          const raceFormat = msg.raceFormat === 'finish-line' ? 'finish-line' : 'timed';
          const maxPlayers = Number(msg.maxPlayers) === 2 ? 2 : 4;
          const textCategory = String(msg.textCategory || 'race').slice(0, 32);
          const durationSeconds = Math.min(300, Math.max(15, Number(msg.durationSeconds) || 60));

          const rawSeq = Array.isArray(msg.passageSequence) ? msg.passageSequence : [];
          const passageSequence: PassageSummary[] = rawSeq
            .slice(0, 25)
            .map((p: unknown, idx: number) => {
              const item = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
              return {
                id: String(item.id || `seq-${idx}`).slice(0, 64),
                title: String(item.title || `Passage ${idx + 1}`).slice(0, 80),
                text: String(item.text || '').trim().slice(0, 3000),
              };
            })
            .filter((p: PassageSummary) => p.text.length > 0);

          const fallbackPassage: PassageSummary = {
            id: String(msg.passageId || 'custom').slice(0, 64),
            title: String(msg.passageTitle || 'Circuit Sprint').slice(0, 80),
            text: String(msg.passageText || '').trim().slice(0, 3000),
          };

          if (passageSequence.length === 0 && fallbackPassage.text.length > 0) {
            passageSequence.push(fallbackPassage);
          }

          if (!playerId || passageSequence.length === 0) {
            ws.send(JSON.stringify({ type: 'room:error', message: 'Invalid room creation payload.' }));
            return;
          }

          const first = passageSequence[0];
          const room: MultiplayerRoom = {
            code,
            hostId: playerId,
            status: 'waiting',
            raceFormat,
            maxPlayers,
            textCategory,
            durationSeconds,
            passageId: first.id,
            passageTitle: first.title,
            passageText: first.text,
            passageSequence,
            countdownValue: 3,
            startedAt: null,
            createdAt: Date.now(),
            players: new Map(),
          };

          room.players.set(playerId, {
            playerId,
            displayName,
            vehicleId,
            paintColor,
            ready: false,
            progress: 0,
            correctChars: 0,
            netWpm: 0,
            accuracy: 100,
            finished: false,
            finishTimeMs: null,
            placement: null,
            connected: true,
          });

          rooms.set(code, room);
          socketMeta.set(ws, { roomCode: code, playerId });
          ws.send(JSON.stringify({ type: 'room:joined', room: serializeRoom(room) }));
          return;
        }

        if (msg.type === 'room:join') {
          const code = String(msg.code || '').trim().toUpperCase();
          const playerId = String(msg.playerId || '').slice(0, 64);
          const displayName = String(msg.displayName || 'Driver').slice(0, 40);
          const vehicleId = String(msg.vehicleId || 'car-apex-gt').slice(0, 64);
          const paintColor = String(msg.paintColor || '#38BDF8').slice(0, 20);

          const room = rooms.get(code);
          if (!room) {
            ws.send(JSON.stringify({ type: 'room:error', message: 'Race room not found. Check the room code.' }));
            return;
          }
          if (room.status !== 'waiting' && !room.players.has(playerId)) {
            ws.send(JSON.stringify({ type: 'room:error', message: 'This race has already started.' }));
            return;
          }
          if (room.players.size >= room.maxPlayers && !room.players.has(playerId)) {
            ws.send(
              JSON.stringify({
                type: 'room:error',
                message:
                  room.maxPlayers === 2
                    ? 'This 1v1 private room is already full (2/2 racers).'
                    : `Room is full (max ${room.maxPlayers} racers).`,
              }),
            );
            return;
          }

          const existing = room.players.get(playerId);
          if (existing) {
            existing.connected = true;
            existing.displayName = displayName;
            existing.vehicleId = vehicleId;
            existing.paintColor = paintColor;
          } else {
            room.players.set(playerId, {
              playerId,
              displayName,
              vehicleId,
              paintColor,
              ready: false,
              progress: 0,
              correctChars: 0,
              netWpm: 0,
              accuracy: 100,
              finished: false,
              finishTimeMs: null,
              placement: null,
              connected: true,
            });
          }

          socketMeta.set(ws, { roomCode: code, playerId });
          ws.send(JSON.stringify({ type: 'room:joined', room: serializeRoom(room) }));
          broadcastRoom(wss, room);
          return;
        }

        const meta = socketMeta.get(ws);
        if (!meta) return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const player = room.players.get(meta.playerId);
        if (!player) return;

        if (msg.type === 'room:ready') {
          if (room.status !== 'waiting') return;
          player.ready = Boolean(msg.ready);
          broadcastRoom(wss, room);

          const playersArr = Array.from(room.players.values());
          if (playersArr.length >= 2 && playersArr.every((p) => p.ready)) {
            startCountdown(wss, room);
          }
          return;
        }

        if (msg.type === 'room:start') {
          if (room.hostId !== meta.playerId) return;
          if (room.players.size < 2) {
            ws.send(JSON.stringify({ type: 'room:error', message: 'Wait for at least 1 opponent to join.' }));
            return;
          }
          startCountdown(wss, room);
          return;
        }

        if (msg.type === 'race:progress') {
          if (room.status !== 'racing') return;
          const progress = Math.min(100, Math.max(0, Number(msg.progress) || 0));
          const correctChars = Math.max(0, Math.round(Number(msg.correctChars) || 0));
          const netWpm = Math.min(320, Math.max(0, Number(msg.netWpm) || 0));
          const accuracy = Math.min(100, Math.max(0, Number(msg.accuracy) || 0));
          const finished =
            room.raceFormat === 'finish-line'
              ? Boolean(msg.finished) || progress >= 100
              : Boolean(msg.finished);

          player.progress = progress;
          player.correctChars = correctChars;
          player.netWpm = Math.round(netWpm);
          player.accuracy = Math.round(accuracy * 10) / 10;

          if (finished && !player.finished) {
            player.finished = true;
            if (room.raceFormat === 'finish-line') {
              player.progress = 100;
            }
            player.finishTimeMs = room.startedAt ? Date.now() - room.startedAt : 0;
          }

          broadcastRoom(wss, room);

          if (room.raceFormat === 'finish-line' && player.finished) {
            finalizeRoom(wss, room);
            return;
          }

          const allFinished = Array.from(room.players.values()).every((p) => p.finished || !p.connected);
          if (allFinished) {
            finalizeRoom(wss, room);
          }
          return;
        }

        if (msg.type === 'room:leave') {
          room.players.delete(meta.playerId);
          socketMeta.delete(ws);
          if (room.players.size === 0) {
            if (room.countdownTimer) clearInterval(room.countdownTimer);
            if (room.raceTimeout) clearTimeout(room.raceTimeout);
            rooms.delete(room.code);
          } else {
            if (room.hostId === meta.playerId) {
              const nextHost = room.players.values().next().value;
              if (nextHost) room.hostId = nextHost.playerId;
            }
            broadcastRoom(wss, room);
          }
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.playerId);
      if (player) {
        if (room.status === 'waiting') {
          room.players.delete(meta.playerId);
        } else {
          player.connected = false;
        }
      }
      if (room.players.size === 0) {
        if (room.countdownTimer) clearInterval(room.countdownTimer);
        if (room.raceTimeout) clearTimeout(room.raceTimeout);
        rooms.delete(room.code);
      } else {
        if (room.hostId === meta.playerId) {
          const nextHost = Array.from(room.players.values()).find((p) => p.connected);
          if (nextHost) room.hostId = nextHost.playerId;
        }
        broadcastRoom(wss, room);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TYPE RUSH server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
