// Board drawing: the screen layout, each terrain kind painted in code, units with HP pips and status badges.
import { tileAt } from './grid.js';
import { ACCENTS, INK, drawUnitSilhouette } from './unit-silhouettes.js';

export const LAYOUT = { W: 1280, H: 800, tile: 67, boardX: 44, boardY: 131, panelX: 966, panelW: 304 };
export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

/** Diorama height per terrain, in pixels a tile's top is raised: hills one level, rock cliffs two, shallows sunk. */
const LIFT = { high: 14, wall: 28, water: -6 };
let liftGrid = null;

/** The grid whose heights tileToScreen follows (set by drawBoard each frame; drawing only, rules never see it). */
export function setLiftGrid(grid) {
  liftGrid = grid;
}

export function tileLift(x, y) {
  return liftGrid ? LIFT[tileAt(liftGrid, x, y)] ?? 0 : 0;
}

/** Top-left of a tile's top face on screen (raised or sunk by its height). */
export function tileToScreen(x, y) {
  return [LAYOUT.boardX + x * LAYOUT.tile, LAYOUT.boardY + y * LAYOUT.tile - tileLift(x, y)];
}

export function screenToTile(battle, px, py) {
  const x = Math.floor((px - LAYOUT.boardX) / LAYOUT.tile);
  let y = Math.floor((py - LAYOUT.boardY) / LAYOUT.tile);
  if (!battle) return null;
  // A raised tile's top reaches into the row above: prefer it when the pointer is on that top.
  if (y + 1 < battle.grid.h && py >= tileToScreen(x, y + 1)[1]) y += 1;
  if (x < 0 || y < 0 || x >= battle.grid.w || y >= battle.grid.h) return null;
  return [x, y];
}

/** A soft contact shadow (light comes from the top-left, so it leans a little right). */
function softShadow(ctx, x, y, rx, ry) {
  const g = ctx.createRadialGradient(x + 4, y, 1, x + 4, y, rx);
  g.addColorStop(0, 'rgba(20, 40, 30, 0.32)');
  g.addColorStop(1, 'rgba(20, 40, 30, 0)');
  ctx.save();
  ctx.translate(x + 4, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-(x + 4), -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x + 4, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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

/** Paint one tile's terrain at screen (px, py), at the board's tile size (the art is drawn on a 64 px grid). */
export function drawTerrainTile(ctx, id, gx, gy, px, py, time = 0) {
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(LAYOUT.tile / 64, LAYOUT.tile / 64);
  paintTile(ctx, id, gx, gy, 0, 0, time);
  ctx.restore();
}

function paintTile(ctx, id, gx, gy, px, py, time) {
  const T = 64;
  ctx.fillStyle = GRASS[(gx + gy) % 2];
  ctx.fillRect(px, py, T, T);
  const r = hash(gx, gy);
  // Painted ground: a per-tile tone shift, soft speckle noise and a slightly darker lower edge.
  ctx.fillStyle = r > 0.5 ? `rgba(255, 245, 190, ${(r - 0.5) * 0.22})` : `rgba(40, 110, 40, ${(0.5 - r) * 0.16})`;
  ctx.fillRect(px, py, T, T);
  for (let i = 0; i < 14; i += 1) {
    const nx = hash(gx, gy, 20 + i);
    const ny = hash(gx, gy, 40 + i);
    ctx.fillStyle = i % 2 ? 'rgba(255, 255, 220, 0.16)' : 'rgba(30, 90, 30, 0.12)';
    ctx.fillRect(px + nx * 60, py + ny * 60, 3, 3);
  }
  ctx.fillStyle = 'rgba(40, 100, 40, 0.12)';
  ctx.fillRect(px, py + T - 5, T, 5);
  ctx.fillRect(px + T - 4, py, 4, T - 5);
  if (id === 'grass') {
    if (r > 0.78) {
      // A few tiny flowers, scattered by the seed.
      for (let i = 0; i < 3; i += 1) {
        const fx = px + 12 + hash(gx, gy, 60 + i) * 40;
        const fy = py + 12 + hash(gx, gy, 70 + i) * 40;
        ctx.fillStyle = i === 1 ? '#fff6a8' : '#ffffff';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2b13a';
        ctx.fillRect(fx - 0.8, fy - 0.8, 1.6, 1.6);
      }
    }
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
    softShadow(ctx, px + 36, py + T - 6, 28, 7);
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
    // A lit facet facing the sun (top-left) and a dark facet on the far side.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#dde3ec';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 36, py);
    ctx.lineTo(px + 30, py + 30);
    ctx.lineTo(px + 16, py + T);
    ctx.lineTo(px, py + T);
    ctx.fill();
    ctx.fillStyle = '#5c6779';
    ctx.beginPath();
    ctx.moveTo(px + 44, py + 18);
    ctx.lineTo(px + T, py + 24);
    ctx.lineTo(px + T, py + T);
    ctx.lineTo(px + 34, py + T);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(px + 6, py + T - 6);
    ctx.lineTo(px + 10, py + 18);
    ctx.lineTo(px + 26, py + 6);
    ctx.lineTo(px + 48, py + 10);
    ctx.lineTo(px + T - 6, py + 30);
    ctx.lineTo(px + T - 8, py + T - 6);
    ctx.closePath();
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
    softShadow(ctx, px + 40, py + 56, 30, 9);
    // Two-tone canopy: shaded body, then a sunlit cap toward the top-left of each clump.
    for (const [ox, oy, rr] of [[18, 40, 14], [44, 40, 14], [31, 26, 16]]) blob(ctx, px + ox, py + oy, rr, '#2f8541', INK, 2.5);
    for (const [ox, oy, rr] of [[18, 40, 14], [44, 40, 14], [31, 26, 16]]) blob(ctx, px + ox - rr * 0.22, py + oy - rr * 0.25, rr * 0.68, '#58b85c');
    blob(ctx, px + 25, py + 19, 5, '#9be08a');
    blob(ctx, px + 40 + r * 4, py + 36, 3, '#ff6b8a');
  } else if (id === 'high') {
    // A raised earthy plateau: warm ochre top, a thin grass rim, a "^" marker; its height is the block's front face.
    const hg = ctx.createLinearGradient(px, py, px + T, py + T);
    hg.addColorStop(0, '#f7d38a');
    hg.addColorStop(1, '#d9a04e');
    ctx.fillStyle = hg;
    ctx.fillRect(px, py, T, T);
    ctx.fillStyle = 'rgba(255, 240, 200, 0.12)';
    ctx.fillRect(px + 6, py + 10, T - 12, T - 18);
    ctx.fillStyle = '#6cbf4a';
    ctx.fillRect(px, py, T, 5);
    ctx.fillStyle = '#8fd65e';
    ctx.fillRect(px, py, T, 2);
    ctx.beginPath();
    ctx.moveTo(px + 22, py + 42);
    ctx.lineTo(px + 32, py + 28);
    ctx.lineTo(px + 42, py + 42);
    ctx.strokeStyle = '#9a6a2a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else if (id === 'water') {
    const wg = ctx.createLinearGradient(px, py, px, py + T);
    wg.addColorStop(0, '#79d2f7');
    wg.addColorStop(1, '#4ab3ea');
    ctx.fillStyle = wg;
    ctx.fillRect(px, py, T, T);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 2; i += 1) {
      const sx = px + 8 + hash(gx, gy, 80 + i) * 36;
      const sy = py + 8 + hash(gx, gy, 90 + i) * 48;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 12, sy - 2);
      ctx.stroke();
    }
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
  setLiftGrid(g);
  drawDiorama(ctx, g, time);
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
}

/** Behind the diorama: a bright sky gradient, soft clouds and two bands of distant hills. */
export function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, LAYOUT.H);
  sky.addColorStop(0, '#8fd3ff');
  sky.addColorStop(0.55, '#d8f1ff');
  sky.addColorStop(1, '#f3fbff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  // A warm, low late-afternoon sun at the top-left: the light every shadow on the board falls away from.
  const sun = ctx.createRadialGradient(30, 40, 10, 30, 40, 520);
  sun.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  sun.addColorStop(0.35, 'rgba(255, 214, 140, 0.45)');
  sun.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  // Distant soft hills, hazier the farther they are.
  for (const [color, base, amp, step] of [['#cfe9d8', 470, 110, 210], ['#b9e3c6', 560, 90, 170], ['#94d4a6', 660, 70, 120]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, LAYOUT.H);
    for (let x = 0; x <= LAYOUT.W; x += step / 4) ctx.lineTo(x, base - Math.abs(Math.sin(x / step)) * amp);
    ctx.lineTo(LAYOUT.W, LAYOUT.H);
    ctx.closePath();
    ctx.fill();
  }
  // Three soft clouds where the sky shows: beside the turn bar, and in the gutters left and right of the board.
  for (const [cx, cy, s] of [[905, 92, 1], [1180, 752, 0.9], [1050, 772, 0.6]]) {
    ctx.fillStyle = 'rgba(160, 190, 215, 0.35)';
    for (const [ox, oy, r] of [[-22, 6, 15], [0, 2, 20], [22, 6, 14]]) blob(ctx, cx + ox * s + 3, cy + oy * s + 4, r * s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    for (const [ox, oy, r] of [[-22, 6, 15], [0, 0, 20], [22, 6, 14]]) blob(ctx, cx + ox * s, cy + oy * s, r * s);
  }
}

const SIDE = { high: ['#8a5a2b', '#62401c'], wall: ['#7b8597', '#5d6677'], grass: ['#7cc25d', '#5fa344'] };

/**
 * The board as a diorama: a raised slab under the grid, every tile a block with a visible front face, hills one
 * level up, rock cliffs two (taller, darker side, soft shadow), shallows sunk with a bright rim and waterfalls
 * where they spill over the front edge. Rows are painted back to front so nearer blocks overlap farther ones.
 */
function drawDiorama(ctx, g, time) {
  const T = LAYOUT.tile;
  const bx = LAYOUT.boardX;
  const by = LAYOUT.boardY;
  const w = g.w * T;
  const h = g.h * T;
  // The board is an island block: a soft shadow thrown to the lower right (the sun is top-left), a shaded right side
  // face and a front face of layered strata, grass lip, earth, darker earth, rock (the relay plan ribbon sits on it).
  const side = 16;
  const shadow = ctx.createRadialGradient(bx + w / 2 + 30, by + h + 30, 40, bx + w / 2 + 30, by + h + 30, w / 2 + 60);
  shadow.addColorStop(0, 'rgba(30, 50, 80, 0.30)');
  shadow.addColorStop(1, 'rgba(30, 50, 80, 0)');
  ctx.save();
  ctx.translate(0, by + h + 30);
  ctx.scale(1, 0.12);
  ctx.translate(0, -(by + h + 30));
  ctx.fillStyle = shadow;
  ctx.fillRect(bx - 80, by + h + 30 - (w / 2 + 60), w + 200, w + 120);
  ctx.restore();
  ctx.fillStyle = 'rgba(30, 50, 80, 0.22)';
  ctx.fillRect(bx + w + 2 + side, by + 20, 10, h + 24);
  const strata = [[0, 6, '#5fa344', '#4d8a37'], [6, 13, '#a36d3c', '#80542c'], [13, 21, '#80522c', '#623e20'], [21, 30, '#5c4a42', '#463831']];
  for (const [t0, t1, front, back] of strata) {
    ctx.fillStyle = front;
    ctx.fillRect(bx - 2, by + h + t0, w + 4, t1 - t0);
    // The right side face, in shade: the same bands, skewed back.
    ctx.fillStyle = back;
    ctx.beginPath();
    ctx.moveTo(bx + w + 2, by - 2 + (t0 ? h + 2 + t0 : 0));
    ctx.lineTo(bx + w + 2 + side, by - 2 + side + (t0 ? h + 2 + t0 : 0));
    ctx.lineTo(bx + w + 2 + side, by + h + t1 + side);
    ctx.lineTo(bx + w + 2, by + h + t1);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 30; i += 1) {
    ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.12)' : 'rgba(30,20,10,0.18)';
    ctx.fillRect(bx + hash(i, 1) * w, by + h + 8 + hash(i, 2) * 20, 9, 3);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - 2, by - 2);
  ctx.lineTo(bx + w + 2, by - 2);
  ctx.lineTo(bx + w + 2 + side, by - 2 + side);
  ctx.lineTo(bx + w + 2 + side, by + h + 30 + side);
  ctx.lineTo(bx + w + 2, by + h + 30);
  ctx.lineTo(bx - 2, by + h + 30);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx + w + 2, by - 2);
  ctx.lineTo(bx + w + 2, by + h + 30);
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let y = 0; y < g.h; y += 1) {
    // Pass 1: flat and sunk tiles of this row; pass 2: raised blocks (with their faces and shadows) on top.
    for (const raised of [false, true]) {
      for (let x = 0; x < g.w; x += 1) {
        const id = tileAt(g, x, y);
        const lift = LIFT[id] ?? 0;
        if ((lift > 0) !== raised) continue;
        const [px, py] = tileToScreen(x, y);
        if (lift < 0) {
          ctx.fillStyle = '#d8c083';
          ctx.fillRect(px, py + lift, T, -lift);
        }
        drawTerrainTile(ctx, id, x, y, px, py, time);
        if (lift < 0) drawShore(ctx, g, x, y, px, py);
        if (lift > 0) {
          const [face, edge] = SIDE[id] ?? SIDE.grass;
          ctx.fillStyle = face;
          ctx.fillRect(px, py + T, T, lift);
          ctx.fillStyle = edge;
          ctx.fillRect(px, py + T + lift - 3, T, 3);
          ctx.strokeStyle = 'rgba(27,42,58,0.55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 1, py + 1, T - 2, T + lift - 2);
        } else if (lift < 0) {
          if (y === g.h - 1) drawWaterfall(ctx, px, by + h, time);
        } else {
          ctx.strokeStyle = 'rgba(27,42,58,0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
        }
      }
      if (!raised && y > 0) {
        // Soft shadows cast by the raised blocks of the row behind onto this row.
        for (let x = 0; x < g.w; x += 1) {
          const lift = LIFT[tileAt(g, x, y - 1)] ?? 0;
          if (lift <= 0) continue;
          const ao = ctx.createLinearGradient(0, by + y * T, 0, by + y * T + lift + 10);
          ao.addColorStop(0, 'rgba(27, 42, 58, 0.30)');
          ao.addColorStop(1, 'rgba(27, 42, 58, 0)');
          ctx.fillStyle = ao;
          ctx.fillRect(bx + x * T + 4, by + y * T, T, lift + 10);
        }
      }
      if (!raised) {
        // Soft ambient occlusion where flat ground meets the side of a hill or cliff block in this row.
        for (let x = 0; x < g.w; x += 1) {
          if ((LIFT[tileAt(g, x, y)] ?? 0) !== 0) continue;
          for (const dir of [-1, 1]) {
            if (x + dir < 0 || x + dir >= g.w || (LIFT[tileAt(g, x + dir, y)] ?? 0) <= 0) continue;
            const ex = bx + (dir < 0 ? x : x + 1) * T;
            const ao = ctx.createLinearGradient(ex, 0, ex - dir * 16, 0);
            ao.addColorStop(0, `rgba(27, 42, 58, ${dir < 0 ? 0.30 : 0.16})`);
            ao.addColorStop(1, 'rgba(27, 42, 58, 0)');
            ctx.fillStyle = ao;
            ctx.fillRect(Math.min(ex, ex - dir * 16), by + y * T, 16, T);
          }
        }
      }
    }
  }
  // Warm late-afternoon light from the top-left, and a gentle vignette on the board's edges.
  const light = ctx.createLinearGradient(bx, by, bx + w, by + h);
  light.addColorStop(0, 'rgba(255, 214, 140, 0.16)');
  light.addColorStop(0.55, 'rgba(255, 214, 140, 0)');
  light.addColorStop(1, 'rgba(70, 50, 110, 0.10)');
  ctx.fillStyle = light;
  ctx.fillRect(bx, by - 30, w, h + 30);
  const vig = ctx.createRadialGradient(bx + w / 2, by + h / 2, h * 0.45, bx + w / 2, by + h / 2, w * 0.62);
  vig.addColorStop(0, 'rgba(40, 30, 60, 0)');
  vig.addColorStop(1, 'rgba(40, 30, 60, 0.16)');
  ctx.fillStyle = vig;
  ctx.fillRect(bx, by - 30, w, h + 30);
}

/** Where shallows meet land: a thin sand rim and a light foam line just inside the water, rounded at the corners. */
function drawShore(ctx, g, x, y, px, py) {
  const T = LAYOUT.tile;
  const wet = (id) => id === 'water' || id === 'ice';
  const open = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => {
    const nx = x + dx;
    const ny = y + dy;
    return nx >= 0 && ny >= 0 && nx < g.w && ny < g.h && !wet(tileAt(g, nx, ny));
  });
  const sides = [[px, py, px + T, py], [px + T, py, px + T, py + T], [px + T, py + T, px, py + T], [px, py + T, px, py]];
  const inset = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  ctx.save();
  ctx.lineCap = 'round';
  sides.forEach(([x0, y0, x1, y1], i) => {
    if (!open[i]) return;
    const [ix, iy] = inset[i];
    ctx.strokeStyle = '#e8d49a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x0 + ix * 3, y0 + iy * 3);
    ctx.lineTo(x1 + ix * 3, y1 + iy * 3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const wob = (t) => Math.sin(t * 0.35 + x * 2 + y) * 1.5;
    for (let t = 0; t <= 8; t += 1) {
      const fx = x0 + ((x1 - x0) * t) / 8 + ix * (8 + wob(t));
      const fy = y0 + ((y1 - y0) * t) / 8 + iy * (8 + wob(t));
      if (t === 0) ctx.moveTo(fx, fy);
      else ctx.lineTo(fx, fy);
    }
    ctx.stroke();
  });
  ctx.restore();
}

/** Shallows spilling over the slab's front edge. */
function drawWaterfall(ctx, px, top, time) {
  const T = LAYOUT.tile;
  ctx.fillStyle = '#5cc2f2';
  ctx.fillRect(px + 6, top, T - 12, 30);
  ctx.strokeStyle = '#e6f8ff';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i += 1) {
    const x = px + 12 + i * 13;
    const off = (time * 40 + i * 7) % 12;
    ctx.beginPath();
    ctx.moveTo(x, top + off);
    ctx.lineTo(x, top + off + 12);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 4; i += 1) blob(ctx, px + 10 + i * 15, top + 30, 5);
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
/** Unit figure scale: head to feet is 48k px, so 1.2 gives 57.6 px (87% of a 66 px tile) plus the outline; the boss stands 1.5x. */
export const UNIT_SCALE = { normal: 1.2, boss: 1.8 };

/** Where a unit's feet stand inside its tile: the lower third (feet line at 80% of the tile). */
const FEET_AT = 0.89;

/** Draw a unit figure standing on its tile (ring under the feet, head may overlap the tile behind). */
export function drawUnit(ctx, unit, opts = {}) {
  const T = LAYOUT.tile;
  const [px, py] = opts.pos ?? tileToScreen(unit.x, unit.y);
  const k = unit.boss ? UNIT_SCALE.boss : UNIT_SCALE.normal;
  const cx = px + T / 2;
  const cy = py + T * FEET_AT - 16 * k;
  softShadow(ctx, cx + 3, cy + 19 * k, 36 * k, 13 * k);
  if (opts.active) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 18 * k, 31 * k, 13 * k, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 220, 60, 0.9)';
    ctx.fill();
  }
  drawUnitSilhouette(ctx, unit.kind, unit.team, cx, cy - (opts.lift ?? 0), 64 * k, { faded: opts.faded });
}

/**
 * The HP bar (34 x 6) with its number, just above the unit's head, drawn in a top layer after every figure.
 * It sits below the feet of the unit in the row behind, and the number sits left of that unit's legs,
 * so it never hides another figure's body.
 */
export function drawUnitHud(ctx, unit, pos) {
  const T = LAYOUT.tile;
  const [px, py] = pos ?? tileToScreen(unit.x, unit.y);
  const cx = px + T / 2;
  const bw = 34;
  const bx = cx - bw / 2 + 2;
  const by = py - (unit.boss ? 62 : 2);
  ctx.fillStyle = INK;
  ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, 9);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx, by, bw, 6);
  ctx.fillStyle = unit.team === 'enemy' ? '#ff4b3a' : unit.hp / unit.maxHp > 0.35 ? '#2fd06e' : '#ffb020';
  ctx.fillRect(bx, by, Math.max(0, (bw * unit.hp) / unit.maxHp), 6);
  ctx.font = `900 12px ${FONT}`;
  const label = String(unit.hp);
  const lw = Math.max(18, ctx.measureText(label).width + 8);
  ctx.beginPath();
  ctx.roundRect(bx - lw - 1, by - 3.5, lw, 13, 6);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, bx - lw / 2 - 1, by + 7);
  statusesOf(unit).forEach((id, i) => drawStatusIcon(ctx, px + 1, py + 14 + i * 17, id));
}

/** Screen y just above a unit's HP bar: floating numbers sit there, never over the figure. */
export function aboveHpBar(unit) {
  const [, py] = tileToScreen(unit.x, unit.y);
  return py - (unit.boss ? 70 : 10);
}

/** The status effects a unit carries now, in a fixed order (burn, chill, pinned, guarded, marked, shaken). */
export function statusesOf(unit) {
  const s = unit.status;
  const out = [];
  if (s.burn) out.push('burn');
  if (s.chill) out.push('chill');
  if (s.pinned) out.push('pinned');
  if (s.cover) out.push('guarded');
  if (s.marked) out.push('marked');
  if (s.shaken) out.push('shaken');
  return out;
}

const STATUS_COLORS = { burn: '#ff6a2b', chill: '#36c5f0', pinned: '#9b6bff', guarded: '#2a6df4', marked: '#ff3d7a', shaken: '#f2b705' };

/** One small round status icon with its own pictogram. */
export function drawStatusIcon(ctx, x, y, id, r = 8) {
  ctx.save();
  ctx.translate(x + r, y + r);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = STATUS_COLORS[id];
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 2;
  const q = r / 8;
  ctx.beginPath();
  if (id === 'burn') {
    ctx.moveTo(0, -5 * q);
    ctx.quadraticCurveTo(5 * q, 1 * q, 0, 5 * q);
    ctx.quadraticCurveTo(-5 * q, 1 * q, 0, -5 * q);
    ctx.fill();
  } else if (id === 'chill') {
    for (let a = 0; a < 3; a += 1) {
      const t = (a * Math.PI) / 3;
      ctx.moveTo(Math.cos(t) * -5 * q, Math.sin(t) * -5 * q);
      ctx.lineTo(Math.cos(t) * 5 * q, Math.sin(t) * 5 * q);
    }
    ctx.stroke();
  } else if (id === 'pinned') {
    ctx.arc(0, -2 * q, 2.5 * q, 0, Math.PI * 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 5 * q);
    ctx.stroke();
  } else if (id === 'guarded') {
    ctx.moveTo(-4 * q, -4 * q);
    ctx.lineTo(4 * q, -4 * q);
    ctx.lineTo(4 * q, 0);
    ctx.lineTo(0, 5 * q);
    ctx.lineTo(-4 * q, 0);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'marked') {
    ctx.arc(0, 0, 3.5 * q, 0, Math.PI * 2);
    ctx.moveTo(-6 * q, 0);
    ctx.lineTo(6 * q, 0);
    ctx.moveTo(0, -6 * q);
    ctx.lineTo(0, 6 * q);
    ctx.stroke();
  } else {
    ctx.moveTo(-5 * q, -3 * q);
    ctx.lineTo(-1 * q, 1 * q);
    ctx.lineTo(1 * q, -2 * q);
    ctx.lineTo(5 * q, 3 * q);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw every living unit (sorted by row so lower units overlap upper ones). */
export function drawUnits(ctx, battle, positionOf, activeId) {
  const units = battle.units.filter((u) => u.alive).sort((a, b) => a.y - b.y || a.x - b.x);
  for (const u of units) drawUnit(ctx, u, { pos: positionOf ? positionOf(u) : null, active: u.id === activeId });
}

/** Every unit's HP bar, number and status icons: the top layer, over props, badges and the cursor. */
export function drawUnitHuds(ctx, battle, positionOf) {
  for (const u of battle.units.filter((v) => v.alive)) drawUnitHud(ctx, u, positionOf ? positionOf(u) : null);
}

export { ACCENTS };
