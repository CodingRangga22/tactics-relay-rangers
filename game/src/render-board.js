// Board drawing: the screen layout, each terrain kind painted in code, units with HP pips and status badges.
import { tileAt } from './grid.js';
import { ACCENTS, INK, drawUnitSilhouette } from './unit-silhouettes.js';

export const LAYOUT = { W: 1280, H: 800, tile: 64, boardX: 20, boardY: 152, panelX: 872, panelW: 388 };
export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

export function tileToScreen(x, y) {
  return [LAYOUT.boardX + x * LAYOUT.tile, LAYOUT.boardY + y * LAYOUT.tile];
}

export function screenToTile(battle, px, py) {
  const x = Math.floor((px - LAYOUT.boardX) / LAYOUT.tile);
  const y = Math.floor((py - LAYOUT.boardY) / LAYOUT.tile);
  if (!battle || x < 0 || y < 0 || x >= battle.grid.w || y >= battle.grid.h) return null;
  return [x, y];
}

function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function blob(ctx, x, y, r, fill, stroke, lw = 2.5) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

const GRASS = ['#9fe27e', '#95da74'];

/** Paint one tile's terrain at screen (px, py). */
export function drawTerrainTile(ctx, id, gx, gy, px, py, time = 0) {
  const T = LAYOUT.tile;
  ctx.fillStyle = GRASS[(gx + gy) % 2];
  ctx.fillRect(px, py, T, T);
  const r = hash(gx, gy);
  if (id === 'grass') {
    ctx.strokeStyle = '#6fbf55';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const tx = px + 10 + hash(gx, gy, i) * 44;
      const ty = py + 14 + hash(gx, gy, i + 7) * 40;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 3, ty - 6);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + 3, ty - 6);
      ctx.stroke();
    }
  } else if (id === 'wall') {
    ctx.fillStyle = '#7fd06a';
    ctx.fillRect(px, py, T, T);
    ctx.beginPath();
    ctx.moveTo(px + 6, py + T - 6);
    ctx.lineTo(px + 10, py + 18);
    ctx.lineTo(px + 26, py + 6);
    ctx.lineTo(px + 48, py + 10);
    ctx.lineTo(px + T - 6, py + 30);
    ctx.lineTo(px + T - 8, py + T - 6);
    ctx.closePath();
    ctx.fillStyle = '#9aa6b8';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 14, py + 20);
    ctx.lineTo(px + 30, py + 14);
    ctx.lineTo(px + 46, py + 18);
    ctx.strokeStyle = '#d3dae5';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (id === 'cover') {
    for (const [ox, oy, rr] of [[18, 40, 14], [44, 40, 14], [31, 26, 16]]) blob(ctx, px + ox, py + oy, rr, '#3f9e4d', INK, 2.5);
    blob(ctx, px + 27, py + 22, 5, '#6cc46f');
    blob(ctx, px + 40 + r * 4, py + 36, 3, '#ff6b8a');
  } else if (id === 'high') {
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(px, py, T, T);
    ctx.fillStyle = '#f6dc8f';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + T - 14);
    ctx.lineTo(px + 20, py + 10);
    ctx.lineTo(px + 44, py + 10);
    ctx.lineTo(px + T - 6, py + T - 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b98a2e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#b98a2e';
    ctx.fillRect(px, py + T - 6, T, 6);
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 26);
    ctx.lineTo(px + 32, py + 18);
    ctx.lineTo(px + 38, py + 26);
    ctx.strokeStyle = '#8a6420';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (id === 'water') {
    ctx.fillStyle = '#5cc2f2';
    ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = '#e6f8ff';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i += 1) {
      const wy = py + 14 + i * 18;
      const off = ((time * 12 + i * 10 + r * 20) % 20) - 10;
      ctx.beginPath();
      ctx.moveTo(px + 10 + off * 0.3, wy);
      ctx.quadraticCurveTo(px + 20 + off * 0.3, wy - 6, px + 30 + off * 0.3, wy);
      ctx.quadraticCurveTo(px + 40 + off * 0.3, wy + 6, px + 50 + off * 0.3, wy);
      ctx.stroke();
    }
  } else if (id === 'fire') {
    ctx.fillStyle = '#d9a066';
    ctx.fillRect(px, py, T, T);
    for (const [ox, h, w] of [[20, 30, 11], [38, 38, 13], [50, 24, 9]]) {
      const fx = px + ox;
      const fy = py + T - 10;
      ctx.beginPath();
      ctx.moveTo(fx - w, fy);
      ctx.quadraticCurveTo(fx - w, fy - h * 0.6, fx, fy - h);
      ctx.quadraticCurveTo(fx + w, fy - h * 0.6, fx + w, fy);
      ctx.closePath();
      ctx.fillStyle = '#ff6a2b';
      ctx.fill();
      ctx.strokeStyle = '#b23a12';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.5, fy);
      ctx.quadraticCurveTo(fx - w * 0.4, fy - h * 0.4, fx, fy - h * 0.6);
      ctx.quadraticCurveTo(fx + w * 0.4, fy - h * 0.4, fx + w * 0.5, fy);
      ctx.fillStyle = '#ffd23d';
      ctx.fill();
    }
  } else if (id === 'ice') {
    ctx.fillStyle = '#d4f4ff';
    ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = '#8fd3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 20);
    ctx.lineTo(px + 28, py + 30);
    ctx.lineTo(px + 22, py + 52);
    ctx.moveTo(px + 28, py + 30);
    ctx.lineTo(px + 54, py + 24);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px + 38, py + 44);
    ctx.lineTo(px + 52, py + 38);
    ctx.stroke();
  } else if (id === 'mud') {
    ctx.fillStyle = '#a7774c';
    ctx.fillRect(px, py, T, T);
    for (let i = 0; i < 4; i += 1) blob(ctx, px + 12 + hash(gx, gy, i) * 40, py + 12 + hash(gx, gy, i + 3) * 40, 5 + hash(gx, gy, i + 9) * 4, '#7d5533');
    blob(ctx, px + 22, py + 24, 3, '#c99a6b');
  } else if (id === 'door') {
    ctx.fillStyle = '#c9b79a';
    ctx.fillRect(px, py, T, T);
    for (const ox of [4, T - 16]) {
      ctx.fillStyle = '#9aa6b8';
      ctx.fillRect(px + ox, py + 4, 12, T - 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + ox, py + 4, 12, T - 8);
    }
    ctx.fillStyle = '#c47a3a';
    ctx.fillRect(px + 16, py + 14, T - 32, T - 28);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 16, py + 14, T - 32, T - 28);
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 14);
    ctx.lineTo(px + T - 16, py + T - 14);
    ctx.stroke();
  } else if (id === 'glade') {
    ctx.fillStyle = '#7fe8b0';
    ctx.fillRect(px, py, T, T);
    for (let i = 0; i < 4; i += 1) {
      const fx = px + 12 + hash(gx, gy, i) * 40;
      const fy = py + 12 + hash(gx, gy, i + 5) * 40;
      for (let p = 0; p < 4; p += 1) blob(ctx, fx + Math.cos(p * 1.57) * 4, fy + Math.sin(p * 1.57) * 4, 3.5, i % 2 ? '#ffffff' : '#ff9ec4');
      blob(ctx, fx, fy, 2.5, '#ffd23d');
    }
    ctx.strokeStyle = '#2fbf71';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + T - 14, py + 8);
    ctx.lineTo(px + T - 14, py + 20);
    ctx.moveTo(px + T - 20, py + 14);
    ctx.lineTo(px + T - 8, py + 14);
    ctx.stroke();
  }
}

/** The whole board: terrain, the hold zone, grid lines and the frame. */
export function drawBoard(ctx, battle, time = 0) {
  const { tile: T } = LAYOUT;
  const g = battle.grid;
  for (let y = 0; y < g.h; y += 1) {
    for (let x = 0; x < g.w; x += 1) {
      const [px, py] = tileToScreen(x, y);
      drawTerrainTile(ctx, tileAt(g, x, y), x, y, px, py, time);
    }
  }
  const zone = battle.mission.objective.zone;
  if (zone) {
    for (const [x, y] of zone) {
      const [px, py] = tileToScreen(x, y);
      ctx.fillStyle = 'rgba(255, 210, 61, 0.35)';
      ctx.fillRect(px, py, T, T);
      ctx.strokeStyle = '#d99a00';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(px + 3, py + 3, T - 6, T - 6);
      ctx.setLineDash([]);
    }
    const [zx, zy] = tileToScreen(zone[0][0], zone[0][1]);
    drawWindmill(ctx, zx + T, zy + T);
  }
  const route = battle.mission.objective.route;
  if (route) {
    // The cart's road: a sandy track with dashes ahead of the cart, EXIT at its end.
    for (const [x, y] of route) {
      const [px, py] = tileToScreen(x, y);
      ctx.fillStyle = 'rgba(214, 170, 110, 0.55)';
      ctx.fillRect(px, py + 16, T, T - 32);
    }
    ctx.strokeStyle = 'rgba(120, 80, 40, 0.7)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    const ahead = route.slice(battle.cartStep ?? 0);
    ahead.forEach(([x, y], i) => {
      const [px, py] = tileToScreen(x, y);
      if (i === 0) ctx.moveTo(px + T / 2, py + T / 2);
      else ctx.lineTo(px + T / 2, py + T / 2);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const exit = battle.mission.objective.exit ?? route?.[route.length - 1];
  if (exit) {
    const [px, py] = tileToScreen(exit[0], exit[1]);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(px + 4, py + 4, T - 8, T - 8);
    ctx.font = `900 16px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', px + T / 2, py + T / 2 + 6);
  }
  ctx.strokeStyle = 'rgba(27,42,58,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= g.w; x += 1) {
    ctx.moveTo(LAYOUT.boardX + x * T + 0.5, LAYOUT.boardY);
    ctx.lineTo(LAYOUT.boardX + x * T + 0.5, LAYOUT.boardY + g.h * T);
  }
  for (let y = 0; y <= g.h; y += 1) {
    ctx.moveTo(LAYOUT.boardX, LAYOUT.boardY + y * T + 0.5);
    ctx.lineTo(LAYOUT.boardX + g.w * T, LAYOUT.boardY + y * T + 0.5);
  }
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(LAYOUT.boardX - 2, LAYOUT.boardY - 2, g.w * T + 4, g.h * T + 4);
}

function drawWindmill(ctx, cx, cy) {
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + 22);
  ctx.lineTo(cx - 9, cy - 16);
  ctx.lineTo(cx + 9, cy - 16);
  ctx.lineTo(cx + 14, cy + 22);
  ctx.closePath();
  ctx.fillStyle = '#fff3d6';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = i * (Math.PI / 2) + 0.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + Math.cos(a) * 30, cy - 14 + Math.sin(a) * 30);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff5d8f';
    ctx.stroke();
  }
  ctx.restore();
}

/** The hold zone's outline and label, drawn above the range overlays so it always reads. */
export function drawZoneOutline(ctx, battle) {
  const zone = battle.mission.objective.zone;
  if (!zone) return;
  const T = LAYOUT.tile;
  const xs = zone.map(([x]) => x);
  const ys = zone.map(([, y]) => y);
  const [px, py] = tileToScreen(Math.min(...xs), Math.min(...ys));
  const w = (Math.max(...xs) - Math.min(...xs) + 1) * T;
  const h = (Math.max(...ys) - Math.min(...ys) + 1) * T;
  ctx.save();
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.strokeRect(px + 2, py + 2, w - 4, h - 4);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffd23d';
  ctx.setLineDash([14, 8]);
  ctx.strokeRect(px + 2, py + 2, w - 4, h - 4);
  ctx.restore();
}

/** One unit with its HP pips and status badges. `pos` overrides the tile position (for move animation). */
export function drawUnit(ctx, unit, opts = {}) {
  const T = LAYOUT.tile;
  const [px, py] = opts.pos ?? tileToScreen(unit.x, unit.y);
  const cx = px + T / 2;
  const cy = py + T / 2 + 6;
  if (opts.active) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 30, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 220, 60, 0.85)';
    ctx.fill();
  }
  drawUnitSilhouette(ctx, unit.kind, unit.team, cx, cy - (opts.lift ?? 0), T * (unit.boss ? 1.05 : 0.88), { faded: opts.faded });
  // HP bar: a wide, high-contrast bar along the tile's foot.
  const bw = 56;
  const bx = cx - bw / 2;
  const by = py + T - 11;
  ctx.fillStyle = INK;
  ctx.fillRect(bx - 3, by - 3, bw + 6, 13);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx, by, bw, 7);
  ctx.fillStyle = unit.team === 'enemy' ? '#ff4b3a' : unit.hp / unit.maxHp > 0.35 ? '#2fd06e' : '#ffb020';
  ctx.fillRect(bx, by, Math.max(0, (bw * unit.hp) / unit.maxHp), 7);
  if (unit.status.cover) drawBadge(ctx, px + 6, py + 4, '#2a6df4', 'shield');
  if (unit.status.pinned) drawBadge(ctx, px + T - 20, py + 4, '#9b6bff', 'pin');
  if (unit.status.marked) drawBadge(ctx, px + T - 20, py + 20, '#ff3d7a', 'mark');
}

function drawBadge(ctx, x, y, color, icon) {
  ctx.beginPath();
  ctx.arc(x + 7, y + 7, 9, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(icon === 'shield' ? 'C' : icon === 'pin' ? 'P' : 'M', x + 7, y + 11);
}

/** Draw every living unit (sorted by row so lower units overlap upper ones). */
export function drawUnits(ctx, battle, positionOf, activeId) {
  const units = battle.units.filter((u) => u.alive).sort((a, b) => a.y - b.y || a.x - b.x);
  for (const u of units) drawUnit(ctx, u, { pos: positionOf ? positionOf(u) : null, active: u.id === activeId });
}

export { ACCENTS };
