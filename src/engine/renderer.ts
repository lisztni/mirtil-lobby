import type { CoinItem, EmoteId, PlayerState, TimeOfDay } from '../types';
import type { AmbientSystem, AerialCreature } from './ambient';
import { depthKey, ELEVATION_PX, worldToScreen } from './iso';
import {
  getGroundElevation,
  LOBBY_NPCS,
  MAP_SIZE,
  RAIL_Y,
  SERVER_MODES,
  type LobbyMapData,
  type LobbyNpc,
} from './map';
import { SOUL_SKINS, type SpriteBank } from './sprites';
import type { TileAtlas } from './tiles';

interface RenderItem {
  depth: number;
  draw: () => void;
}

const EMOTE_ICON: Record<EmoteId, string> = {
  wave: '👋',
  heart: '❤️',
  star: '⭐',
  laugh: '😄',
  sword: '⚔️',
};

export interface RenderContextState {
  map: LobbyMapData;
  tiles: TileAtlas;
  sprites: SpriteBank;
  ambient: AmbientSystem;
  players: Map<string, PlayerState>;
  coins: Map<string, CoinItem>;
  selfId: string | null;
  hoveredPlayerId: string | null;
  nearbyNpcId: string | null;
  camX: number;
  camY: number;
  zoom: number;
  worldTime: number;
  timeOfDay: TimeOfDay;
  tick: number;
}

export function renderLobbyScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderContextState
): void {
  const {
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
  } = state;

  ctx.imageSmoothingEnabled = false;
  const tf = ambient.getTimeFactor(worldTime, timeOfDay);

  // Dynamic Sky Gradient (Day / Sunset / Night)
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  if (tf.nightAmount > 0.55) {
    sky.addColorStop(0, '#090d1f');
    sky.addColorStop(0.5, '#1e1b4b');
    sky.addColorStop(1, '#312e81');
  } else if (tf.sunsetAmount > 0.3) {
    sky.addColorStop(0, '#3b1d5e');
    sky.addColorStop(0.45, '#db2777');
    sky.addColorStop(1, '#fb923c');
  } else {
    sky.addColorStop(0, '#2563eb');
    sky.addColorStop(0.45, '#60a5fa');
    sky.addColorStop(1, '#bae6fd');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // Twinkling pixel stars at sunset/night
  if (tf.nightAmount > 0.15) {
    ctx.fillStyle = `rgba(248, 250, 252, ${Math.min(0.9, tf.nightAmount).toFixed(2)})`;
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 197 + 41) % viewW);
      const sy = ((i * 89 + 17) % Math.max(120, viewH * 0.45));
      const sz = (i + Math.floor(tick / 18)) % 4 === 0 ? 3 : 2;
      ctx.fillRect(sx, sy, sz, sz);
    }
  }

  // Drifting pixel clouds
  const cloudShift = (worldTime * 0.012) % (viewW + 300);
  ctx.fillStyle = tf.nightAmount > 0.5 ? 'rgba(148, 163, 184, 0.16)' : 'rgba(255, 255, 255, 0.35)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 310 + cloudShift) % (viewW + 320)) - 160;
    const cy = 28 + (i % 3) * 34;
    ctx.fillRect(Math.floor(cx), cy, 96, 18);
    ctx.fillRect(Math.floor(cx) + 18, cy - 10, 56, 12);
  }

  // 1. Ground tiles
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const kind = map.tiles[y][x];
      const elev = map.elevations[y][x];
      const sp = worldToScreen(x + 0.5, y + 0.5, elev, camX, camY, zoom, viewW, viewH);

      if (
        sp.x < -80 * zoom ||
        sp.x > viewW + 80 * zoom ||
        sp.y < -80 * zoom ||
        sp.y > viewH + 80 * zoom
      ) {
        continue;
      }

      const asset = tiles.getTile(kind);
      const dw = asset.canvas.width * zoom;
      const dh = asset.canvas.height * zoom;
      ctx.drawImage(
        asset.canvas,
        Math.round(sp.x - asset.anchorX * zoom),
        Math.round(sp.y - asset.anchorY * zoom),
        Math.round(dw),
        Math.round(dh)
      );

      if (kind === 'water' && (x + y + Math.floor(tick / 20)) % 5 === 0) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.fillRect(
          Math.round(sp.x - 6 * zoom),
          Math.round(sp.y - 2 * zoom),
          Math.ceil(10 * zoom),
          Math.ceil(2 * zoom)
        );
      } else if (kind === 'jump_pad') {
        const pulse = 0.35 + 0.35 * Math.sin(worldTime * 0.006);
        ctx.fillStyle = `rgba(34, 211, 238, ${pulse.toFixed(2)})`;
        ctx.fillRect(
          Math.round(sp.x - 5 * zoom),
          Math.round(sp.y - 4 * zoom),
          Math.ceil(10 * zoom),
          Math.ceil(4 * zoom)
        );
      } else if (kind === 'conduit') {
        const pulse = 0.25 + 0.25 * Math.sin(worldTime * 0.004 + x * 0.5 + y * 0.5);
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
        ctx.fillRect(
          Math.round(sp.x - 4 * zoom),
          Math.round(sp.y - 1 * zoom),
          Math.ceil(8 * zoom),
          Math.ceil(2 * zoom)
        );
      }
    }
  }

  // Drifting ground cloud shadows
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  for (let i = 0; i < 3; i++) {
    const wx = ((worldTime * 0.0012 + i * 11) % 36) - 2;
    const wy = 8 + i * 8;
    const sp = worldToScreen(wx, wy, 0, camX, camY, zoom, viewW, viewH);
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, 70 * zoom, 28 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Collect 2.5D depth-sorted drawables
  const items: RenderItem[] = [];
  const trainState = ambient.getTrainState(worldTime);
  const lightPoints: Array<{ x: number; y: number; r: number; color: string }> = [];

  for (const prop of map.props) {
    const elev = getGroundElevation(map, prop.x, prop.y);
    const sp = worldToScreen(prop.x, prop.y, elev + prop.z, camX, camY, zoom, viewW, viewH);
    if (
      sp.x < -220 * zoom ||
      sp.x > viewW + 220 * zoom ||
      sp.y < -220 * zoom ||
      sp.y > viewH + 220 * zoom
    ) {
      continue;
    }

    if (prop.kind === 'torch') {
      lightPoints.push({ x: sp.x, y: sp.y - 26 * zoom, r: 58 * zoom, color: 'rgba(251, 146, 60, 0.36)' });
    } else if (prop.kind === 'lantern_post') {
      lightPoints.push({ x: sp.x + 6 * zoom, y: sp.y - 32 * zoom, r: 74 * zoom, color: 'rgba(254, 240, 138, 0.34)' });
    } else if (prop.kind === 'pillar') {
      lightPoints.push({ x: sp.x, y: sp.y - 70 * zoom, r: 66 * zoom, color: 'rgba(250, 204, 21, 0.3)' });
    } else if (prop.kind === 'portal_arch') {
      lightPoints.push({ x: sp.x, y: sp.y - 60 * zoom, r: 125 * zoom, color: 'rgba(34, 211, 238, 0.34)' });
    } else if (prop.kind === 'nexus_crystal') {
      lightPoints.push({ x: sp.x, y: sp.y - 38 * zoom, r: 95 * zoom, color: 'rgba(168, 85, 247, 0.36)' });
    } else if (prop.kind === 'crystal_cluster') {
      lightPoints.push({ x: sp.x, y: sp.y - 16 * zoom, r: 48 * zoom, color: 'rgba(192, 132, 252, 0.3)' });
    }

    items.push({
      depth: depthKey(
        prop.x,
        prop.y,
        prop.kind === 'tunnel_left' || prop.kind === 'tunnel_right' ? 0.5 : 0
      ),
      draw: () => {
        const asset = tiles.getProp(prop.kind);
        const dw = asset.canvas.width * zoom;
        const dh = asset.canvas.height * zoom;
        const dx = Math.round(sp.x - asset.anchorX * zoom);
        const dy = Math.round(sp.y - asset.anchorY * zoom);
        ctx.drawImage(asset.canvas, dx, dy, Math.round(dw), Math.round(dh));

        if (prop.kind === 'torch') {
          const flicker = Math.sin(worldTime * 0.018 + prop.x) * 1.5;
          ctx.fillStyle = '#f97316';
          ctx.fillRect(
            Math.round(sp.x - 3 * zoom),
            Math.round(sp.y - (28 + flicker) * zoom),
            Math.ceil(6 * zoom),
            Math.ceil(6 * zoom)
          );
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(
            Math.round(sp.x - 1.5 * zoom),
            Math.round(sp.y - (27 + flicker) * zoom),
            Math.ceil(3 * zoom),
            Math.ceil(4 * zoom)
          );
        }

        if (prop.kind === 'rail_signal') {
          const blinkLeft = trainState.warningActive && Math.floor(worldTime / 280) % 2 === 0;
          const blinkRight = trainState.warningActive && Math.floor(worldTime / 280) % 2 === 1;
          ctx.fillStyle = blinkLeft ? '#ef4444' : '#450a0a';
          ctx.fillRect(
            Math.round(sp.x - 5 * zoom),
            Math.round(sp.y - 34 * zoom),
            Math.ceil(4 * zoom),
            Math.ceil(4 * zoom)
          );
          ctx.fillStyle = blinkRight ? '#ef4444' : '#450a0a';
          ctx.fillRect(
            Math.round(sp.x + 1 * zoom),
            Math.round(sp.y - 34 * zoom),
            Math.ceil(4 * zoom),
            Math.ceil(4 * zoom)
          );
        }

        if (prop.kind === 'portal_arch') {
          const glowAlpha = 0.14 + 0.1 * Math.sin(worldTime * 0.005);
          ctx.fillStyle = `rgba(34, 211, 238, ${glowAlpha.toFixed(2)})`;
          ctx.fillRect(
            Math.round(sp.x - 24 * zoom),
            Math.round(sp.y - 107 * zoom),
            Math.round(48 * zoom),
            Math.round(68 * zoom)
          );
        }

        if (prop.kind === 'nexus_crystal') {
          const bob = Math.sin(worldTime * 0.004) * 5 * zoom;
          const cy = sp.y - 38 * zoom + bob;
          const cxp = sp.x;
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(cxp, cy - 16 * zoom);
          ctx.lineTo(cxp + 10 * zoom, cy);
          ctx.lineTo(cxp, cy + 16 * zoom);
          ctx.lineTo(cxp - 10 * zoom, cy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#a5f3fc';
          ctx.beginPath();
          ctx.moveTo(cxp, cy - 14 * zoom);
          ctx.lineTo(cxp + 4 * zoom, cy);
          ctx.lineTo(cxp, cy + 12 * zoom);
          ctx.lineTo(cxp - 4 * zoom, cy);
          ctx.closePath();
          ctx.fill();
        }
      },
    });
  }

  // Collectible Crystal Shards (Coins)
  for (const coin of coins.values()) {
    const elev = getGroundElevation(map, coin.x, coin.y);
    const bob = Math.sin(worldTime * 0.005 + coin.x) * 0.18;
    const sp = worldToScreen(coin.x, coin.y, elev + 0.45 + bob, camX, camY, zoom, viewW, viewH);
    const groundSp = worldToScreen(coin.x, coin.y, elev, camX, camY, zoom, viewW, viewH);
    lightPoints.push({ x: sp.x, y: sp.y, r: 28 * zoom, color: 'rgba(34, 211, 238, 0.28)' });

    items.push({
      depth: depthKey(coin.x, coin.y, 0.08),
      draw: () => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(Math.round(groundSp.x), Math.round(groundSp.y), 7 * zoom, 3.5 * zoom, 0, 0, Math.PI * 2);
        ctx.fill();

        const s = zoom;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - 10 * s);
        ctx.lineTo(sp.x + 7 * s, sp.y);
        ctx.lineTo(sp.x, sp.y + 10 * s);
        ctx.lineTo(sp.x - 7 * s, sp.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = coin.color;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - 8 * s);
        ctx.lineTo(sp.x + 5 * s, sp.y);
        ctx.lineTo(sp.x, sp.y + 8 * s);
        ctx.lineTo(sp.x - 5 * s, sp.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(sp.x - 2 * s), Math.round(sp.y - 4 * s), Math.ceil(2 * s), Math.ceil(3 * s));
      },
    });
  }

  // Passing Pixel Train Cars
  for (const car of trainState.cars) {
    const sp = worldToScreen(car.x, car.y, 0.15, camX, camY, zoom, viewW, viewH);
    const spr = ambient.getTrainSprite(car.kind, car.dir);
    if (car.kind === 'loco') {
      const lx = car.dir === 1 ? sp.x + 18 * zoom : sp.x - 18 * zoom;
      const ly = car.dir === 1 ? sp.y - 6 * zoom : sp.y - 18 * zoom;
      lightPoints.push({ x: lx, y: ly, r: 85 * zoom, color: 'rgba(254, 240, 138, 0.42)' });
    }
    items.push({
      depth: depthKey(car.x, car.y, 0.25),
      draw: () => {
        const w = spr.width * zoom;
        const h = spr.height * zoom;
        ctx.drawImage(
          spr,
          Math.round(sp.x - w * 0.5),
          Math.round(sp.y - h * 0.72),
          Math.round(w),
          Math.round(h)
        );
      },
    });
  }

  // Server Mode NPCs
  for (const npc of LOBBY_NPCS) {
    items.push({
      depth: depthKey(npc.x, npc.y, 0.1),
      draw: () => drawNpc(ctx, npc, camX, camY, zoom, viewW, viewH, sprites, tick, nearbyNpcId === npc.id, map),
    });
  }

  // Players
  for (const player of players.values()) {
    const groundZ = getGroundElevation(map, player.x, player.y);
    const totalZ = groundZ + player.z;
    const sp = worldToScreen(player.x, player.y, totalZ, camX, camY, zoom, viewW, viewH);
    const groundSp = worldToScreen(player.x, player.y, groundZ, camX, camY, zoom, viewW, viewH);

    items.push({
      depth: depthKey(player.x, player.y, 0.12),
      draw: () => {
        const isSelf = player.id === selfId;
        const isHovered = player.id === hoveredPlayerId;
        const frames = sprites.getFrames(player.skinId, player.anim, player.facing);
        const speedDiv =
          player.anim === 'running'
            ? 6
            : player.anim === 'walking'
              ? 9
              : player.anim === 'dashing'
                ? 4
                : 22;
        const frame = frames[Math.floor(tick / speedDiv) % frames.length];

        const shadowScale = Math.max(0.45, 1 - player.z * 0.18);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
        ctx.beginPath();
        ctx.ellipse(
          Math.round(groundSp.x),
          Math.round(groundSp.y),
          12 * zoom * shadowScale,
          6 * zoom * shadowScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        if (isHovered) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = Math.max(1.5, 2 * zoom * 0.7);
          ctx.beginPath();
          ctx.ellipse(Math.round(groundSp.x), Math.round(groundSp.y), 16 * zoom, 8 * zoom, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        const dw = frame.width * zoom * 0.85;
        const dh = frame.height * zoom * 0.85;
        const drawX = Math.round(sp.x - dw * 0.5);
        const drawY = Math.round(sp.y - dh + 3 * zoom);
        ctx.drawImage(frame, drawX, drawY, Math.round(dw), Math.round(dh));

        const skinMeta = SOUL_SKINS[player.skinId] ?? SOUL_SKINS.knight;
        let tagTopY = drawY - 6 * zoom;
        drawNametag(
          ctx,
          sp.x,
          tagTopY,
          player.nickname,
          isSelf ? '#fde047' : '#f8fafc',
          skinMeta.accent,
          zoom
        );
        tagTopY -= 16 * zoom;

        // Status badge or queued mode pill
        const badgeParts: string[] = [];
        if (player.statusBadge) badgeParts.push(player.statusBadge);
        if (player.queuedMode) {
          const modeMeta = SERVER_MODES[player.queuedMode];
          if (modeMeta) badgeParts.push(`${modeMeta.icon} ${modeMeta.name}`);
        }
        if (badgeParts.length > 0) {
          drawPill(ctx, sp.x, tagTopY, badgeParts.join(' • '), 'rgba(15,23,42,0.82)', '#38bdf8', zoom);
          tagTopY -= 15 * zoom;
        }

        if (isHovered) {
          drawPill(ctx, sp.x, tagTopY, 'Клик / E — действия', '#0f172a', '#fde047', zoom);
          tagTopY -= 15 * zoom;
        }

        if (player.emote && worldTime < player.emoteUntil) {
          const bounce = Math.sin(worldTime * 0.012) * 3 * zoom;
          ctx.font = `${Math.round(16 * Math.max(1, zoom * 0.8))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(EMOTE_ICON[player.emote], sp.x, tagTopY - 4 * zoom + bounce);
        }

        if (player.chatText && player.chatUntil && Date.now() < player.chatUntil) {
          drawSpeechBubble(ctx, sp.x, tagTopY - 8 * zoom, player.chatText, zoom);
        }
      },
    });
  }

  // Flying Snowballs & Stars
  for (const orb of ambient.orbs) {
    const sp = worldToScreen(orb.x, orb.y, orb.z, camX, camY, zoom, viewW, viewH);
    const groundSp = worldToScreen(orb.x, orb.y, 0, camX, camY, zoom, viewW, viewH);
    items.push({
      depth: depthKey(orb.x, orb.y, 0.3),
      draw: () => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
        ctx.beginPath();
        ctx.ellipse(Math.round(groundSp.x), Math.round(groundSp.y), 4 * zoom, 2 * zoom, 0, 0, Math.PI * 2);
        ctx.fill();

        const r = 5 * zoom;
        ctx.fillStyle = orb.kind === 'star' ? '#facc15' : '#e0f2fe';
        ctx.fillRect(Math.round(sp.x - r), Math.round(sp.y - r), Math.ceil(r * 2), Math.ceil(r * 2));
        ctx.strokeStyle = orb.kind === 'star' ? '#ca8a04' : '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(sp.x - r), Math.round(sp.y - r), Math.ceil(r * 2), Math.ceil(r * 2));
      },
    });
  }

  // Particles
  for (const pt of ambient.particles) {
    const sp = worldToScreen(pt.x, pt.y, pt.z, camX, camY, zoom, viewW, viewH);
    const alpha = Math.max(0, pt.life / pt.maxLife);
    items.push({
      depth: depthKey(pt.x, pt.y, 0.35),
      draw: () => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        const sz = Math.max(2, Math.round(pt.size * zoom));
        ctx.fillRect(Math.round(sp.x - sz * 0.5), Math.round(sp.y - sz * 0.5), sz, sz);
        ctx.globalAlpha = 1;
      },
    });
  }

  // Bees, Butterflies & Night Fireflies
  const aerials = ambient.getAerialCreatures(worldTime, tf.nightAmount);
  for (const creature of aerials) {
    items.push({
      depth: depthKey(creature.x, creature.y, 0.6),
      draw: () => drawAerialCreature(ctx, creature, camX, camY, zoom, viewW, viewH),
    });
  }

  items.sort((a, b) => a.depth - b.depth);
  for (const item of items) {
    item.draw();
  }

  // 3. Dynamic Night / Sunset Atmospheric Lighting Pass
  if (tf.nightAmount > 0.05 || tf.sunsetAmount > 0.1) {
    if (tf.sunsetAmount > 0.1) {
      ctx.fillStyle = `rgba(234, 88, 12, ${(tf.sunsetAmount * 0.14).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    if (tf.nightAmount > 0.05) {
      ctx.fillStyle = `rgba(9, 13, 35, ${(tf.nightAmount * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const intensity = Math.max(tf.nightAmount, tf.sunsetAmount * 0.65);
    for (const lp of lightPoints) {
      const grad = ctx.createRadialGradient(lp.x, lp.y, 2, lp.x, lp.y, lp.r);
      grad.addColorStop(0, lp.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = intensity;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, lp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderMinimap(
  mCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: RenderContextState
): void {
  const { map, players, coins, selfId, ambient, worldTime } = state;
  mCtx.clearRect(0, 0, w, h);

  mCtx.fillStyle = '#0f172a';
  mCtx.fillRect(0, 0, w, h);

  const scale = w / MAP_SIZE;
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const t = map.tiles[y][x];
      let color = '#2f5e35';
      if (t === 'cliff_stone') color = '#334155';
      else if (t === 'water') color = '#1d4ed8';
      else if (t.startsWith('mosaic_')) color = '#2563eb';
      else if (t === 'conduit') color = '#22d3ee';
      else if (t === 'carpet_red') color = '#b91c1c';
      else if (t === 'rail' || t === 'rail_crossing') color = '#64748b';
      else if (t === 'stone' || t === 'stone_ornate' || t === 'pedestal_stone') color = '#94a3b8';
      else if (t === 'jump_pad') color = '#facc15';
      mCtx.fillStyle = color;
      mCtx.fillRect(x * scale, y * scale, Math.ceil(scale), Math.ceil(scale));
    }
  }

  // Active coins
  mCtx.fillStyle = '#22d3ee';
  for (const c of coins.values()) {
    mCtx.fillRect(c.x * scale - 1.5, c.y * scale - 1.5, 3, 3);
  }

  // NPCs
  for (const npc of LOBBY_NPCS) {
    mCtx.fillStyle = npc.accent;
    mCtx.fillRect(npc.x * scale - 2, npc.y * scale - 2, 4, 4);
  }

  // Moving Train
  const train = ambient.getTrainState(worldTime);
  mCtx.fillStyle = '#ef4444';
  for (const car of train.cars) {
    mCtx.fillRect(car.x * scale - 2, RAIL_Y * scale - 2, 4, 4);
  }

  // Players
  for (const p of players.values()) {
    const isSelf = p.id === selfId;
    mCtx.fillStyle = isSelf ? '#fde047' : '#ffffff';
    mCtx.beginPath();
    mCtx.arc(p.x * scale, p.y * scale, isSelf ? 3.2 : 2.2, 0, Math.PI * 2);
    mCtx.fill();
  }
}

function drawNpc(
  ctx: CanvasRenderingContext2D,
  npc: LobbyNpc,
  camX: number,
  camY: number,
  zoom: number,
  viewW: number,
  viewH: number,
  sprites: SpriteBank,
  tick: number,
  isNearby: boolean,
  map: LobbyMapData
): void {
  const elev = getGroundElevation(map, npc.x, npc.y);
  const sp = worldToScreen(npc.x, npc.y, elev, camX, camY, zoom, viewW, viewH);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(Math.round(sp.x), Math.round(sp.y), 12 * zoom, 6 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isNearby) {
    ctx.strokeStyle = npc.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sp.x), Math.round(sp.y), 17 * zoom, 8.5 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const frames = sprites.getFrames(npc.skinId, 'standing', npc.facing);
  const frame = frames[Math.floor(tick / 24) % frames.length];
  const dw = frame.width * zoom * 0.85;
  const dh = frame.height * zoom * 0.85;
  const drawX = Math.round(sp.x - dw * 0.5);
  const drawY = Math.round(sp.y - dh + 3 * zoom);
  ctx.drawImage(frame, drawX, drawY, Math.round(dw), Math.round(dh));

  const mode = SERVER_MODES[npc.modeId];
  drawNametag(ctx, sp.x, drawY - 6 * zoom, `${mode.icon} ${npc.name}`, '#fde047', npc.accent, zoom);
  if (isNearby) {
    drawPill(ctx, sp.x, drawY - 22 * zoom, 'E / Клик — Режим', '#0f172a', '#ffffff', zoom);
  }
}

function drawAerialCreature(
  ctx: CanvasRenderingContext2D,
  c: AerialCreature,
  camX: number,
  camY: number,
  zoom: number,
  viewW: number,
  viewH: number
): void {
  const groundSp = worldToScreen(c.x, c.y, 0, camX, camY, zoom, viewW, viewH);
  const airSp = worldToScreen(c.x, c.y, c.z, camX, camY, zoom, viewW, viewH);

  if (c.kind === 'firefly') {
    const pulse = 0.45 + 0.55 * Math.sin(c.wingPhase);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = c.color;
    ctx.fillRect(Math.round(airSp.x - 2 * zoom), Math.round(airSp.y - 2 * zoom), Math.ceil(4 * zoom), Math.ceil(4 * zoom));
    ctx.globalAlpha = 1;
    return;
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(
    Math.round(groundSp.x),
    Math.round(groundSp.y),
    (c.kind === 'bee' ? 14 : 5) * zoom,
    (c.kind === 'bee' ? 7 : 2.5) * zoom,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const sx = Math.round(airSp.x);
  const sy = Math.round(airSp.y);
  const wingFlap = Math.sin(c.wingPhase) * 4 * zoom;

  if (c.kind === 'bee') {
    const s = zoom;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(sx - 13 * s, sy - 7 * s, 26 * s, 14 * s);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx - 11 * s, sy - 5 * s, 22 * s, 10 * s);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(sx - 5 * s, sy - 5 * s, 4 * s, 10 * s);
    ctx.fillRect(sx + 3 * s, sy - 5 * s, 4 * s, 10 * s);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sx - 11 * s, sy - 3 * s, 3 * s, 3 * s);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.fillRect(sx - 4 * s, sy - 11 * s - wingFlap * 0.5, 9 * s, 5 * s);
    ctx.fillRect(sx + 2 * s, sy - 10 * s + wingFlap * 0.5, 7 * s, 4 * s);
  } else {
    const s = zoom;
    const flapW = Math.max(1.5, Math.abs(Math.cos(c.wingPhase)) * 5) * s;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(sx - 1 * s, sy - 3 * s, 2 * s, 6 * s);
    ctx.fillStyle = c.color;
    ctx.fillRect(sx - flapW - 1 * s, sy - 4 * s, flapW, 5 * s);
    ctx.fillRect(sx + 1 * s, sy - 4 * s, flapW, 5 * s);
  }
}

function drawNametag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  label: string,
  textColor: string,
  dotColor: string,
  zoom: number
): void {
  const fontSize = Math.max(10, Math.round(9.5 * Math.min(zoom, 1.45)));
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  const textW = ctx.measureText(label).width;
  const padX = 6;
  const dotW = 6;
  const boxW = textW + padX * 2 + dotW + 4;
  const boxH = fontSize + 6;
  const bx = Math.round(cx - boxW * 0.5);
  const by = Math.round(y - boxH);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
  ctx.fillRect(bx, by, Math.round(boxW), boxH);
  ctx.fillStyle = dotColor;
  ctx.fillRect(bx + 4, by + Math.floor(boxH / 2) - 2, 4, 4);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + padX + dotW, by + boxH * 0.5 + 0.5);
  ctx.textBaseline = 'alphabetic';
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  zoom: number
): void {
  const fontSize = Math.max(9, Math.round(8.2 * Math.min(zoom, 1.3)));
  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  const w = ctx.measureText(text).width + 10;
  const h = fontSize + 5;
  ctx.fillStyle = bg;
  ctx.fillRect(Math.round(cx - w * 0.5), Math.round(y - h), Math.round(w), h);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(cx - w * 0.5), Math.round(y - h), Math.round(w), h);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, Math.round(cx), Math.round(y - h * 0.5));
  ctx.textBaseline = 'alphabetic';
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  text: string,
  zoom: number
): void {
  const fontSize = Math.max(10, Math.round(9.5 * Math.min(zoom, 1.35)));
  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  const display = text.length > 36 ? text.slice(0, 35) + '…' : text;
  const w = ctx.measureText(display).width + 14;
  const h = fontSize + 9;
  const bx = Math.round(cx - w * 0.5);
  const by = Math.round(y - h);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(bx, by, Math.round(w), h);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, Math.round(w), h);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(display, Math.round(cx), Math.round(by + h * 0.5));
  ctx.textBaseline = 'alphabetic';
}

export { ELEVATION_PX };
