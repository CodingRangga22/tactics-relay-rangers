// Board overlays that never hide the board: thin-tint move and attack ranges with outlined edges, enemy intents, path, cursor, forecast.
import { LAYOUT, FONT, tileToScreen } from './render-board.js';
import { INK } from './unit-silhouettes.js';

const T = LAYOUT.tile;

/** Tint a set of tiles lightly and outline only the region's outer edge. */
export function drawRegion(ctx, tiles, fill, edge, width = 3, untinted = []) {
  const set = new Set(tiles.map(([x, y]) => `${x},${y}`));
  const skip = new Set(untinted.map(([x, y]) => `${x},${y}`));
  // 'screen' blending can only lighten: the tint never turns into a dark wash over the board.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = fill;
  for (const [x, y] of tiles) {
    if (skip.has(`${x},${y}`)) continue;
    const [px, py] = tileToScreen(x, y);
    ctx.fillRect(px, py, T, T);
  }
  ctx.restore();
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y] of tiles) {
    const [px, py] = tileToScreen(x, y);
    const i = width / 2;
    if (!set.has(`${x},${y - 1}`)) { ctx.moveTo(px + i, py + i); ctx.lineTo(px + T - i, py + i); }
    if (!set.has(`${x},${y + 1}`)) { ctx.moveTo(px + i, py + T - i); ctx.lineTo(px + T - i, py + T - i); }
    if (!set.has(`${x - 1},${y}`)) { ctx.moveTo(px + i, py + i); ctx.lineTo(px + i, py + T - i); }
    if (!set.has(`${x + 1},${y}`)) { ctx.moveTo(px + T - i, py + i); ctx.lineTo(px + T - i, py + T - i); }
  }
  ctx.stroke();
}

/** Reachable tiles: pale blue tint, blue edge. */
export function drawMoveOverlay(ctx, tiles) {
  drawRegion(ctx, tiles, 'rgba(110, 180, 255, 0.24)', '#2a6df4', 2);
}

/** Attack range: pale red tint, red edge (dashed inside so both overlays read when they overlap). */
export function drawAttackOverlay(ctx, tiles, friendly = false, alreadyTinted = []) {
  drawRegion(ctx, tiles, friendly ? 'rgba(120, 255, 170, 0.22)' : 'rgba(255, 120, 110, 0.24)', friendly ? '#1fa95a' : '#e8432e', 2, alreadyTinted);
}

/** The planned path: a white dotted trail with an arrowhead. */
export function drawPathPreview(ctx, path) {
  if (!path || path.length < 2) return;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.setLineDash([2, 10]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  path.forEach(([x, y], i) => {
    const [px, py] = tileToScreen(x, y);
    if (i === 0) ctx.moveTo(px + T / 2, py + T / 2);
    else ctx.lineTo(px + T / 2, py + T / 2);
  });
  ctx.stroke();
  ctx.restore();
}

/** Yellow corner brackets around the cursor tile. */
export function drawCursor(ctx, x, y, time = 0) {
  const [px, py] = tileToScreen(x, y);
  const pulse = 2 + Math.sin(time * 6) * 1.5;
  const L = 16;
  ctx.save();
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const [color, w] of [[INK, 8], ['#ffd23d', 4.5]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    const a = -pulse;
    const b = T + pulse;
    ctx.moveTo(px + a, py + a + L); ctx.lineTo(px + a, py + a); ctx.lineTo(px + a + L, py + a);
    ctx.moveTo(px + b - L, py + a); ctx.lineTo(px + b, py + a); ctx.lineTo(px + b, py + a + L);
    ctx.moveTo(px + a, py + b - L); ctx.lineTo(px + a, py + b); ctx.lineTo(px + a + L, py + b);
    ctx.moveTo(px + b - L, py + b); ctx.lineTo(px + b, py + b); ctx.lineTo(px + b, py + b - L);
    ctx.stroke();
  }
  ctx.restore();
}

function pill(ctx, x, y, w, h, fill, stroke, lw = 2.5) {
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

/**
 * Enemy intents: a red hatched target tile with the damage it will take ("6!"), and a dashed red line from
 * the enemy to where it will strike from. Advances show a faint arrow.
 */
/** The "6!" damage pill of each enemy strike, tucked into the target tile's top-right corner (drawn over units). */
export function drawIntentBadges(ctx, battle, intents) {
  // One badge per target: a warning sign and the total damage coming ("5", two foes 3 and 2 read "5").
  const byTile = new Map();
  for (const intent of shownIntents(battle, intents)) {
    const key = intent.tiles[0].join(',');
    byTile.set(key, (byTile.get(key) ?? 0) + intent.dmg);
  }
  for (const [key, total] of byTile) {
    const [tx, ty] = key.split(',').map(Number);
    const [px, py] = tileToScreen(tx, ty);
    const label = String(total);
    ctx.font = `900 16px ${FONT}`;
    const w = ctx.measureText(label).width + 30;
    // At the struck figure's upper-right, beside its head (never on the HP bar or another unit's body).
    const bx = px + T / 2 + 13;
    const by = py + 12;
    pill(ctx, bx, by, w, 21, '#e8432e', '#ffffff', 2);
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + 4);
    ctx.lineTo(bx + 19, by + 17);
    ctx.lineTo(bx + 5, by + 17);
    ctx.closePath();
    ctx.fillStyle = '#ffd23d';
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(bx + 11, by + 8, 2, 5);
    ctx.fillRect(bx + 11, by + 14, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + 21 + (w - 21) / 2 - 2, by + 16);
  }
}

/** The attack intents worth marking: at most 3 (the hardest hits first) so the board stays readable. */
export function shownIntents(battle, intents) {
  return intents
    .filter((i) => i.type === 'attack' && battle.units.some((u) => u.id === i.enemyId && u.alive))
    .sort((p, q) => q.dmg - p.dmg)
    .slice(0, 3);
}

/** A curved arrow from (x0, y0) to (x1, y1) bowing up by `bow`; returns the curve's midpoint. */
function curvedArrow(ctx, x0, y0, x1, y1, bow, color, width, head, outline = null, skew = 0) {
  // Bow sideways from the straight line (towards the top of the screen, or left for a vertical line).
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  let nx = (y1 - y0) / len;
  let ny = -(x1 - x0) / len;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
  if (bow < 0) { nx = -nx; ny = -ny; bow = -bow; }
  const cx = (x0 + x1) / 2 + nx * bow + ((x1 - x0) / len) * skew;
  const cy = (y0 + y1) / 2 + ny * bow + ((y1 - y0) / len) * skew;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
  const ang = Math.atan2(y1 - cy, x1 - cx);
  ctx.beginPath();
  ctx.moveTo(x1 + Math.cos(ang) * 2, y1 + Math.sin(ang) * 2);
  ctx.lineTo(x1 - Math.cos(ang - 0.5) * head, y1 - Math.sin(ang - 0.5) * head);
  ctx.lineTo(x1 - Math.cos(ang + 0.5) * head, y1 - Math.sin(ang + 0.5) * head);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  return [0.25 * x0 + 0.5 * cx + 0.25 * x1, 0.25 * y0 + 0.5 * cy + 0.25 * y1];
}

/** Where a unit stands on screen (its tile's centre, a little low), following move tweens when given. */
function standPoint(u, positionOf) {
  const [px, py] = positionOf ? positionOf(u) : tileToScreen(u.x, u.y);
  return [px + T / 2, py + T * 0.62];
}

/**
 * The live relay chain drawn on the board: a glowing gold arrow from each ally who acted to the ally who got the
 * bonus (the last 2 links; one arrow per RELAY line in the log), above tiles and below units. Returns the
 * label pills to draw over the units ({x, y, label}).
 */
export function drawRelayLinks(ctx, battle, positionOf, avoid = []) {
  const chain = battle.relay ? battle.relay.chain : 0;
  if (!chain) return [];
  // Each unit's real screen box (lift included): HP bar and number above the head down to the ring under the feet.
  const boxes = battle.units.filter((u) => u.alive).map((u) => {
    const [px, py] = positionOf ? positionOf(u) : tileToScreen(u.x, u.y);
    return u.boss ? [px - 40, py - 80, px + T + 40, py + T + 16] : [px - 6, py - 26, px + T + 6, py + T + 12];
  });
  const bx0 = LAYOUT.boardX;
  const by0 = LAYOUT.boardY;
  const crowded = (x, y, m = 0) => x < bx0 || x > bx0 + 13 * T || y < by0 || y > by0 + 9 * T
    || boxes.some(([x0, y0, x1, y1]) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m);
  // The pill's whole box (and an 8 px margin) must be clear of figures and HP bars.
  const inAvoid = (x, y, m = 0) => avoid.some((r) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m);
  // The pill (about 70 x 22) with an 8 px margin all round must touch no figure, HP bar or floating label.
  const pillCrowded = (x, y) => [-36, -18, 0, 18, 36].some((dx) => [-12, 0, 12].some((dy) => crowded(x + dx, y + dy, 8) || inAvoid(x + dx, y + dy, 8)));
  const along = (a, b, bow, t, skew = 0) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let nx = (b[1] - a[1]) / len;
    let ny = -(b[0] - a[0]) / len;
    if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
    if (bow < 0) { nx = -nx; ny = -ny; }
    const cx = (a[0] + b[0]) / 2 + nx * Math.abs(bow) + ((b[0] - a[0]) / len) * skew;
    const cy = (a[1] + b[1]) / 2 + ny * Math.abs(bow) + ((b[1] - a[1]) / len) * skew;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1]];
  };
  const samples = (a, b, bow, skew) => [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((t) => along(a, b, bow, t, skew));
  const drawn = [];
  const pills = [];
  for (const link of battle.chainLinks.slice(-Math.min(chain, 2))) {
    const from = battle.units.find((u) => u.id === link.fromId && u.alive);
    const to = battle.units.find((u) => u.id === link.toId && u.alive);
    if (!from || !to || from === to) continue;
    const [x0, y0] = standPoint(from, positionOf);
    const [x1, y1] = standPoint(to, positionOf);
    const d = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / d;
    const uy = (y1 - y0) / d;
    const a = [x0 + ux * 24, y0 + uy * 24];
    const b = [x1 - ux * 40, y1 - uy * 40];
    // Pick the bend (side and depth) whose midpoint pill is clear and whose curve stays apart from the other arrow.
    let best = null;
    // (A quadratic curve's midpoint sits half the bend depth from the straight line.)
    for (const size of [Math.min(46, 14 + d * 0.16), 70, 100, 140, 180, 220, 260, 300]) {
      for (const [sign, skew] of [[1, 0], [-1, 0], [1, -70], [1, 70], [-1, -70], [-1, 70], [1, -140], [1, 140], [-1, -140], [-1, 140]]) {
        const bow = size * sign;
        const mid = along(a, b, bow, 0.5, skew);
        const pts = samples(a, b, bow, skew);
        const near = drawn.some((o) => o.pts.some((p) => pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 18)))
          || pills.some((p) => Math.abs(p.x - mid[0]) < 96 && Math.abs(p.y - mid[1]) < 32);
        const score = (pillCrowded(...mid) ? 100 : 0) + (near ? 50 : 0) + pts.filter((p) => crowded(...p) || inAvoid(...p)).length * 2 + size / 12 + (skew ? 3 : 0);
        if (!best || score < best.score) best = { score, bow, mid, pts, skew };
      }
    }
    ctx.save();
    curvedArrow(ctx, a[0], a[1], b[0], b[1], best.bow, 'rgba(255, 214, 64, 0.38)', 12, 26, null, best.skew);
    curvedArrow(ctx, a[0], a[1], b[0], b[1], best.bow, '#ffbf1a', 4, 18, INK, best.skew);
    ctx.restore();
    drawn.push(best);
    pills.push({ x: best.mid[0], y: best.mid[1], label: link.label.replace(' BOOSTED', '') });
  }
  // Each pill sits exactly on its own curve's midpoint; pills stay under the figures too.
  drawRelayPills(ctx, pills);
  return pills;
}

/** The gold "+2 DMG" pill at the middle of each relay arrow. */
export function drawRelayPills(ctx, pills) {
  for (const p of pills) {
    ctx.font = `900 13px ${FONT}`;
    const w = ctx.measureText(p.label).width + 14;
    pill(ctx, p.x - w / 2, p.y - 11, w, 22, '#ffd23d', INK, 2.5);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x, p.y + 5);
  }
}

/**
 * Enemy intents, telegraphed under the units: each marked attack gets a red outlined target tile and a thin solid
 * red arrow from the enemy to it; advances get a faint dashed path. The damage badge is drawn by drawIntentBadges.
 */
export function drawIntentMarkers(ctx, battle, intents) {
  const shown = new Set(shownIntents(battle, intents));
  for (const intent of intents) {
    const enemy = battle.units.find((u) => u.id === intent.enemyId);
    if (!enemy || !enemy.alive) continue;
    const [ex, ey] = tileToScreen(enemy.x, enemy.y);
    if (intent.type === 'attack' && shown.has(intent)) {
      for (const [hx, hy] of intent.tiles) {
        const [qx, qy] = tileToScreen(hx, hy);
        ctx.fillStyle = 'rgba(232, 67, 46, 0.34)';
        ctx.fillRect(qx + 2, qy + 2, T - 4, T - 4);
        ctx.strokeStyle = '#e8432e';
        ctx.lineWidth = 4;
        ctx.strokeRect(qx + 3, qy + 3, T - 6, T - 6);
        // A red target ellipse at the feet, wider than the team ring, so the mark shows around the figure.
        const fx = qx + T / 2;
        const fy = qy + T * 0.94 + 2;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 41, 17, 0, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.beginPath();
        for (const sx of [-1, 1]) {
          ctx.moveTo(fx + sx * 36, fy);
          ctx.lineTo(fx + sx * 48, fy);
        }
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      const [tx, ty] = intent.tiles[0];
      if (tx === enemy.x && ty === enemy.y) continue;
      // Short arrows only: a foe more than 5 tiles from its target is told by its badge and mark alone.
      if (Math.abs(tx - enemy.x) + Math.abs(ty - enemy.y) > 5) continue;
      const [px, py] = tileToScreen(tx, ty);
      const x0 = ex + T / 2;
      const y0 = ey + T * 0.45;
      const x1 = px + T / 2;
      const y1 = py + T * 0.45;
      const d = Math.hypot(x1 - x0, y1 - y0);
      const ux = (x1 - x0) / d;
      const uy = (y1 - y0) / d;
      ctx.save();
      curvedArrow(ctx, x0 + ux * 18, y0 + uy * 18, x1 - ux * 24, y1 - uy * 24, Math.min(30, d * 0.15), '#e8432e', 2.5, 12);
      ctx.restore();
    } else if (intent.type === 'heal') {
      const [tx, ty] = intent.tiles[0];
      const [px, py] = tileToScreen(tx, ty);
      ctx.strokeStyle = 'rgba(47, 190, 100, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 3, py + 3, T - 6, T - 6);
    } else if (intent.type === 'advance' && intent.path.length > 1) {
      const [lx, ly] = intent.path[intent.path.length - 1];
      const [px, py] = tileToScreen(lx, ly);
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#e8432e';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.moveTo(ex + T / 2, ey + T / 2);
      ctx.lineTo(px + T / 2, py + T / 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

