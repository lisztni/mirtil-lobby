export const TILE_W = 64;
export const TILE_H = 32;
export const ELEVATION_PX = 16;

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface WorldPoint {
  x: number;
  y: number;
}

/**
 * Converts isometric world tile coordinates (wx, wy, wz) into screen pixel coordinates.
 */
export function worldToScreen(
  wx: number,
  wy: number,
  wz: number,
  camX: number,
  camY: number,
  zoom: number,
  viewW: number,
  viewH: number
): ScreenPoint {
  const relX = wx - camX;
  const relY = wy - camY;
  const isoX = (relX - relY) * (TILE_W * 0.5);
  const isoY = (relX + relY) * (TILE_H * 0.5) - wz * ELEVATION_PX;
  return {
    x: viewW * 0.5 + isoX * zoom,
    y: viewH * 0.5 + isoY * zoom,
  };
}

/**
 * Converts screen pixel coordinates back to ground-plane (wz = 0) world coordinates.
 */
export function screenToWorld(
  sx: number,
  sy: number,
  camX: number,
  camY: number,
  zoom: number,
  viewW: number,
  viewH: number
): WorldPoint {
  const isoX = (sx - viewW * 0.5) / zoom;
  const isoY = (sy - viewH * 0.5) / zoom;
  const halfW = TILE_W * 0.5;
  const halfH = TILE_H * 0.5;
  const relX = (isoX / halfW + isoY / halfH) * 0.5;
  const relY = (isoY / halfH - isoX / halfW) * 0.5;
  return {
    x: camX + relX,
    y: camY + relY,
  };
}

export function depthKey(wx: number, wy: number, bias = 0): number {
  return wx + wy + bias;
}
