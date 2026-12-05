import './style.css';
import { AmbientSystem } from './engine/ambient';
import { screenToWorld, worldToScreen } from './engine/iso';
import {
  buildLobbyMap,
  isWalkable,
  JUMP_PADS,
  LOBBY_NPCS,
  RAIL_Y,
} from './engine/map';
import { renderLobbyScene, renderMinimap } from './engine/renderer';
import { SoundEngine } from './engine/sound';
import { SOUL_SKINS, SpriteBank } from './engine/sprites';
import { TileAtlas } from './engine/tiles';
import { getDefaultWsUrl, LobbyNetworkClient } from './network/client';
import type { AnimState, CoinItem, EmoteId, Facing, PlayerState, TimeOfDay } from './types';
import { LobbyUI } from './ui/hud';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const uiRoot = document.getElementById('ui-root')!;

const map = buildLobbyMap();
const tiles = new TileAtlas();
const sprites = new SpriteBank();
const ambient = new AmbientSystem();
const sound = new SoundEngine();

const players = new Map<string, PlayerState>();
const coins = new Map<string, CoinItem>();
let selfId: string | null = null;
let inLobby = false;

let camX = 16.5;
let camY = 17.5;
let zoom = 1.45;
let tick = 0;
let timeOfDay: TimeOfDay = 'auto';

// Local physics & abilities
let vz = 0;
let isPadJump = false;
let knockVx = 0;
let knockVy = 0;
let lastTrainBumpAt = 0;
let lastJumpPadAt = 0;
let dashTimeLeft = 0;
let dashCooldownUntil = 0;
let dashDirX = 1;
let dashDirY = 0;
let isSitting = false;
let lastOrbThrowAt = 0;
let virtualDx = 0;
let virtualDy = 0;
let virtualRunning = false;
const keys = new Set<string>();

let hoveredPlayerId: string | null = null;
let nearbyNpcId: string | null = null;
let mouseScreenX = -1000;
let mouseScreenY = -1000;

let ui!: LobbyUI;

const network = new LobbyNetworkClient({
  onConnectionChange(status, detail) {
    ui.setConnectionStatus(status, detail);
  },
  onJoinSuccess(self, initialPlayers, initialCoins, mode) {
    players.clear();
    for (const p of initialPlayers) {
      players.set(p.id, {
        ...p,
        targetX: p.x,
        targetY: p.y,
        targetZ: p.z,
      });
    }
    coins.clear();
    for (const c of initialCoins) {
      coins.set(c.id, c);
    }
    selfId = self.id;
    inLobby = true;
    network.stopAutoConnect();
    camX = self.x;
    camY = self.y;
    ui.enterLobby(mode, self);
    ui.updatePlayersList(players, selfId);
    ui.addChatMessage({
      id: 'sys',
      nickname: 'System',
      text: `Добро пожаловать в MIRTIL HUB, ${self.nickname}! Нажми ? для всех возможностей.`,
      timestamp: Date.now(),
      system: true,
    });
  },
  onJoinError(message) {
    ui.showJoinError(message);
  },
  onPlayerJoined(player) {
    players.set(player.id, {
      ...player,
      targetX: player.x,
      targetY: player.y,
      targetZ: player.z,
    });
    ui.updatePlayersList(players, selfId);
    ui.addChatMessage({
      id: 'sys',
      nickname: 'System',
      text: `+ ${player.nickname} зашёл в хаб`,
      timestamp: Date.now(),
      system: true,
    });
  },
  onPlayerMoved(id, x, y, z, facing, anim) {
    const p = players.get(id);
    if (!p || id === selfId) return;
    p.targetX = x;
    p.targetY = y;
    p.targetZ = z;
    p.facing = facing;
    p.anim = anim;
  },
  onPlayerUpdated(id, skinId, trail, statusBadge, queuedMode, playerCoins) {
    const p = players.get(id);
    if (!p) return;
    p.skinId = skinId;
    p.trail = trail;
    p.statusBadge = statusBadge;
    p.queuedMode = queuedMode;
    p.coins = playerCoins;
    ui.updatePlayersList(players, selfId);
  },
  onPlayerLeft(id) {
    const p = players.get(id);
    if (p) {
      players.delete(id);
      ui.updatePlayersList(players, selfId);
      ui.addChatMessage({
        id: 'sys',
        nickname: 'System',
        text: `- ${p.nickname} покинул хаб`,
        timestamp: Date.now(),
        system: true,
      });
    }
  },
  onChat(msg) {
    ui.addChatMessage(msg);
    sound.playChat();
    const sender = players.get(msg.id);
    if (sender) {
      sender.chatText = msg.text;
      sender.chatUntil = Date.now() + 4500;
    }
  },
  onEmote(id, emote) {
    const p = players.get(id);
    if (!p) return;
    p.emote = emote;
    p.emoteUntil = network.getWorldTime() + 2600;
    const color = emote === 'heart' ? '#f43f5e' : emote === 'star' ? '#facc15' : '#38bdf8';
    ambient.spawnBurst(p.x, p.y, p.z + 1.1, color, 8);
  },
  onInteraction(ev) {
    const fromP = players.get(ev.fromId);
    const toP = players.get(ev.targetId);
    if (fromP && toP) {
      const mx = (fromP.x + toP.x) * 0.5;
      const my = (fromP.y + toP.y) * 0.5;
      ambient.spawnBurst(mx, my, 1.0, ev.action === 'dance' ? '#facc15' : '#f472b6', 14);
      toP.emote = ev.action === 'wave' ? 'wave' : ev.action === 'dance' ? 'star' : 'heart';
      toP.emoteUntil = network.getWorldTime() + 2400;
    }
    sound.playHighFive();
    const verb =
      ev.action === 'wave'
        ? 'помахал(а)'
        : ev.action === 'dance'
          ? 'пригласил(а) потанцевать'
          : 'дал(а) пять';
    ui.showToast(`${ev.fromNick} ${verb} ${ev.targetNick}!`);
  },
  onCoinCollected(coinId, playerId, nickname, newCoins) {
    const c = coins.get(coinId);
    if (c) {
      ambient.spawnBurst(c.x, c.y, 0.5, c.color, 12);
      coins.delete(coinId);
    }
    const p = players.get(playerId);
    if (p) {
      p.coins = newCoins;
    }
    if (playerId === selfId) {
      sound.playCoin();
      ui.updateCoins(newCoins);
      ui.showToast(`+1 Кристалл! Всего: ${newCoins}`);
    } else if (p) {
      ui.addChatMessage({
        id: 'sys',
        nickname: 'System',
        text: `💎 ${nickname} собрал(а) кристалл (всего ${newCoins})`,
        timestamp: Date.now(),
        system: true,
      });
    }
    ui.updatePlayersList(players, selfId);
  },
  onCoinSpawned(coin) {
    coins.set(coin.id, coin);
    ambient.spawnBurst(coin.x, coin.y, 0.4, coin.color, 6);
  },
  onOrbThrown(ownerId, ownerNick, x, y, vx, vy, kind) {
    ambient.spawnOrb(ownerId, ownerNick, x, y, vx, vy, kind);
    if (ownerId !== selfId) {
      sound.playThrow();
    }
  },
  onOrbHit(fromNick, targetId, targetNick) {
    const target = players.get(targetId);
    if (target) {
      ambient.spawnBurst(target.x, target.y, target.z + 0.8, '#bae6fd', 12);
    }
    sound.playHit();
    ui.showToast(`❄️ ${fromNick} попал(а) снежком в ${targetNick}!`);
  },
});

ui = new LobbyUI(uiRoot, sprites, getDefaultWsUrl(), {
  onAttemptJoin(nickname, skinId, forceLocal) {
    void network.join(nickname, skinId, forceLocal);
  },
  onReconnectWs(wsUrl) {
    void network.connectWs(wsUrl);
  },
  onSendChat(text) {
    network.sendChat(text);
  },
  onTriggerEmote(emote) {
    network.sendEmote(emote);
  },
  onUpdateProfile(skinId, trail, statusBadge, queuedMode) {
    network.sendProfileUpdate(skinId, trail, statusBadge, queuedMode);
  },
  onPlayerAction(targetId, targetNick, action) {
    if (action === 'snowball') {
      throwOrbAtTarget(targetId);
    } else {
      network.sendInteract(targetId, targetNick, action);
    }
  },
  onToggleTimeOfDay() {
    const order: TimeOfDay[] = ['auto', 'day', 'sunset', 'night'];
    timeOfDay = order[(order.indexOf(timeOfDay) + 1) % order.length];
    return timeOfDay;
  },
  onToggleMute() {
    sound.muted = !sound.muted;
    return sound.muted;
  },
  onTriggerDash() {
    triggerDash();
  },
  onToggleSit() {
    toggleSit();
  },
  onVirtualMove(dx, dy, running) {
    virtualDx = dx;
    virtualDy = dy;
    virtualRunning = running;
  },
  onVirtualJump() {
    triggerJump();
  },
});

network.startAutoConnect();

function triggerJump(): void {
  if (!inLobby || !selfId) return;
  const self = players.get(selfId);
  if (self && self.z <= 0.02) {
    isSitting = false;
    vz = 5.4;
    sound.playJump();
  }
}

function triggerDash(): void {
  if (!inLobby || !selfId) return;
  const now = performance.now();
  if (now < dashCooldownUntil) return;
  const self = players.get(selfId);
  if (!self) return;

  isSitting = false;
  dashTimeLeft = 0.22;
  dashCooldownUntil = now + 1150;

  let sx = virtualDx;
  let sy = virtualDy;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) sy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) sy += 1;

  if (sx === 0 && sy === 0) {
    sx = self.facing === 'left' ? -1 : 1;
  }
  const wx = sx + sy;
  const wy = sy - sx;
  const len = Math.hypot(wx, wy) || 1;
  dashDirX = wx / len;
  dashDirY = wy / len;

  sound.playDash();
  const accent = (SOUL_SKINS[self.skinId] ?? SOUL_SKINS.knight).accent;
  ambient.spawnBurst(self.x, self.y, self.z + 0.5, accent, 10);
}

function toggleSit(): void {
  if (!inLobby || !selfId) return;
  isSitting = !isSitting;
}

function throwOrbTowardScreen(sx: number, sy: number): void {
  if (!inLobby || !selfId) return;
  const now = performance.now();
  if (now - lastOrbThrowAt < 380) return;
  lastOrbThrowAt = now;

  const self = players.get(selfId);
  if (!self) return;

  const target = screenToWorld(sx, sy, camX, camY, zoom, window.innerWidth, window.innerHeight);
  const dx = target.x - self.x;
  const dy = target.y - self.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = 10.5;
  const kind = self.skinId === 'wizard' || self.skinId === 'elf' ? 'star' : 'snowball';

  sound.playThrow();
  network.sendThrowOrb(self.x, self.y, (dx / len) * speed, (dy / len) * speed, kind);
}

function throwOrbAtTarget(targetId: string): void {
  if (!inLobby || !selfId) return;
  const self = players.get(selfId);
  const target = players.get(targetId);
  if (!self || !target) return;
  const dx = target.x - self.x;
  const dy = target.y - self.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = 10.5;
  sound.playThrow();
  network.sendThrowOrb(self.x, self.y, (dx / len) * speed, (dy / len) * speed, 'snowball');
}

function triggerContextualInteract(): void {
  if (!inLobby || !selfId) return;
  const self = players.get(selfId);
  if (!self) return;

  if (hoveredPlayerId && hoveredPlayerId !== selfId) {
    const target = players.get(hoveredPlayerId);
    if (target) {
      ui.openPlayerMenu(target.id, target.nickname);
      return;
    }
  }

  let closestPlayer: PlayerState | null = null;
  let closestDist = 2.6;
  for (const p of players.values()) {
    if (p.id === selfId) continue;
    const d = Math.hypot(p.x - self.x, p.y - self.y);
    if (d < closestDist) {
      closestDist = d;
      closestPlayer = p;
    }
  }

  if (closestPlayer) {
    network.sendInteract(closestPlayer.id, closestPlayer.nickname, 'highfive');
    return;
  }

  if (nearbyNpcId) {
    const npc = LOBBY_NPCS.find((n) => n.id === nearbyNpcId);
    if (npc) {
      ambient.spawnBurst(npc.x, npc.y, 1.1, npc.accent, 10);
      ui.openModeCard(npc.modeId, players);
    }
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && inLobby && ui.hasOpenModal()) {
    ui.closeModals();
    return;
  }

  if (e.key === 'Enter' && inLobby && !ui.isChatFocused() && !ui.hasOpenModal()) {
    e.preventDefault();
    ui.focusChat();
    return;
  }

  if (ui.isChatFocused() || ui.hasOpenModal()) {
    if (e.key === 'Escape') {
      (document.activeElement as HTMLElement | null)?.blur();
    }
    return;
  }

  keys.add(e.code);

  if (e.code === 'Space') {
    e.preventDefault();
    triggerJump();
  } else if (e.code === 'KeyQ') {
    triggerDash();
  } else if (e.code === 'KeyC') {
    toggleSit();
  } else if (e.code === 'KeyF') {
    throwOrbTowardScreen(mouseScreenX > 0 ? mouseScreenX : window.innerWidth * 0.55, mouseScreenY > 0 ? mouseScreenY : window.innerHeight * 0.45);
  } else if (e.code === 'KeyE') {
    triggerContextualInteract();
  } else if (e.key >= '1' && e.key <= '5' && inLobby) {
    const emotes: EmoteId[] = ['wave', 'heart', 'star', 'laugh', 'sword'];
    network.sendEmote(emotes[Number(e.key) - 1]);
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
});

canvas.addEventListener('mousemove', (e) => {
  mouseScreenX = e.clientX;
  mouseScreenY = e.clientY;
});

canvas.addEventListener('contextmenu', (e) => {
  if (!inLobby) return;
  e.preventDefault();
  throwOrbTowardScreen(e.clientX, e.clientY);
});

canvas.addEventListener('click', () => {
  if (!inLobby || !selfId) return;
  if (hoveredPlayerId) {
    const target = players.get(hoveredPlayerId);
    if (target) {
      ui.openPlayerMenu(target.id, target.nickname);
      return;
    }
  }
  if (nearbyNpcId) {
    triggerContextualInteract();
  } else {
    ui.closePlayerMenu();
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    zoom = Math.max(0.95, Math.min(2.4, zoom - Math.sign(e.deltaY) * 0.12));
  },
  { passive: false }
);

function resizeCanvas(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let lastTime = performance.now();
let dustTimer = 0;
let trailTimer = 0;
let coinCooldownAt = 0;

function updateLocalPlayer(dt: number, worldTime: number): void {
  if (!inLobby || !selfId) {
    const t = worldTime * 0.00025;
    camX = 16.5 + Math.cos(t) * 2.5;
    camY = 17.5 + Math.sin(t) * 2.0;
    return;
  }

  const self = players.get(selfId);
  if (!self) return;

  let sx = virtualDx;
  let sy = virtualDy;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) sy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) sy += 1;

  const isRunning = keys.has('ShiftLeft') || keys.has('ShiftRight') || virtualRunning;
  const moving = sx !== 0 || sy !== 0;

  if (moving) isSitting = false;

  let nextAnim: AnimState = isSitting ? 'sitting' : 'standing';
  let nextFacing: Facing = self.facing;

  if (dashTimeLeft > 0) {
    dashTimeLeft = Math.max(0, dashTimeLeft - dt);
    const dashSpeed = 12.5;
    const dx = dashDirX * dashSpeed * dt;
    const dy = dashDirY * dashSpeed * dt;
    if (isWalkable(map, self.x + dx, self.y)) self.x += dx;
    if (isWalkable(map, self.x, self.y + dy)) self.y += dy;
    nextAnim = 'dashing';
    if (dashDirX - dashDirY < -0.1) nextFacing = 'left';
    else if (dashDirX - dashDirY > 0.1) nextFacing = 'right';
    ambient.spawnTrailParticle(self.x, self.y, self.z, self.trail === 'none' ? 'stars' : self.trail);
  } else if (moving) {
    const wxDir = sx + sy;
    const wyDir = sy - sx;
    const len = Math.hypot(wxDir, wyDir) || 1;
    const speed = isRunning ? 6.3 : 3.6;

    const dx = (wxDir / len) * speed * dt;
    const dy = (wyDir / len) * speed * dt;

    if (isWalkable(map, self.x + dx, self.y)) self.x += dx;
    if (isWalkable(map, self.x, self.y + dy)) self.y += dy;

    if (sx < 0) nextFacing = 'left';
    else if (sx > 0) nextFacing = 'right';
    else if (wyDir > 0 && wxDir < 0) nextFacing = 'left';
    else if (wxDir > 0 && wyDir < 0) nextFacing = 'right';

    nextAnim = isRunning ? 'running' : 'walking';

    dustTimer += dt;
    if (isRunning && self.z < 0.1 && dustTimer >= 0.11) {
      dustTimer = 0;
      ambient.spawnParticle({
        x: self.x,
        y: self.y,
        z: 0.05,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        vz: 0.6,
        maxLife: 0.32,
        size: 3,
        color: '#e2e8f0',
      });
    }

    trailTimer += dt;
    if (self.trail !== 'none' && trailTimer >= 0.08) {
      trailTimer = 0;
      ambient.spawnTrailParticle(self.x, self.y, self.z, self.trail);
    }
  }

  // Decaying knockback velocity (e.g. from train bump)
  if (Math.abs(knockVx) > 0.05 || Math.abs(knockVy) > 0.05) {
    const kx = knockVx * dt;
    const ky = knockVy * dt;
    if (isWalkable(map, self.x + kx, self.y)) self.x += kx;
    if (isWalkable(map, self.x, self.y + ky)) self.y += ky;
    const decay = Math.exp(-8 * dt);
    knockVx *= decay;
    knockVy *= decay;
  } else {
    knockVx = 0;
    knockVy = 0;
  }

  // Vertical jump physics + landing dust particles
  const wasAirborne = self.z > 0.05;
  if (self.z > 0 || vz !== 0) {
    const gravity = isPadJump ? 11.2 : 15.5;
    self.z += vz * dt;
    vz -= gravity * dt;
    if (self.z <= 0) {
      self.z = 0;
      vz = 0;
      isPadJump = false;
      if (wasAirborne) {
        ambient.spawnBurst(self.x, self.y, 0.05, '#e2e8f0', 7);
      }
    }
  }

  // Jump Pads — trigger cleanly upon touching pad (no mid-air downward snap)
  if (self.z <= 0.1 && vz <= 0 && Date.now() - lastJumpPadAt > 300) {
    for (const pad of JUMP_PADS) {
      if (Math.hypot(self.x - pad.x, self.y - pad.y) < 0.72) {
        lastJumpPadAt = Date.now();
        isSitting = false;
        isPadJump = true;
        vz = 7.4;
        if (self.z < 0.02) self.z = 0.02;
        sound.playJumpPad();
        ambient.spawnBurst(pad.x, pad.y, 0.3, '#22d3ee', 12);
        break;
      }
    }
  }

  // Collect Crystal Shards
  if (performance.now() - coinCooldownAt > 250) {
    for (const coin of coins.values()) {
      if (Math.hypot(self.x - coin.x, self.y - coin.y) < 0.85) {
        coinCooldownAt = performance.now();
        network.sendCollectCoin(coin.id);
        break;
      }
    }
  }

  // Check incoming snowballs/stars hitting local player
  for (const orb of ambient.orbs) {
    if (!orb.hitChecked && orb.ownerId !== selfId) {
      if (Math.hypot(self.x - orb.x, self.y - orb.y) < 0.7 && Math.abs(self.z + 0.5 - orb.z) < 0.9) {
        orb.hitChecked = true;
        orb.life = 0;
        vz = Math.max(vz, 3.2);
        network.sendOrbHit(selfId, self.nickname);
      }
    }
  }

  // Smooth train collision knockback with cooldown
  const nowMs = performance.now();
  if (nowMs - lastTrainBumpAt > 800) {
    const { cars } = ambient.getTrainState(worldTime);
    for (const car of cars) {
      if (Math.hypot(self.x - car.x, self.y - RAIL_Y) < 0.82 && self.z < 1.0) {
        lastTrainBumpAt = nowMs;
        knockVy = self.y < RAIL_Y ? -7.0 : 7.0;
        knockVx = car.dir * 2.2;
        vz = 3.8;
        sound.playHit();
        ambient.spawnBurst(self.x, self.y, 0.5, '#fde047', 8);
        break;
      }
    }
  }

  const stateChanged = self.anim !== nextAnim || self.facing !== nextFacing;
  self.anim = nextAnim;
  self.facing = nextFacing;

  if (moving || dashTimeLeft > 0 || self.z > 0 || Math.hypot(knockVx, knockVy) > 0.1 || stateChanged) {
    network.sendMove(self.x, self.y, self.z, self.facing, self.anim, stateChanged);
  }

  const lerp = 1 - Math.exp(-9 * dt);
  camX += (self.x - camX) * lerp;
  camY += (self.y - camY) * lerp;

  let foundNpc: string | null = null;
  let bestNpcDist = 1.95;
  for (const npc of LOBBY_NPCS) {
    const d = Math.hypot(self.x - npc.x, self.y - npc.y);
    if (d < bestNpcDist) {
      bestNpcDist = d;
      foundNpc = npc.id;
    }
  }
  nearbyNpcId = foundNpc;
}

function updateRemotePlayers(dt: number): void {
  const lerp = 1 - Math.exp(-14 * dt);
  for (const p of players.values()) {
    if (p.id === selfId) continue;
    if (p.targetX !== undefined) p.x += (p.targetX - p.x) * lerp;
    if (p.targetY !== undefined) p.y += (p.targetY - p.y) * lerp;
    if (p.targetZ !== undefined) p.z += (p.targetZ - p.z) * lerp;

    if (p.trail !== 'none' && (p.anim === 'running' || p.anim === 'dashing') && tick % 5 === 0) {
      ambient.spawnTrailParticle(p.x, p.y, p.z, p.trail);
    }
  }
}

function updateHover(): void {
  if (!inLobby) {
    hoveredPlayerId = null;
    return;
  }
  const worldPt = screenToWorld(
    mouseScreenX,
    mouseScreenY,
    camX,
    camY,
    zoom,
    window.innerWidth,
    window.innerHeight
  );

  let found: string | null = null;
  let bestDist = 1.1;
  for (const p of players.values()) {
    if (p.id === selfId) continue;
    const sp = worldToScreen(p.x, p.y, p.z + 0.7, camX, camY, zoom, window.innerWidth, window.innerHeight);
    const screenDist = Math.hypot(sp.x - mouseScreenX, sp.y - mouseScreenY);
    const worldDist = Math.hypot(p.x - worldPt.x, p.y - worldPt.y);
    if (screenDist < 28 * zoom || worldDist < bestDist) {
      bestDist = worldDist;
      found = p.id;
    }
  }
  hoveredPlayerId = found;
  canvas.style.cursor = hoveredPlayerId ? 'pointer' : 'crosshair';
}

function frame(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  tick++;

  const worldTime = network.getWorldTime();
  ui.tickLoginPreview();
  updateLocalPlayer(dt, worldTime);
  updateRemotePlayers(dt);
  updateHover();
  ambient.update(dt, worldTime, () => {
    if (inLobby) sound.playTrainWhistle();
  });

  const renderState = {
    map,
    tiles,
    sprites,
    ambient,
    players,
    coins,
    selfId,
    hoveredPlayerId,
    nearbyNpcId,
    camX,
    camY,
    zoom,
    worldTime,
    timeOfDay,
    tick,
  };

  renderLobbyScene(ctx, window.innerWidth, window.innerHeight, renderState);

  if (inLobby) {
    const mCtx = ui.getMinimapContext();
    if (mCtx) {
      renderMinimap(mCtx, 136, 136, renderState);
    }
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
