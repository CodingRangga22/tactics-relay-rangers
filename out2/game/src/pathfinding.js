// Movement: reachable tiles by move cost (Dijkstra), with ice that slides you on, mud that stops you and foes that block.
import { DIRS, inBounds, tileAt } from './grid.js';
import { moveCost, terrainInfo } from './terrain.js';
import { unitAt } from './units.js';

const key = (x, y) => `${x},${y}`;

function blockedFor(battle, unit, x, y) {
  if (!inBounds(battle.grid, x, y)) return true;
  if (terrainInfo(tileAt(battle.grid, x, y)).blocks) return true;
  const other = unitAt(battle, x, y);
  return other !== null && other !== unit && other.team !== unit.team;
}

/** Where a unit entering ice at (x, y) heading (dx, dy) comes to rest, with the tiles it slides over. */
export function slideFrom(battle, unit, x, y, dx, dy) {
  const trail = [];
  while (terrainInfo(tileAt(battle.grid, x, y)).slide) {
    const nx = x + dx;
    const ny = y + dy;
    if (blockedFor(battle, unit, nx, ny) || unitAt(battle, nx, ny)) break;
    x = nx;
    y = ny;
    trail.push([x, y]);
  }
  return { x, y, trail };
}

/**
 * Every tile `unit` can end its move on with `points` movement: a Map from "x,y" to {x, y, cost, path}.
 * Allies can be passed through but not stopped on; enemies block. The start tile is included (cost 0).
 */
export function reachableTiles(battle, unit, points) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] };
  best.set(key(unit.x, unit.y), start);
  const open = [start];
  while (open.length > 0) {
    let bi = 0;
    for (let i = 1; i < open.length; i += 1) if (open[i].cost < open[bi].cost) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur.stopped) continue;
    for (const [dx, dy] of DIRS) {
      let nx = cur.x + dx;
      let ny = cur.y + dy;
      if (blockedFor(battle, unit, nx, ny)) continue;
      const cost = cur.cost + moveCost(tileAt(battle.grid, nx, ny));
      if (cost > points) continue;
      let path = [...cur.path, [nx, ny]];
      if (terrainInfo(tileAt(battle.grid, nx, ny)).slide) {
        const slid = slideFrom(battle, unit, nx, ny, dx, dy);
        nx = slid.x;
        ny = slid.y;
        path = path.concat(slid.trail);
      }
      const k = key(nx, ny);
      const prev = best.get(k);
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path, stopped: terrainInfo(tileAt(battle.grid, nx, ny)).stop === true };
      best.set(k, node);
      open.push(node);
    }
  }
  // Allies may pass through each other but never share a tile.
  for (const [k, node] of best) {
    const other = unitAt(battle, node.x, node.y);
    if (other && other !== unit) best.delete(k);
  }
  return best;
}

/** Move-cost distance from a unit to every tile, ignoring its move limit (used by the AI to close in). */
export function distanceField(battle, unit) {
  return reachableTiles(battle, unit, 999);
}

export function tileKey(x, y) {
  return key(x, y);
}
