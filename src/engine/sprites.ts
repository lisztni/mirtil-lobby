import type { AnimState, Facing, SkinId } from '../types';

export interface SkinMeta {
  id: SkinId;
  label: string;
  body: string;
  shade: string;
  accent: string;
  visor: string;
  hat:
    | 'helm'
    | 'wizard'
    | 'hood'
    | 'crown'
    | 'goggles'
    | 'antenna'
    | 'leaf'
    | 'scarf'
    | 'horns'
    | 'cat'
    | 'kabuto'
    | 'brass';
  weapon:
    | 'sword'
    | 'staff'
    | 'dagger'
    | 'shield'
    | 'potion'
    | 'laser'
    | 'bow'
    | 'katana'
    | 'chalice'
    | 'fish'
    | 'wrench';
  cape: string;
}

export const SOUL_SKINS: Record<SkinId, SkinMeta> = {
  knight: {
    id: 'knight',
    label: 'Рыцарь',
    body: '#94a3b8',
    shade: '#64748b',
    accent: '#ef4444',
    visor: '#1e293b',
    hat: 'helm',
    weapon: 'sword',
    cape: '#dc2626',
  },
  wizard: {
    id: 'wizard',
    label: 'Маг',
    body: '#3b82f6',
    shade: '#1d4ed8',
    accent: '#facc15',
    visor: '#fef08a',
    hat: 'wizard',
    weapon: 'staff',
    cape: '#1e40af',
  },
  rogue: {
    id: 'rogue',
    label: 'Разбойник',
    body: '#334155',
    shade: '#1e293b',
    accent: '#38bdf8',
    visor: '#e2e8f0',
    hat: 'hood',
    weapon: 'dagger',
    cape: '#0f172a',
  },
  paladin: {
    id: 'paladin',
    label: 'Паладин',
    body: '#e2e8f0',
    shade: '#94a3b8',
    accent: '#facc15',
    visor: '#0f172a',
    hat: 'crown',
    weapon: 'shield',
    cape: '#eab308',
  },
  alchemist: {
    id: 'alchemist',
    label: 'Алхимик',
    body: '#7c3aed',
    shade: '#5b21b6',
    accent: '#22c55e',
    visor: '#86efac',
    hat: 'goggles',
    weapon: 'potion',
    cape: '#4c1d95',
  },
  robot: {
    id: 'robot',
    label: 'Робот',
    body: '#cbd5e1',
    shade: '#64748b',
    accent: '#06b6d4',
    visor: '#22d3ee',
    hat: 'antenna',
    weapon: 'laser',
    cape: '#475569',
  },
  elf: {
    id: 'elf',
    label: 'Эльф',
    body: '#16a34a',
    shade: '#15803d',
    accent: '#fde047',
    visor: '#fef9c3',
    hat: 'leaf',
    weapon: 'bow',
    cape: '#166534',
  },
  assassin: {
    id: 'assassin',
    label: 'Ассасин',
    body: '#1e1b4b',
    shade: '#0f172a',
    accent: '#f43f5e',
    visor: '#fb7185',
    hat: 'scarf',
    weapon: 'katana',
    cape: '#9f1239',
  },
  vampire: {
    id: 'vampire',
    label: 'Вампир',
    body: '#27272a',
    shade: '#18181b',
    accent: '#dc2626',
    visor: '#fca5a5',
    hat: 'horns',
    weapon: 'chalice',
    cape: '#991b1b',
  },
  catknight: {
    id: 'catknight',
    label: 'Кото-Рыцарь',
    body: '#fb923c',
    shade: '#ea580c',
    accent: '#fef08a',
    visor: '#1e293b',
    hat: 'cat',
    weapon: 'fish',
    cape: '#f97316',
  },
  samurai: {
    id: 'samurai',
    label: 'Кибер-Самурай',
    body: '#b91c1c',
    shade: '#7f1d1d',
    accent: '#22d3ee',
    visor: '#67e8f9',
    hat: 'kabuto',
    weapon: 'katana',
    cape: '#18181b',
  },
  engineer: {
    id: 'engineer',
    label: 'Инженер',
    body: '#d97706',
    shade: '#92400e',
    accent: '#38bdf8',
    visor: '#fde047',
    hat: 'brass',
    weapon: 'wrench',
    cape: '#78350f',
  },
};

export const SKIN_IDS = Object.keys(SOUL_SKINS) as SkinId[];

export function getRandomSkinId(): SkinId {
  return SKIN_IDS[Math.floor(Math.random() * SKIN_IDS.length)];
}

const OUTLINE = '#14101c';
const SCALE = 2;

function renderChibiFrame(
  skin: SkinMeta,
  anim: AnimState,
  frame: number,
  facing: Facing
): HTMLCanvasElement {
  const nativeW = 22;
  const nativeH = 26;
  const canvas = document.createElement('canvas');
  canvas.width = nativeW * SCALE;
  canvas.height = nativeH * SCALE;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const buf = document.createElement('canvas');
  buf.width = nativeW;
  buf.height = nativeH;
  const b = buf.getContext('2d')!;
  b.imageSmoothingEnabled = false;

  const p = (x: number, y: number, w: number, h: number, color: string) => {
    b.fillStyle = color;
    b.fillRect(x, y, w, h);
  };

  let bobY = 0;
  let leanX = 0;
  let leftFootY = 20;
  let rightFootY = 20;
  let leftFootX = 7;
  let rightFootX = 12;
  let capeShift = 0;
  let weaponY = 14;
  let eyesClosed = false;

  if (anim === 'standing') {
    bobY = frame % 2 === 1 ? 1 : 0;
    eyesClosed = frame === 3;
    weaponY = 14 + bobY;
  } else if (anim === 'sitting') {
    bobY = 3 + (frame % 2);
    leftFootX = 11;
    rightFootX = 14;
    leftFootY = 20;
    rightFootY = 20;
    capeShift = 1;
    weaponY = 16 + (frame % 2);
  } else if (anim === 'dashing') {
    leanX = 2;
    bobY = -1;
    capeShift = 4;
    leftFootX = 4;
    rightFootX = 14;
    leftFootY = 19;
    rightFootY = 19;
    weaponY = 13;
  } else if (anim === 'walking') {
    const seq = frame % 4;
    bobY = seq === 1 || seq === 3 ? -1 : 0;
    if (seq === 0) {
      leftFootX = 6;
      rightFootX = 13;
      leftFootY = 20;
      rightFootY = 19;
    } else if (seq === 1) {
      leftFootX = 7;
      rightFootX = 12;
    } else if (seq === 2) {
      leftFootX = 8;
      rightFootX = 11;
      leftFootY = 19;
      rightFootY = 20;
    }
    capeShift = seq % 2;
    weaponY = 14 + bobY;
  } else if (anim === 'running') {
    const seq = frame % 4;
    leanX = 1;
    bobY = seq === 0 || seq === 2 ? -2 : 0;
    capeShift = 2 + (seq % 2);
    if (seq === 0) {
      leftFootX = 5;
      rightFootX = 14;
      leftFootY = 19;
      rightFootY = 20;
    } else if (seq === 1) {
      leftFootX = 7;
      rightFootX = 13;
      leftFootY = 20;
      rightFootY = 18;
    } else if (seq === 2) {
      leftFootX = 10;
      rightFootX = 9;
      leftFootY = 18;
      rightFootY = 20;
    } else {
      leftFootX = 6;
      rightFootX = 14;
      leftFootY = 20;
      rightFootY = 19;
    }
    weaponY = 13 + bobY;
  }

  // Dash speed streaks
  if (anim === 'dashing') {
    p(1, 7, 4, 1, skin.accent);
    p(0, 12, 5, 1, '#ffffff');
    p(2, 17, 4, 1, skin.accent);
  }

  // Trailing Soul Knight cape
  p(Math.max(0, 4 - capeShift), 12 + bobY, 5 + capeShift, 8, OUTLINE);
  p(Math.max(1, 5 - capeShift), 13 + bobY, 3 + capeShift, 6, skin.cape);

  // Feet
  p(leftFootX, leftFootY, 3, 3, OUTLINE);
  p(leftFootX + 1, leftFootY, 2, 2, skin.shade);
  p(rightFootX, rightFootY, 3, 3, OUTLINE);
  p(rightFootX + 1, rightFootY, 2, 2, skin.shade);

  // Torso
  const bx = 6 + leanX;
  const by = 12 + bobY;
  p(bx, by, 10, anim === 'sitting' ? 7 : 8, OUTLINE);
  p(bx + 1, by + 1, 8, anim === 'sitting' ? 5 : 6, skin.body);
  p(bx + 1, by + 4, 8, 2, skin.shade);
  p(bx + 2, by + 3, 6, 2, skin.accent);

  // Head
  const hx = 5 + leanX;
  const hy = 3 + bobY;
  p(hx, hy, 12, 10, OUTLINE);
  p(hx + 1, hy + 1, 10, 8, skin.body);
  p(hx + 2, hy + 1, 4, 1, 'rgba(255,255,255,0.28)');
  p(hx + 1, hy + 7, 10, 2, skin.shade);

  // Visor & eyes
  p(hx + 3, hy + 4, 7, 3, '#0f172a');
  if (!eyesClosed) {
    const eyeColor = skin.visor === '#1e293b' || skin.visor === '#0f172a' ? '#ffffff' : skin.visor;
    p(hx + 4, hy + 5, 2, 2, eyeColor);
    p(hx + 8, hy + 5, 2, 2, eyeColor);
  } else {
    p(hx + 4, hy + 6, 2, 1, '#94a3b8');
    p(hx + 8, hy + 6, 2, 1, '#94a3b8');
  }

  // Headgear
  if (skin.hat === 'helm') {
    p(hx + 4, hy - 2, 4, 3, OUTLINE);
    p(hx + 5, hy - 1, 3, 2, skin.accent);
  } else if (skin.hat === 'wizard') {
    p(hx, hy, 12, 2, OUTLINE);
    p(hx + 1, hy, 10, 2, skin.accent);
    p(hx + 2, hy - 3, 8, 4, OUTLINE);
    p(hx + 3, hy - 2, 6, 3, skin.body);
    p(hx + 4, hy - 4, 4, 2, skin.body);
  } else if (skin.hat === 'hood') {
    p(hx + 1, hy + 1, 10, 3, skin.shade);
    p(hx + 3, hy + 6, 7, 2, skin.accent);
  } else if (skin.hat === 'crown') {
    p(hx + 2, hy - 2, 8, 3, OUTLINE);
    p(hx + 3, hy - 1, 2, 2, '#fde047');
    p(hx + 6, hy - 2, 2, 3, '#fde047');
    p(hx + 9, hy - 1, 1, 2, '#fde047');
  } else if (skin.hat === 'goggles') {
    p(hx + 2, hy + 1, 8, 3, '#475569');
    p(hx + 3, hy + 2, 2, 2, '#4ade80');
    p(hx + 7, hy + 2, 2, 2, '#4ade80');
  } else if (skin.hat === 'antenna') {
    p(hx + 5, hy - 3, 2, 3, '#475569');
    p(hx + 4, hy - 4, 4, 2, '#22d3ee');
  } else if (skin.hat === 'leaf') {
    p(hx + 2, hy - 2, 6, 3, '#15803d');
    p(hx + 7, hy - 3, 3, 2, '#4ade80');
  } else if (skin.hat === 'scarf') {
    p(hx + 1, hy + 6, 10, 3, skin.accent);
    p(hx - 2, hy + 7, 3, 3, skin.accent);
  } else if (skin.hat === 'horns') {
    p(hx + 1, hy - 2, 2, 3, '#fef2f2');
    p(hx + 9, hy - 2, 2, 3, '#fef2f2');
  } else if (skin.hat === 'cat') {
    p(hx + 1, hy - 2, 3, 3, OUTLINE);
    p(hx + 2, hy - 1, 2, 2, skin.body);
    p(hx + 8, hy - 2, 3, 3, OUTLINE);
    p(hx + 8, hy - 1, 2, 2, skin.body);
  } else if (skin.hat === 'kabuto') {
    p(hx, hy - 1, 12, 3, OUTLINE);
    p(hx + 1, hy - 1, 10, 2, '#1e293b');
    p(hx + 2, hy - 3, 2, 3, '#facc15');
    p(hx + 8, hy - 3, 2, 3, '#facc15');
    p(hx + 5, hy - 2, 2, 2, skin.accent);
  } else if (skin.hat === 'brass') {
    p(hx + 1, hy, 10, 3, '#78350f');
    p(hx + 2, hy + 1, 3, 2, '#38bdf8');
    p(hx + 7, hy + 1, 3, 2, '#38bdf8');
    p(hx + 4, hy - 2, 4, 2, '#facc15');
  }

  // Held weapon
  const wx = 15 + leanX;
  if (skin.weapon === 'sword' || skin.weapon === 'katana') {
    p(wx, weaponY - 4, 2, 7, skin.id === 'samurai' ? '#22d3ee' : '#e2e8f0');
    p(wx - 1, weaponY + 2, 4, 2, '#facc15');
    p(wx, weaponY + 4, 2, 2, '#78350f');
  } else if (skin.weapon === 'staff') {
    p(wx + 1, weaponY - 4, 2, 10, '#78350f');
    p(wx, weaponY - 6, 4, 4, '#38bdf8');
  } else if (skin.weapon === 'shield') {
    p(wx - 1, weaponY - 1, 5, 7, OUTLINE);
    p(wx, weaponY, 3, 5, '#facc15');
  } else if (skin.weapon === 'potion') {
    p(wx, weaponY, 4, 5, '#22c55e');
    p(wx + 1, weaponY - 2, 2, 2, '#e2e8f0');
  } else if (skin.weapon === 'laser') {
    p(wx, weaponY, 5, 3, '#475569');
    p(wx + 3, weaponY + 1, 2, 1, '#22d3ee');
  } else if (skin.weapon === 'wrench') {
    p(wx, weaponY - 3, 2, 7, '#cbd5e1');
    p(wx - 1, weaponY - 4, 4, 2, '#94a3b8');
  } else {
    p(wx, weaponY - 2, 3, 6, skin.accent);
  }

  if (facing === 'left') {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);

  return canvas;
}

export class SpriteBank {
  private cache = new Map<string, HTMLCanvasElement[]>();

  getFrames(skinId: SkinId, anim: AnimState, facing: Facing): HTMLCanvasElement[] {
    const key = `${skinId}:${anim}:${facing}`;
    let frames = this.cache.get(key);
    if (!frames) {
      const skin = SOUL_SKINS[skinId] ?? SOUL_SKINS.knight;
      const count = anim === 'standing' ? 4 : anim === 'sitting' || anim === 'dashing' ? 2 : 4;
      frames = [];
      for (let i = 0; i < count; i++) {
        frames.push(renderChibiFrame(skin, anim, i, facing));
      }
      this.cache.set(key, frames);
    }
    return frames;
  }

  drawPreview(targetCanvas: HTMLCanvasElement, skinId: SkinId, tick: number): void {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

    const frames = this.getFrames(skinId, 'walking', 'right');
    const frame = frames[Math.floor(tick / 12) % frames.length];
    const scale = Math.floor(Math.min(targetCanvas.width / frame.width, targetCanvas.height / frame.height));
    const dw = frame.width * Math.max(1, scale);
    const dh = frame.height * Math.max(1, scale);
    ctx.drawImage(
      frame,
      Math.floor((targetCanvas.width - dw) / 2),
      Math.floor((targetCanvas.height - dh) / 2),
      dw,
      dh
    );
  }
}
