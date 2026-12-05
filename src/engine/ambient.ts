import type { OrbProjectile, TimeOfDay, TrailId } from '../types';
import { RAIL_Y } from './map';

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface TrainCar {
  x: number;
  y: number;
  kind: 'loco' | 'wagon_red' | 'wagon_blue' | 'wagon_gold';
  dir: 1 | -1;
}

export interface AerialCreature {
  kind: 'bee' | 'butterfly' | 'firefly';
  x: number;
  y: number;
  z: number;
  color: string;
  wingPhase: number;
}

export interface TimeFactor {
  phase: 'day' | 'sunset' | 'night';
  nightAmount: number;
  sunsetAmount: number;
}

const MAX_PARTICLES = 220;
const TRAIN_CYCLE_MS = 18000;
const TRAIN_TRAVEL_MS = 9000;

export class AmbientSystem {
  particles: Particle[] = [];
  orbs: OrbProjectile[] = [];
  private smokeTimer = 0;
  private portalTimer = 0;
  private petalTimer = 0;
  private lastWhistleCycle = -1;
  private trainSprites = new Map<string, HTMLCanvasElement>();

  constructor() {
    this.buildTrainSprites();
  }

  private buildTrainSprites(): void {
    const kinds: Array<{
      key: string;
      body: string;
      roof: string;
      stripe: string;
      isLoco: boolean;
      rev?: boolean;
    }> = [
      { key: 'loco_fwd', body: '#1e293b', roof: '#b91c1c', stripe: '#facc15', isLoco: true, rev: false },
      { key: 'loco_rev', body: '#1e293b', roof: '#b91c1c', stripe: '#facc15', isLoco: true, rev: true },
      { key: 'wagon_red', body: '#b91c1c', roof: '#f8fafc', stripe: '#fbbf24', isLoco: false },
      { key: 'wagon_blue', body: '#1d4ed8', roof: '#e2e8f0', stripe: '#38bdf8', isLoco: false },
      { key: 'wagon_gold', body: '#ca8a04', roof: '#fef08a', stripe: '#78350f', isLoco: false },
    ];

    for (const cfg of kinds) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 48;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      // Shadow along X-axis rails
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(14, 24);
      ctx.lineTo(44, 39);
      ctx.lineTo(54, 33);
      ctx.lineTo(24, 18);
      ctx.closePath();
      ctx.fill();

      // Side face (left-bottom along X-axis)
      ctx.fillStyle = cfg.body;
      ctx.beginPath();
      ctx.moveTo(12, 14);
      ctx.lineTo(44, 30);
      ctx.lineTo(44, 40);
      ctx.lineTo(12, 24);
      ctx.closePath();
      ctx.fill();

      // Front/back end face (right-bottom)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(44, 30);
      ctx.lineTo(56, 24);
      ctx.lineTo(56, 34);
      ctx.lineTo(44, 40);
      ctx.closePath();
      ctx.fill();

      // Roof face
      ctx.fillStyle = cfg.roof;
      ctx.beginPath();
      ctx.moveTo(24, 8);
      ctx.lineTo(56, 24);
      ctx.lineTo(44, 30);
      ctx.lineTo(12, 14);
      ctx.closePath();
      ctx.fill();

      // Accent stripe
      ctx.fillStyle = cfg.stripe;
      ctx.beginPath();
      ctx.moveTo(12, 20);
      ctx.lineTo(44, 36);
      ctx.lineTo(44, 38);
      ctx.lineTo(12, 22);
      ctx.closePath();
      ctx.fill();

      if (cfg.isLoco && !cfg.rev) {
        // Forward (+X): chimney, headlight & cowcatcher at bottom-right nose
        ctx.fillStyle = '#334155';
        ctx.fillRect(38, 8, 6, 12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(37, 7, 8, 3);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(48, 29, 5, 5);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(46, 35, 7, 4);
      } else if (cfg.isLoco && cfg.rev) {
        // Reverse (-X): chimney, headlight & cowcatcher at top-left nose
        ctx.fillStyle = '#334155';
        ctx.fillRect(20, 4, 6, 11);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(19, 3, 8, 3);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(10, 16, 4, 4);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(9, 20, 5, 4);
        // Rear cab window on right end
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(36, 27, 5, 4);
      } else {
        // Passenger windows
        ctx.fillStyle = '#bae6fd';
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(18 + i * 8, 17 + i * 4, 5, 4);
        }
      }

      ctx.fillStyle = '#475569';
      ctx.fillRect(16, 26, 5, 5);
      ctx.fillRect(28, 32, 5, 5);
      ctx.fillRect(38, 37, 5, 5);

      this.trainSprites.set(cfg.key, c);
    }
  }

  getTrainSprite(kind: TrainCar['kind'], dir: 1 | -1): HTMLCanvasElement {
    if (kind === 'loco') {
      return this.trainSprites.get(dir === 1 ? 'loco_fwd' : 'loco_rev')!;
    }
    return this.trainSprites.get(kind)!;
  }

  spawnParticle(p: Omit<Particle, 'life'>): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push({ ...p, life: p.maxLife });
  }

  spawnBurst(x: number, y: number, z: number, color: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 0.8 + Math.random() * 1.4;
      this.spawnParticle({
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 1.5 + Math.random() * 2.0,
        maxLife: 0.45 + Math.random() * 0.3,
        size: 3 + Math.floor(Math.random() * 2),
        color,
      });
    }
  }

  spawnTrailParticle(x: number, y: number, z: number, trail: TrailId): void {
    if (trail === 'none') return;
    const palettes: Record<Exclude<TrailId, 'none'>, string[]> = {
      stars: ['#fde047', '#fef08a', '#facc15'],
      fire: ['#ef4444', '#f97316', '#facc15'],
      frost: ['#bae6fd', '#38bdf8', '#e0f2fe'],
      sakura: ['#fbcfe8', '#f472b6', '#f9a8d4'],
      rainbow: ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#a855f7'],
    };
    const colors = palettes[trail];
    const color = colors[Math.floor(Math.random() * colors.length)];
    this.spawnParticle({
      x: x + (Math.random() - 0.5) * 0.25,
      y: y + (Math.random() - 0.5) * 0.25,
      z: z + 0.1,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      vz: 0.5 + Math.random() * 0.6,
      maxLife: 0.45,
      size: trail === 'sakura' ? 4 : 3,
      color,
    });
  }

  spawnOrb(
    ownerId: string,
    ownerNick: string,
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: 'snowball' | 'star'
  ): void {
    if (this.orbs.length > 24) {
      this.orbs.shift();
    }
    this.orbs.push({
      id: `${ownerId}-${Math.random().toString(36).slice(2, 7)}`,
      ownerId,
      ownerNick,
      x,
      y,
      z: 0.75,
      vx,
      vy,
      vz: 3.1,
      kind,
      life: 1.4,
    });
  }

  getTimeFactor(worldTime: number, mode: TimeOfDay): TimeFactor {
    if (mode === 'day') return { phase: 'day', nightAmount: 0, sunsetAmount: 0 };
    if (mode === 'sunset') return { phase: 'sunset', nightAmount: 0.25, sunsetAmount: 0.9 };
    if (mode === 'night') return { phase: 'night', nightAmount: 0.9, sunsetAmount: 0 };

    // Smooth 120-second cycle in Auto mode
    const cycle = (worldTime % 120000) / 120000; // 0..1
    if (cycle < 0.45) {
      return { phase: 'day', nightAmount: 0, sunsetAmount: 0 };
    }
    if (cycle < 0.62) {
      const k = Math.sin(((cycle - 0.45) / 0.17) * Math.PI);
      return { phase: 'sunset', nightAmount: k * 0.3, sunsetAmount: k };
    }
    if (cycle < 0.9) {
      return { phase: 'night', nightAmount: 0.85, sunsetAmount: 0 };
    }
    const dawn = 1 - (cycle - 0.9) / 0.1;
    return { phase: 'sunset', nightAmount: dawn * 0.4, sunsetAmount: dawn * 0.7 };
  }

  getTrainState(worldTime: number): { cars: TrainCar[]; warningActive: boolean; justEntered: boolean } {
    const cycleIndex = Math.floor(worldTime / TRAIN_CYCLE_MS);
    const phaseMs = worldTime % TRAIN_CYCLE_MS;
    const dir: 1 | -1 = cycleIndex % 2 === 0 ? 1 : -1;

    const warningActive = phaseMs >= TRAIN_CYCLE_MS - 2500 || phaseMs <= TRAIN_TRAVEL_MS;
    let justEntered = false;
    if (phaseMs < 400 && this.lastWhistleCycle !== cycleIndex) {
      this.lastWhistleCycle = cycleIndex;
      justEntered = true;
    }

    if (phaseMs > TRAIN_TRAVEL_MS) {
      return { cars: [], warningActive, justEntered: false };
    }

    const t = phaseMs / TRAIN_TRAVEL_MS;
    const startX = dir === 1 ? -1.5 : 34.5;
    const endX = dir === 1 ? 37.5 : -4.5;
    const headX = startX + (endX - startX) * t;
    const spacing = 1.28 * dir;

    const allCars: TrainCar[] = [
      { x: headX, y: RAIL_Y, kind: 'loco', dir },
      { x: headX - spacing, y: RAIL_Y, kind: 'wagon_red', dir },
      { x: headX - spacing * 2, y: RAIL_Y, kind: 'wagon_blue', dir },
      { x: headX - spacing * 3, y: RAIL_Y, kind: 'wagon_gold', dir },
    ];

    const cars = allCars.filter((c) => c.x >= 1.2 && c.x <= 31.8);
    return { cars, warningActive, justEntered };
  }

  getAerialCreatures(worldTime: number, nightAmount: number): AerialCreature[] {
    const t = worldTime * 0.001;
    const list: AerialCreature[] = [
      {
        kind: 'bee',
        x: 23.5 + Math.cos(t * 0.45) * 4.2,
        y: 8.5 + Math.sin(t * 0.65) * 2.5,
        z: 4.1 + Math.sin(t * 2.2) * 0.35,
        color: '#facc15',
        wingPhase: t * 18,
      },
      {
        kind: 'bee',
        x: 9.0 + Math.sin(t * 0.38 + 1.2) * 3.8,
        y: 12.0 + Math.cos(t * 0.52) * 2.8,
        z: 3.8 + Math.cos(t * 2.4) * 0.3,
        color: '#fbbf24',
        wingPhase: t * 18 + 1.5,
      },
    ];

    const butterflyColors = ['#f472b6', '#38bdf8', '#a855f7', '#fb923c'];
    for (let i = 0; i < 4; i++) {
      const a = t * (0.55 + i * 0.08) + i * 1.7;
      list.push({
        kind: 'butterfly',
        x: 16.5 + Math.cos(a) * (4.5 + i * 1.2),
        y: 15.5 + Math.sin(a * 1.2) * (4.0 + i * 0.9),
        z: 1.4 + Math.sin(t * 3 + i) * 0.35,
        color: butterflyColors[i],
        wingPhase: t * 14 + i,
      });
    }

    if (nightAmount > 0.15) {
      for (let i = 0; i < 8; i++) {
        const a = t * 0.4 + i * 0.95;
        list.push({
          kind: 'firefly',
          x: 16.5 + Math.cos(a * 1.3 + i) * (5 + (i % 4) * 2.2),
          y: 16.5 + Math.sin(a * 0.9 + i) * (5 + (i % 3) * 2.4),
          z: 0.9 + Math.sin(t * 2.5 + i) * 0.4,
          color: i % 2 === 0 ? '#fef08a' : '#67e8f9',
          wingPhase: t * 6 + i,
        });
      }
    }

    return list;
  }

  update(dt: number, worldTime: number, onTrainApproach?: () => void): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vz -= 2.6 * dt;
      if (pt.z < 0) pt.z = 0;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Update flying snowballs / stars
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.z += orb.vz * dt;
      orb.vz -= 9.8 * dt;
      orb.life -= dt;
      if (orb.z <= 0.05) {
        this.spawnBurst(orb.x, orb.y, 0.1, orb.kind === 'star' ? '#facc15' : '#e0f2fe', 6);
        this.orbs.splice(i, 1);
      } else if (orb.life <= 0) {
        this.orbs.splice(i, 1);
      }
    }

    // Train chimney smoke & whistle trigger
    const trainState = this.getTrainState(worldTime);
    if (trainState.justEntered && onTrainApproach) {
      onTrainApproach();
    }

    this.smokeTimer += dt;
    if (this.smokeTimer >= 0.14) {
      this.smokeTimer = 0;
      const loco = trainState.cars.find((c) => c.kind === 'loco');
      if (loco) {
        this.spawnParticle({
          x: loco.x + (Math.random() - 0.5) * 0.15,
          y: loco.y + (Math.random() - 0.5) * 0.15,
          z: 1.6,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          vz: 1.6 + Math.random() * 0.6,
          maxLife: 0.9 + Math.random() * 0.4,
          size: 5,
          color: Math.random() > 0.35 ? '#e2e8f0' : '#94a3b8',
        });
      }
    }

    // Portal & Nexus crystal shimmer
    this.portalTimer += dt;
    if (this.portalTimer >= 0.22) {
      this.portalTimer = 0;
      this.spawnParticle({
        x: 16.5 + (Math.random() - 0.5) * 2.0,
        y: 5.5 + (Math.random() - 0.5) * 0.5,
        z: 0.6 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.3,
        vy: 0.35 + Math.random() * 0.4,
        vz: 0.5 + Math.random() * 0.7,
        maxLife: 0.9,
        size: 4,
        color: Math.random() > 0.5 ? '#22d3ee' : '#c084fc',
      });
    }

    // Drifting sakura blossom petals
    this.petalTimer += dt;
    if (this.petalTimer >= 0.45) {
      this.petalTimer = 0;
      const side = Math.random() > 0.5 ? 4.5 : 28.5;
      this.spawnParticle({
        x: side + (Math.random() - 0.5) * 2.5,
        y: 11.5 + (Math.random() - 0.5) * 2.5,
        z: 2.5 + Math.random() * 1.0,
        vx: 0.35 + Math.random() * 0.3,
        vy: 0.25 + Math.random() * 0.25,
        vz: -0.4,
        maxLife: 1.6,
        size: 3,
        color: Math.random() > 0.5 ? '#fbcfe8' : '#f472b6',
      });
    }
  }
}
