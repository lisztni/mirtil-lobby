import http from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

const PORT = Number(process.env.PORT || 3001);
const MAP_MIN = 1.4;
const MAP_MAX = 32.6;

const SKIN_IDS = [
  'knight',
  'wizard',
  'rogue',
  'paladin',
  'alchemist',
  'robot',
  'elf',
  'assassin',
  'vampire',
  'catknight',
  'samurai',
  'engineer',
];

const VALID_EMOTES = new Set(['wave', 'heart', 'star', 'laugh', 'sword']);
const VALID_ANIMS = new Set(['standing', 'walking', 'running', 'sitting', 'dashing']);
const VALID_FACING = new Set(['left', 'right']);
const VALID_TRAILS = new Set(['none', 'stars', 'fire', 'frost', 'sakura', 'rainbow']);
const VALID_MODES = new Set(['starfall', 'dungeon', 'parkour', 'derby', 'brawl', 'fishing']);
const VALID_BADGES = new Set(['', 'Ищу пати', 'Паркур', 'Чилл', 'Дуэль', 'AFK']);
const VALID_ACTIONS = new Set(['highfive', 'wave', 'dance']);
const NICKNAME_RE = /^[a-zA-Z0-9а-яА-ЯёЁ_\- ]+$/;

const COIN_SPOTS = [
  { x: 11.5, y: 15.5 },
  { x: 21.5, y: 15.5 },
  { x: 16.5, y: 11.5 },
  { x: 12.5, y: 20.5 },
  { x: 21.5, y: 20.5 },
  { x: 8.5, y: 12.5 },
  { x: 24.5, y: 12.5 },
  { x: 10.5, y: 22.5 },
  { x: 22.5, y: 22.5 },
  { x: 16.5, y: 29.0 },
  { x: 6.2, y: 17.5 },
  { x: 27.2, y: 17.5 },
  { x: 14.0, y: 8.5 },
  { x: 19.0, y: 8.5 },
];
const COIN_COLORS = ['#22d3ee', '#facc15', '#c084fc', '#4ade80'];

/** @type {Map<string, any>} */
const players = new Map();
/** @type {Map<string, string>} normalizedNickname -> playerId */
const nicknames = new Map();
/** @type {Map<string, WebSocket>} playerId -> ws */
const sockets = new Map();
/** @type {Map<string, { id: string, x: number, y: number, color: string }>} */
const activeCoins = new Map();

function spawnRandomCoin() {
  const occupied = new Set(Array.from(activeCoins.values()).map((c) => `${c.x}:${c.y}`));
  const freeSpots = COIN_SPOTS.filter((s) => !occupied.has(`${s.x}:${s.y}`));
  const pool = freeSpots.length > 0 ? freeSpots : COIN_SPOTS;
  const spot = pool[Math.floor(Math.random() * pool.length)];
  const coin = {
    id: crypto.randomUUID().slice(0, 8),
    x: spot.x,
    y: spot.y,
    color: COIN_COLORS[Math.floor(Math.random() * COIN_COLORS.length)],
  };
  activeCoins.set(coin.id, coin);
  return coin;
}

for (let i = 0; i < 8; i++) {
  spawnRandomCoin();
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sendJson(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(payload, excludeId = null) {
  const raw = JSON.stringify(payload);
  for (const [id, client] of sockets.entries()) {
    if (id !== excludeId && client.readyState === WebSocket.OPEN) {
      client.send(raw);
    }
  }
}

function validateNickname(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, message: 'Никнейм должен быть строкой.' };
  }
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 16) {
    return { ok: false, message: 'Никнейм должен быть от 2 до 16 символов.' };
  }
  if (!NICKNAME_RE.test(trimmed)) {
    return {
      ok: false,
      message: 'Допустимы буквы (EN/RU), цифры, пробел, "_" и "-".',
    };
  }
  return { ok: true, nickname: trimmed, norm: trimmed.toLowerCase() };
}

function randomSkin() {
  return SKIN_IDS[Math.floor(Math.random() * SKIN_IDS.length)];
}

function spawnPosition() {
  const angle = Math.random() * Math.PI * 2;
  const radius = 0.7 + Math.random() * 1.4;
  return {
    x: Number((16.5 + Math.cos(angle) * radius).toFixed(3)),
    y: Number((20.5 + Math.sin(angle) * radius).toFixed(3)),
  };
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === '/health' || req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'mirtil-hub-ws',
        players: players.size,
        coins: activeCoins.size,
        serverTime: Date.now(),
      })
    );
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  let playerId = null;
  let normNick = null;
  ws.isAlive = true;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(String(data));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      sendJson(ws, { type: 'pong', serverTime: Date.now() });
      return;
    }

    if (msg.type === 'check_nickname') {
      const check = validateNickname(msg.nickname);
      if (!check.ok) {
        sendJson(ws, {
          type: 'nickname_status',
          available: false,
          code: 'INVALID_NICKNAME',
          message: check.message,
        });
        return;
      }
      const taken = nicknames.has(check.norm);
      sendJson(ws, {
        type: 'nickname_status',
        available: !taken,
        code: taken ? 'NICKNAME_TAKEN' : 'OK',
        message: taken ? 'Этот никнейм уже занят в лобби!' : 'Никнейм свободен!',
      });
      return;
    }

    if (msg.type === 'join') {
      if (playerId) return;
      const check = validateNickname(msg.nickname);
      if (!check.ok) {
        sendJson(ws, {
          type: 'join_error',
          code: 'INVALID_NICKNAME',
          message: check.message,
        });
        return;
      }
      if (nicknames.has(check.norm)) {
        sendJson(ws, {
          type: 'join_error',
          code: 'NICKNAME_TAKEN',
          message: 'Этот никнейм уже занят в лобби! Выберите другой.',
        });
        return;
      }

      playerId = crypto.randomUUID().slice(0, 8);
      normNick = check.norm;
      const pos = spawnPosition();
      const chosenSkin =
        typeof msg.skinId === 'string' && SKIN_IDS.includes(msg.skinId)
          ? msg.skinId
          : randomSkin();

      const self = {
        id: playerId,
        nickname: check.nickname,
        skinId: chosenSkin,
        trail: 'none',
        statusBadge: '',
        queuedMode: null,
        coins: 0,
        x: pos.x,
        y: pos.y,
        z: 0,
        facing: 'right',
        anim: 'standing',
        emote: null,
        emoteUntil: 0,
      };

      players.set(playerId, self);
      nicknames.set(normNick, playerId);
      sockets.set(playerId, ws);

      sendJson(ws, {
        type: 'welcome',
        id: playerId,
        self,
        players: Array.from(players.values()),
        coins: Array.from(activeCoins.values()),
        serverTime: Date.now(),
      });

      broadcast({ type: 'player_joined', player: self }, playerId);
      return;
    }

    if (!playerId) return;
    const player = players.get(playerId);
    if (!player) return;

    if (msg.type === 'move') {
      const x = Number(msg.x);
      const y = Number(msg.y);
      const z = Number(msg.z ?? 0);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

      player.x = clamp(x, MAP_MIN, MAP_MAX);
      player.y = clamp(y, MAP_MIN, MAP_MAX);
      player.z = clamp(z, 0, 8);
      if (VALID_FACING.has(msg.facing)) player.facing = msg.facing;
      if (VALID_ANIMS.has(msg.anim)) player.anim = msg.anim;

      broadcast(
        {
          type: 'player_moved',
          id: playerId,
          x: player.x,
          y: player.y,
          z: player.z,
          facing: player.facing,
          anim: player.anim,
        },
        playerId
      );
      return;
    }

    if (msg.type === 'profile_update') {
      if (typeof msg.skinId === 'string' && SKIN_IDS.includes(msg.skinId)) {
        player.skinId = msg.skinId;
      }
      if (typeof msg.trail === 'string' && VALID_TRAILS.has(msg.trail)) {
        player.trail = msg.trail;
      }
      if (typeof msg.statusBadge === 'string' && VALID_BADGES.has(msg.statusBadge)) {
        player.statusBadge = msg.statusBadge;
      }
      if (msg.queuedMode === null || (typeof msg.queuedMode === 'string' && VALID_MODES.has(msg.queuedMode))) {
        player.queuedMode = msg.queuedMode;
      }

      broadcast({
        type: 'player_updated',
        id: playerId,
        skinId: player.skinId,
        trail: player.trail,
        statusBadge: player.statusBadge,
        queuedMode: player.queuedMode,
        coins: player.coins,
      });
      return;
    }

    if (msg.type === 'collect_coin') {
      if (typeof msg.coinId !== 'string') return;
      const coin = activeCoins.get(msg.coinId);
      if (!coin) return;

      activeCoins.delete(msg.coinId);
      player.coins += 1;
      broadcast({
        type: 'coin_collected',
        coinId: msg.coinId,
        playerId,
        nickname: player.nickname,
        newCoins: player.coins,
      });

      setTimeout(() => {
        if (activeCoins.size < 8) {
          const spawned = spawnRandomCoin();
          broadcast({ type: 'coin_spawned', coin: spawned });
        }
      }, 4500);
      return;
    }

    if (msg.type === 'throw_orb') {
      const x = clamp(Number(msg.x), MAP_MIN, MAP_MAX);
      const y = clamp(Number(msg.y), MAP_MIN, MAP_MAX);
      const vx = clamp(Number(msg.vx), -16, 16);
      const vy = clamp(Number(msg.vy), -16, 16);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(vx) || !Number.isFinite(vy)) return;
      const kind = msg.kind === 'star' ? 'star' : 'snowball';

      broadcast({
        type: 'orb_thrown',
        ownerId: playerId,
        ownerNick: player.nickname,
        x,
        y,
        vx,
        vy,
        kind,
      });
      return;
    }

    if (msg.type === 'orb_hit') {
      if (typeof msg.targetId !== 'string') return;
      const target = players.get(msg.targetId);
      if (!target) return;
      broadcast({
        type: 'orb_hit',
        fromNick: player.nickname,
        targetId: target.id,
        targetNick: target.nickname,
      });
      return;
    }

    if (msg.type === 'chat') {
      if (typeof msg.text !== 'string') return;
      const text = msg.text.trim().slice(0, 120);
      if (!text) return;

      broadcast({
        type: 'chat',
        id: playerId,
        nickname: player.nickname,
        text,
        timestamp: Date.now(),
      });
      return;
    }

    if (msg.type === 'emote') {
      if (!VALID_EMOTES.has(msg.emote)) return;
      player.emote = msg.emote;
      player.emoteUntil = Date.now() + 2600;
      broadcast({
        type: 'emote',
        id: playerId,
        emote: msg.emote,
      });
      return;
    }

    if (msg.type === 'interact') {
      if (typeof msg.targetId !== 'string') return;
      const target = players.get(msg.targetId);
      if (!target || target.id === playerId) return;
      const action = VALID_ACTIONS.has(msg.action) ? msg.action : 'highfive';
      broadcast({
        type: 'interaction',
        fromId: playerId,
        fromNick: player.nickname,
        targetId: target.id,
        targetNick: target.nickname,
        action,
      });
    }
  });

  ws.on('close', () => {
    if (playerId) {
      players.delete(playerId);
      sockets.delete(playerId);
      if (normNick && nicknames.get(normNick) === playerId) {
        nicknames.delete(normNick);
      }
      broadcast({ type: 'player_left', id: playerId });
      playerId = null;
      normNick = null;
    }
  });
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

wss.on('close', () => {
  clearInterval(heartbeat);
});

server.listen(PORT, () => {
  console.log(`[mirtil-hub-ws] WebSocket server listening on port ${PORT}`);
});
