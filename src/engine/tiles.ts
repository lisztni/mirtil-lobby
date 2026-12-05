import { TILE_H, TILE_W } from './iso';
import type { PropKind, TileKind } from './map';

export interface SpriteAsset {
  canvas: HTMLCanvasElement;
  anchorX: number;
  anchorY: number;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawIsoPrism(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  halfW: number,
  halfH: number,
  depth: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  outline = '#181425'
): void {
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + halfW, topY + halfH);
  ctx.lineTo(cx, topY + halfH * 2);
  ctx.lineTo(cx - halfW, topY + halfH);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();

  if (depth > 0) {
    ctx.beginPath();
    ctx.moveTo(cx - halfW, topY + halfH);
    ctx.lineTo(cx, topY + halfH * 2);
    ctx.lineTo(cx, topY + halfH * 2 + depth);
    ctx.lineTo(cx - halfW, topY + halfH + depth);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + halfW, topY + halfH);
    ctx.lineTo(cx, topY + halfH * 2);
    ctx.lineTo(cx, topY + halfH * 2 + depth);
    ctx.lineTo(cx + halfW, topY + halfH + depth);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
  }

  ctx.strokeStyle = outline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + halfW, topY + halfH);
  ctx.lineTo(cx, topY + halfH * 2);
  ctx.lineTo(cx - halfW, topY + halfH);
  ctx.closePath();
  ctx.stroke();
}

function createTileSprite(kind: TileKind): SpriteAsset {
  const depth = kind === 'cliff_stone' ? 18 : kind === 'pedestal_stone' ? 10 : 8;
  const [canvas, ctx] = makeCanvas(TILE_W + 2, TILE_H + depth + 4);
  const cx = TILE_W / 2 + 1;
  const topY = 1;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  const palette: Record<TileKind, { top: string; left: string; right: string; accent?: string }> = {
    grass: { top: '#43944c', left: '#5c4028', right: '#422c1b', accent: '#62ba64' },
    grass_flower: { top: '#43944c', left: '#5c4028', right: '#422c1b', accent: '#fde047' },
    stone: { top: '#8e9bae', left: '#5d6b7d', right: '#434f5e', accent: '#cbd5e1' },
    stone_ornate: { top: '#9fb0c7', left: '#64748b', right: '#475569', accent: '#e2e8f0' },
    conduit: { top: '#2b4263', left: '#1b2b42', right: '#131e30', accent: '#22d3ee' },
    wood_pier: { top: '#9c6844', left: '#6b4328', right: '#4f301b', accent: '#ba8157' },
    mosaic_blue: { top: '#266ca8', left: '#1a4973', right: '#123452', accent: '#56a8ed' },
    mosaic_teal: { top: '#269196', left: '#196166', right: '#11474a', accent: '#5be0e6' },
    mosaic_purple: { top: '#6d39a8', left: '#4c2578', right: '#371959', accent: '#b77ef2' },
    mosaic_gold: { top: '#d99b26', left: '#9c6b14', right: '#704b0b', accent: '#fef08a' },
    water: { top: '#1864ab', left: '#124a82', right: '#0d3661', accent: '#7dd3fc' },
    carpet_red: { top: '#a82238', left: '#751424', right: '#540d18', accent: '#fbbf24' },
    pedestal_stone: { top: '#cbd5e1', left: '#94a3b8', right: '#64748b', accent: '#f8fafc' },
    rail: { top: '#64748b', left: '#475569', right: '#334155', accent: '#94a3b8' },
    rail_crossing: { top: '#8a5b3c', left: '#5e3c25', right: '#452a19', accent: '#b07b56' },
    cliff_stone: { top: '#64748b', left: '#475569', right: '#334155', accent: '#94a3b8' },
    jump_pad: { top: '#0891b2', left: '#155e75', right: '#164e63', accent: '#fde047' },
    pad_red: { top: '#dc2626', left: '#991b1b', right: '#7f1d1d', accent: '#fca5a5' },
    pad_orange: { top: '#ea580c', left: '#9a3412', right: '#7c2d12', accent: '#fdba74' },
    pad_yellow: { top: '#ca8a04', left: '#854d0e', right: '#713f12', accent: '#fef08a' },
    pad_green: { top: '#16a34a', left: '#166534', right: '#14532d', accent: '#86efac' },
    pad_cyan: { top: '#0891b2', left: '#155e75', right: '#164e63', accent: '#67e8f9' },
    pad_blue: { top: '#2563eb', left: '#1e40af', right: '#1e3a8a', accent: '#93c5fd' },
    pad_purple: { top: '#9333ea', left: '#6b21a8', right: '#581c87', accent: '#d8b4fe' },
    pad_pink: { top: '#db2777', left: '#9d174d', right: '#831843', accent: '#f9a8d4' },
  };

  const p = palette[kind];
  drawIsoPrism(ctx, cx, topY, hw, hh, depth, p.top, p.left, p.right, 'rgba(15, 23, 42, 0.36)');

  // Clip surface details strictly inside the top isometric diamond so nothing spills onto neighbor tiles
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, topY + 1);
  ctx.lineTo(cx + hw - 1, topY + hh);
  ctx.lineTo(cx, topY + hh * 2 - 1);
  ctx.lineTo(cx - hw + 1, topY + hh);
  ctx.closePath();
  ctx.clip();

  if (kind === 'grass' || kind === 'grass_flower') {
    px(ctx, cx - 12, topY + 12, 3, 2, '#62ba64');
    px(ctx, cx + 6, topY + 16, 3, 2, '#34783c');
    px(ctx, cx - 2, topY + 20, 4, 2, '#62ba64');
    px(ctx, cx + 2, topY + 9, 2, 2, '#34783c');
    if (kind === 'grass_flower') {
      px(ctx, cx - 7, topY + 14, 3, 3, '#fde047');
      px(ctx, cx - 6, topY + 15, 1, 1, '#f97316');
      px(ctx, cx + 7, topY + 12, 3, 3, '#f472b6');
      px(ctx, cx + 8, topY + 13, 1, 1, '#fef08a');
    }
  } else if (kind === 'stone' || kind === 'pedestal_stone') {
    px(ctx, cx - 8, topY + 10, 8, 1, p.accent!);
    px(ctx, cx + 2, topY + 18, 8, 1, 'rgba(15,23,42,0.22)');
    px(ctx, cx - 14, topY + 15, 6, 1, p.accent!);
  } else if (kind === 'stone_ornate') {
    px(ctx, cx - 7, topY + 12, 14, 7, '#cbd5e1');
    px(ctx, cx - 4, topY + 14, 8, 3, '#64748b');
  } else if (kind === 'conduit') {
    px(ctx, cx - 8, topY + 13, 16, 6, '#1e3a5f');
    px(ctx, cx - 4, topY + 14, 8, 4, '#22d3ee');
    px(ctx, cx - 1, topY + 15, 2, 2, '#ecfeff');
  } else if (kind === 'wood_pier') {
    for (let i = -3; i <= 3; i++) {
      px(ctx, cx - 26, topY + hh + i * 4, 52, 2, '#ba8157');
      px(ctx, cx - 26, topY + hh + i * 4 + 2, 52, 1, '#4f301b');
    }
  } else if (kind.startsWith('mosaic_')) {
    px(ctx, cx - 7, topY + 12, 14, 7, p.accent!);
    px(ctx, cx - 3, topY + 14, 6, 3, p.top);
  } else if (kind === 'water') {
    px(ctx, cx - 10, topY + 12, 8, 2, '#60a5fa');
    px(ctx, cx + 2, topY + 18, 10, 2, '#bae6fd');
    // Subtle lily pad on some water tiles
    px(ctx, cx - 4, topY + 15, 5, 3, '#22c55e');
  } else if (kind === 'carpet_red') {
    px(ctx, cx - 10, topY + 12, 20, 8, '#dc2626');
    px(ctx, cx - 3, topY + 14, 6, 4, '#facc15');
  } else if (kind === 'jump_pad') {
    drawIsoPrism(ctx, cx, topY + 5, 16, 8, 3, '#fde047', '#ca8a04', '#a16207', '#1e293b');
    px(ctx, cx - 5, topY + 11, 10, 4, '#22d3ee');
    px(ctx, cx - 2, topY + 12, 4, 2, '#ecfeff');
  } else if (kind === 'rail' || kind === 'rail_crossing') {
    for (let i = -2; i <= 2; i++) {
      const sx = cx + i * 7;
      const sy = topY + hh + i * 3.5;
      px(ctx, sx - 6, sy - 2, 12, 3, '#4a2e1b');
    }
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.55, topY + hh * 0.45);
    ctx.lineTo(cx + hw * 0.45, topY + hh * 1.45);
    ctx.moveTo(cx - hw * 0.35, topY + hh * 0.3);
    ctx.lineTo(cx + hw * 0.65, topY + hh * 1.3);
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.55, topY + hh * 0.45 + 1);
    ctx.lineTo(cx + hw * 0.45, topY + hh * 1.45 + 1);
    ctx.stroke();
  }

  ctx.restore();
  return { canvas, anchorX: cx, anchorY: topY + hh };
}

function createPropSprite(kind: PropKind): SpriteAsset {
  switch (kind) {
    case 'pillar': {
      const [canvas, ctx] = makeCanvas(44, 104);
      const cx = 22;
      drawIsoPrism(ctx, cx, 74, 15, 8, 10, '#e2e8f0', '#cbd5e1', '#94a3b8');
      px(ctx, cx - 7, 26, 14, 52, '#f1f5f9');
      px(ctx, cx - 7, 26, 4, 52, '#cbd5e1');
      px(ctx, cx + 3, 26, 4, 52, '#94a3b8');
      px(ctx, cx - 6, 36, 4, 8, '#22c55e');
      px(ctx, cx - 2, 42, 6, 6, '#16a34a');
      px(ctx, cx + 1, 52, 5, 10, '#22c55e');
      px(ctx, cx - 5, 62, 7, 6, '#15803d');
      drawIsoPrism(ctx, cx, 18, 13, 7, 7, '#fef08a', '#eab308', '#ca8a04');
      px(ctx, cx - 4, 8, 8, 10, '#fef08a');
      px(ctx, cx - 2, 10, 4, 6, '#ffffff');
      ctx.strokeStyle = '#181425';
      ctx.strokeRect(cx - 7, 26, 14, 52);
      return { canvas, anchorX: cx, anchorY: 88 };
    }

    case 'gazebo': {
      const [canvas, ctx] = makeCanvas(128, 156);
      const cx = 64;
      drawIsoPrism(ctx, cx, 94, 48, 24, 8, '#cbd5e1', '#94a3b8', '#64748b');
      const pillarOffsets = [
        [-30, 0],
        [30, 0],
        [0, 14],
        [0, -14],
      ];
      for (const [ox, oy] of pillarOffsets) {
        px(ctx, cx + ox - 3, 56 + oy, 6, 42, '#f1f5f9');
        px(ctx, cx + ox + 1, 56 + oy, 2, 42, '#94a3b8');
      }
      // Steampunk copper & cyan fantasy dome
      for (let i = 0; i < 4; i++) {
        const w = 48 - i * 10;
        const h = 22 - i * 4.5;
        const y = 44 - i * 9;
        drawIsoPrism(
          ctx,
          cx,
          y,
          w,
          h,
          9,
          i % 2 === 0 ? '#b91c1c' : '#fef3c7',
          i % 2 === 0 ? '#7f1d1d' : '#d97706',
          i % 2 === 0 ? '#5c1414' : '#b45309'
        );
      }
      px(ctx, cx - 2, 6, 4, 12, '#facc15');
      px(ctx, cx - 4, 10, 8, 3, '#22d3ee');
      return { canvas, anchorX: cx, anchorY: 118 };
    }

    case 'portal_arch': {
      const [canvas, ctx] = makeCanvas(188, 218);
      const cx = 94;
      drawIsoPrism(ctx, cx, 130, 74, 35, 10, '#e2e8f0', '#94a3b8', '#64748b');
      // Obsidian + Gold towers
      px(ctx, cx - 56, 42, 22, 98, '#1e293b');
      px(ctx, cx - 40, 42, 6, 98, '#334155');
      px(ctx, cx + 34, 42, 22, 98, '#1e293b');
      px(ctx, cx + 50, 42, 6, 98, '#0f172a');
      // Gold trims
      px(ctx, cx - 56, 42, 22, 5, '#facc15');
      px(ctx, cx + 34, 42, 22, 5, '#facc15');
      px(ctx, cx - 56, 94, 22, 4, '#ca8a04');
      px(ctx, cx + 34, 94, 22, 4, '#ca8a04');

      // Glowing Cyan/Purple Arcane Nexus Core
      px(ctx, cx - 34, 48, 68, 88, '#3b0764');
      px(ctx, cx - 30, 52, 60, 80, '#6d28d9');
      px(ctx, cx - 24, 58, 48, 68, '#0891b2');
      px(ctx, cx - 18, 64, 36, 56, '#22d3ee');
      px(ctx, cx - 10, 72, 20, 40, '#a5f3fc');

      drawIsoPrism(ctx, cx, 32, 62, 23, 12, '#f8fafc', '#cbd5e1', '#94a3b8');
      drawIsoPrism(ctx, cx, 16, 32, 14, 14, '#fde047', '#eab308', '#ca8a04');
      px(ctx, cx - 3, 4, 6, 14, '#22d3ee');

      // Pixel M Logo Emblem Plaque (5 isometric diamonds teal -> lime)
      px(ctx, cx - 34, 70, 68, 28, '#0f172a');
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 34, 70, 68, 28);

      const mDiamonds: Array<[number, number, string]> = [
        [cx - 18, 84, '#1b8b82'],
        [cx - 9, 79, '#34c493'],
        [cx, 84, '#47cf86'],
        [cx + 9, 79, '#9bf075'],
        [cx + 18, 84, '#6bd868'],
      ];
      for (const [dx, dy, color] of mDiamonds) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 5);
        ctx.lineTo(dx + 9, dy);
        ctx.lineTo(dx, dy + 5);
        ctx.lineTo(dx - 9, dy);
        ctx.closePath();
        ctx.fill();
      }

      return { canvas, anchorX: cx, anchorY: 165 };
    }

    case 'colonnade_wing': {
      const [canvas, ctx] = makeCanvas(136, 148);
      const cx = 68;
      drawIsoPrism(ctx, cx, 84, 54, 24, 10, '#e2e8f0', '#cbd5e1', '#94a3b8');
      for (const ox of [-36, -12, 12, 36]) {
        px(ctx, cx + ox - 4, 34, 8, 56, '#f8fafc');
        px(ctx, cx + ox + 1, 34, 3, 56, '#cbd5e1');
      }
      drawIsoPrism(ctx, cx, 20, 56, 22, 10, '#4338ca', '#3730a3', '#312e81');
      px(ctx, cx - 44, 36, 88, 6, '#facc15');
      return { canvas, anchorX: cx, anchorY: 108 };
    }

    case 'station_canopy': {
      const [canvas, ctx] = makeCanvas(112, 104);
      const cx = 56;
      // Wooden support posts
      px(ctx, cx - 30, 38, 6, 42, '#6b4423');
      px(ctx, cx + 24, 38, 6, 42, '#4a2e16');
      px(ctx, cx - 2, 46, 6, 38, '#6b4423');
      // Cozy wooden bench underneath
      px(ctx, cx - 20, 62, 38, 7, '#b45309');
      px(ctx, cx - 20, 69, 38, 5, '#78350f');
      // Slanted express roof
      drawIsoPrism(ctx, cx, 18, 46, 20, 9, '#b91c1c', '#7f1d1d', '#5c1414');
      // Signboard
      px(ctx, cx - 24, 36, 48, 12, '#0f172a');
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 24, 36, 48, 12);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('EXPRESS', cx, 45);
      return { canvas, anchorX: cx, anchorY: 84 };
    }

    case 'nexus_crystal': {
      const [canvas, ctx] = makeCanvas(56, 68);
      const cx = 28;
      drawIsoPrism(ctx, cx, 36, 20, 10, 10, '#e2e8f0', '#94a3b8', '#475569');
      drawIsoPrism(ctx, cx, 32, 12, 6, 4, '#facc15', '#ca8a04', '#a16207');
      return { canvas, anchorX: cx, anchorY: 48 };
    }

    case 'bench': {
      // Unmistakable isometric wooden park bench with backrest & iron legs
      const [canvas, ctx] = makeCanvas(56, 48);
      const cx = 28;
      // Iron legs
      px(ctx, cx - 14, 26, 3, 10, '#1e293b');
      px(ctx, cx - 2, 32, 3, 10, '#1e293b');
      px(ctx, cx + 11, 24, 3, 10, '#1e293b');
      // Slatted wooden seat (aligned along iso X-axis)
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(cx - 16, 20);
      ctx.lineTo(cx + 4, 30);
      ctx.lineTo(cx + 16, 24);
      ctx.lineTo(cx - 4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#181425';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Seat front edge
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(cx - 16, 20);
      ctx.lineTo(cx + 4, 30);
      ctx.lineTo(cx + 4, 34);
      ctx.lineTo(cx - 16, 24);
      ctx.closePath();
      ctx.fill();
      // Slatted wooden backrest on top-right side
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(cx - 4, 6);
      ctx.lineTo(cx + 16, 16);
      ctx.lineTo(cx + 16, 24);
      ctx.lineTo(cx - 4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Backrest slat gap line
      ctx.strokeStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(cx - 3, 10);
      ctx.lineTo(cx + 15, 19);
      ctx.stroke();
      return { canvas, anchorX: cx, anchorY: 34 };
    }

    case 'crystal_cluster': {
      const [canvas, ctx] = makeCanvas(40, 48);
      const cx = 20;
      // Main tall crystal
      px(ctx, cx - 4, 10, 8, 26, '#a855f7');
      px(ctx, cx - 2, 12, 3, 22, '#e9d5ff');
      px(ctx, cx - 2, 6, 4, 5, '#d8b4fe');
      // Side crystals
      px(ctx, cx - 10, 20, 6, 16, '#06b6d4');
      px(ctx, cx - 8, 22, 2, 12, '#a5f3fc');
      px(ctx, cx + 4, 22, 6, 14, '#7e22ce');
      return { canvas, anchorX: cx, anchorY: 36 };
    }

    case 'lantern_post': {
      const [canvas, ctx] = makeCanvas(30, 64);
      const cx = 15;
      px(ctx, cx - 2, 16, 4, 40, '#334155');
      px(ctx, cx - 2, 16, 10, 3, '#475569');
      px(ctx, cx + 4, 19, 6, 8, '#fef08a');
      px(ctx, cx + 5, 21, 4, 4, '#ffffff');
      ctx.strokeStyle = '#0f172a';
      ctx.strokeRect(cx + 4, 19, 6, 8);
      return { canvas, anchorX: cx, anchorY: 54 };
    }

    case 'tree_pine': {
      const [canvas, ctx] = makeCanvas(72, 104);
      const cx = 36;
      px(ctx, cx - 5, 68, 10, 26, '#6b4423');
      px(ctx, cx + 1, 68, 4, 26, '#4a2e16');
      drawIsoPrism(ctx, cx, 50, 28, 14, 12, '#2e7d32', '#1b5e20', '#144518');
      drawIsoPrism(ctx, cx, 32, 22, 11, 12, '#388e3c', '#2e7d32', '#1b5e20');
      drawIsoPrism(ctx, cx, 16, 15, 8, 11, '#4caf50', '#388e3c', '#2e7d32');
      drawIsoPrism(ctx, cx, 4, 8, 4, 8, '#66bb6a', '#4caf50', '#388e3c');
      return { canvas, anchorX: cx, anchorY: 90 };
    }

    case 'tree_oak': {
      const [canvas, ctx] = makeCanvas(76, 96);
      const cx = 38;
      px(ctx, cx - 6, 56, 12, 30, '#784b2a');
      px(ctx, cx + 1, 56, 5, 30, '#4f301a');
      drawIsoPrism(ctx, cx, 26, 28, 14, 18, '#43a047', '#2e7d32', '#1b5e20');
      drawIsoPrism(ctx, cx - 10, 18, 16, 8, 12, '#66bb6a', '#43a047', '#2e7d32');
      drawIsoPrism(ctx, cx + 8, 22, 16, 8, 12, '#4caf50', '#388e3c', '#256029');
      return { canvas, anchorX: cx, anchorY: 82 };
    }

    case 'tree_sakura': {
      const [canvas, ctx] = makeCanvas(80, 98);
      const cx = 40;
      px(ctx, cx - 5, 56, 10, 30, '#5c3a2e');
      px(ctx, cx + 1, 56, 4, 30, '#3e251d');
      drawIsoPrism(ctx, cx, 26, 29, 14, 17, '#f472b6', '#db2777', '#9d174d');
      drawIsoPrism(ctx, cx - 10, 17, 17, 8, 12, '#f9a8d4', '#f472b6', '#db2777');
      drawIsoPrism(ctx, cx + 9, 21, 16, 8, 11, '#fbcfe8', '#f472b6', '#be185d');
      return { canvas, anchorX: cx, anchorY: 84 };
    }

    case 'torch': {
      const [canvas, ctx] = makeCanvas(24, 48);
      const cx = 12;
      px(ctx, cx - 2, 18, 4, 22, '#6b4423');
      px(ctx, cx - 3, 14, 6, 4, '#f59e0b');
      return { canvas, anchorX: cx, anchorY: 38 };
    }

    case 'bush': {
      const [canvas, ctx] = makeCanvas(44, 40);
      const cx = 22;
      drawIsoPrism(ctx, cx, 10, 16, 8, 10, '#34a853', '#23823d', '#185c2b');
      px(ctx, cx - 6, 14, 3, 3, '#f43f5e');
      px(ctx, cx + 4, 17, 3, 3, '#facc15');
      return { canvas, anchorX: cx, anchorY: 26 };
    }

    case 'tunnel_left':
    case 'tunnel_right': {
      const [canvas, ctx] = makeCanvas(84, 98);
      const cx = 42;
      drawIsoPrism(ctx, cx, 26, 34, 17, 32, '#64748b', '#475569', '#334155');
      px(ctx, cx - 14, 42, 28, 30, '#0f172a');
      px(ctx, cx - 10, 38, 20, 6, '#1e293b');
      px(ctx, cx - 18, 36, 36, 5, '#78350f');
      px(ctx, cx - 20, 26, 14, 5, '#22c55e');
      return { canvas, anchorX: cx, anchorY: 74 };
    }

    case 'rail_signal': {
      const [canvas, ctx] = makeCanvas(28, 56);
      const cx = 14;
      px(ctx, cx - 2, 16, 4, 32, '#475569');
      px(ctx, cx - 7, 10, 14, 12, '#1e293b');
      px(ctx, cx - 6, 11, 12, 10, '#334155');
      return { canvas, anchorX: cx, anchorY: 46 };
    }
  }
}

export class TileAtlas {
  private tiles = new Map<TileKind, SpriteAsset>();
  private props = new Map<PropKind, SpriteAsset>();

  getTile(kind: TileKind): SpriteAsset {
    let asset = this.tiles.get(kind);
    if (!asset) {
      asset = createTileSprite(kind);
      this.tiles.set(kind, asset);
    }
    return asset;
  }

  getProp(kind: PropKind): SpriteAsset {
    let asset = this.props.get(kind);
    if (!asset) {
      asset = createPropSprite(kind);
      this.props.set(kind, asset);
    }
    return asset;
  }
}
