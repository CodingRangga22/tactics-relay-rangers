// Board overlays that never hide the board: thin-tint move and attack ranges with outlined edges, enemy intents, path, cursor, forecast.
import { LAYOUT, FONT, tileToScreen } from './render-board.js';
import { INK } from './unit-silhouettes.js';

const T = LAYOUT.tile;

/** Tint a set of tiles lightly and outline only the region's outer edge. */
export function drawRegion(ctx, tiles, fill, edge, width = 3) {
  const set = new Set(tiles.map(([x, y]) => `${x},${y}`));
  ctx.fillStyle = fill;
  for (const [x, y] of tiles) {
    const [px, py] = tileToScreen(x, y);
    ctx.fillRect(px, py, T, T);
  }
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
  drawRegion(ctx, tiles, 'rgba(42, 109, 244, 0.17)', '#2a6df4', 3);
}

/** Attack range: pale red tint, red edge (dashed inside so both overlays read when they overlap). */
export function drawAttackOverlay(ctx, tiles, friendly = false) {
  drawRegion(ctx, tiles, friendly ? 'rgba(47, 208, 110, 0.16)' : 'rgba(232, 67, 46, 0.13)', friendly ? '#1fa95a' : '#e8432e', 3);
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
export function drawIntentMarkers(ctx, battle, intents) {
  for (const intent of intents) {
    const enemy = battle.units.find((u) => u.id === intent.enemyId);
    if (!enemy || !enemy.alive) continue;
    const [ex, ey] = tileToScreen(enemy.x, enemy.y);
    if (intent.type === 'attack' || intent.type === 'heal') {
      const [tx, ty] = intent.tiles[0];
      const [px, py] = tileToScreen(tx, ty);
      ctx.save();
      ctx.strokeStyle = intent.type === 'heal' ? 'rgba(47,190,100,0.75)' : 'rgba(232,67,46,0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(ex + T / 2, ey + T / 2 - 6);
      ctx.quadraticCurveTo((ex + px) / 2 + T / 2, Math.min(ey, py) - 10, px + T / 2, py + T / 2 - 6);
      ctx.stroke();
      ctx.restore();
      if (intent.type === 'attack') {
        for (const [hx, hy] of intent.tiles) {
          const [qx, qy] = tileToScreen(hx, hy);
          ctx.save();
          ctx.beginPath();
          ctx.rect(qx + 2, qy + 2, T - 4, T - 4);
          ctx.clip();
          ctx.strokeStyle = 'rgba(232,67,46,0.35)';
          ctx.lineWidth = 3;
          for (let d = -T; d < T; d += 12) {
            ctx.beginPath();
            ctx.moveTo(qx + d, qy + T);
            ctx.lineTo(qx + d + T, qy);
            ctx.stroke();
          }
          ctx.restore();
          ctx.strokeStyle = '#e8432e';
          ctx.lineWidth = 3;
          ctx.strokeRect(qx + 3, qy + 3, T - 6, T - 6);
        }
        const label = `${intent.dmg}!`;
        ctx.font = `900 17px ${FONT}`;
        const w = ctx.measureText(label).width + 14;
        pill(ctx, px + T - w + 4, py - 6, w, 22, '#e8432e', '#ffffff', 2);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(label, px + T - w / 2 + 4, py + 10);
      }
    } else if (intent.type === 'advance' && intent.path.length > 1) {
      const [lx, ly] = intent.path[intent.path.length - 1];
      const [px, py] = tileToScreen(lx, ly);
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#e8432e';
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.moveTo(ex + T / 2, ey + T / 2);
      ctx.lineTo(px + T / 2, py + T / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(px + T / 2, py + T / 2, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * The forecast card beside the target: "78% HIT - 6 DMG", then counter and crit, then why (cover, height, relay).
 */
export function drawForecastTooltip(ctx, f, tx, ty, title) {
  const [px, py] = tileToScreen(tx, ty);
  const w = 330;
  const lines = [];
  const why = [...f.dmgParts, ...f.reasons.map((r) => `${r.label} ${r.value > 0 ? '+' : ''}${r.value}%`)];
  const h = why.length ? 116 : 92;
  let x = px + T + 10;
  if (x + w > LAYOUT.boardX + 13 * T + 4) x = px - w - 10;
  let y = Math.max(LAYOUT.boardY + 4, Math.min(py - 26, LAYOUT.boardY + 9 * T - h - 4));
  ctx.save();
  ctx.shadowColor = 'rgba(27,42,58,0.35)';
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffd23d';
  ctx.fillRect(x + 2, y + 2, w - 4, 26);
  ctx.fillStyle = INK;
  ctx.font = `800 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 12, y + 21);
  ctx.font = `900 30px ${FONT}`;
  ctx.fillStyle = f.hit >= 70 ? '#14804a' : f.hit >= 45 ? '#b86e00' : '#c8321f';
  ctx.fillText(`${f.hit}% HIT`, x + 12, y + 60);
  const hw = ctx.measureText(`${f.hit}% HIT`).width;
  ctx.fillStyle = INK;
  ctx.fillText(`· ${f.dmg} DMG`, x + 20 + hw, y + 60);
  ctx.font = `800 19px ${FONT}`;
  ctx.fillStyle = f.counter ? '#c8321f' : '#5b6b7d';
  ctx.fillText(f.counter ? `COUNTER ${f.counter.dmg}` : 'NO COUNTER', x + 12, y + 84);
  ctx.fillStyle = INK;
  ctx.fillText(`CRIT ${f.crit}%`, x + 190, y + 84);
  if (why.length) {
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = '#34506b';
    ctx.fillText(why.join(' · '), x + 12, y + 106, w - 20);
  }
  lines.length = 0;
}
