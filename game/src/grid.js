// The battle grid: terrain per tile from a map of strings, bounds, distances, ranges and line of sight.
import { terrainForChar, terrainInfo } from './terrain.js';

export const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Build a grid from rows of map characters (see terrain.js for the legend). */
export function createGrid(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const tiles = [];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) tiles.push(terrainForChar(rows[y][x]));
  return { w, h, tiles };
}

export function inBounds(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.w && y < grid.h;
}

export function tileAt(grid, x, y) {
  return inBounds(grid, x, y) ? grid.tiles[y * grid.w + x] : 'wall';
}

export function setTile(grid, x, y, id) {
  if (inBounds(grid, x, y)) grid.tiles[y * grid.w + x] = id;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/** Every in-bounds tile whose Manhattan distance from (x, y) lies in [min, max]. */
export function tilesInRange(grid, x, y, min, max) {
  const out = [];
  for (let dy = -max; dy <= max; dy += 1) {
    for (let dx = -max; dx <= max; dx += 1) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < min || d > max) continue;
      if (inBounds(grid, x + dx, y + dy)) out.push([x + dx, y + dy]);
    }
  }
  return out;
}

/** True when no rock stands on the straight line between two tile centres (ends excluded). */
export function lineOfSight(grid, ax, ay, bx, by) {
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const y = Math.round(ay + (by - ay) * t);
    if ((x === ax && y === ay) || (x === bx && y === by)) continue;
    if (terrainInfo(tileAt(grid, x, y)).blocksSight) return false;
  }
  return true;
}

/** The unit direction from a to b along the main axis (for pushes and lunges). */
export function directionFrom(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.abs(dx) >= Math.abs(dy)) return [Math.sign(dx), 0];
  return [0, Math.sign(dy)];
}
