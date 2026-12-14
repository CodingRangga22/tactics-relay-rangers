// Feedback animation: unit move tweens, big floating damage/heal/MISS numbers, hit flashes, shot trails and relay sparks.
import { FONT, LAYOUT, tileToScreen } from './render-board.js';
import { INK } from './unit-silhouettes.js';

const T = LAYOUT.tile;
const STEP_TIME = 0.09;

export function createEffects() {
  return { floaters: [], tweens: new Map(), flashes: [], trails: [], sparks: [], shake: 0, banner: null };
}

/** Animate a unit along `path` (tile coords). Returns the tween's length in seconds. */
export function addMoveTween(fx, unitId, path) {
  const duration = Math.max(0.12, (path.length - 1) * STEP_TIME);
  fx.tweens.set(unitId, { path, t: 0, duration });
  return duration;
}

/** A big number over a tile: "-8" red, "+7" green, "MISS" grey, "CRIT -12" gold. */
export function addFloater(fx, x, y, label, kind = 'damage', delay = 0, reason = null, high = false) {
  fx.floaters.push({ x, y, label, kind, reason, high, t: -delay, life: reason ? 2 : 1.3 });
}

/** A relay landed: the chain box above the panel pulses for a moment (nothing is drawn over the board). */
export function addBanner(fx) {
  fx.banner = { t: 0, life: 1.2 };
}

export function addFlash(fx, x, y, color = '#ffffff', delay = 0) {
  fx.flashes.push({ x, y, color, t: -delay, life: 0.3 });
}

export function addTrail(fx, from, to, color = '#ffffff', life = 0.25) {
  fx.trails.push({ from, to, color, t: 0, life });
}

export function addSpark(fx, from, to) {
  fx.sparks.push({ from, to, t: 0, life: 0.55 });
}

export function updateEffects(fx, dt) {
  for (const [id, tw] of fx.tweens) {
    tw.t += dt;
    if (tw.t >= tw.duration) fx.tweens.delete(id);
  }
  for (const list of [fx.floaters, fx.flashes, fx.trails, fx.sparks]) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      list[i].t += dt;
      if (list[i].t > list[i].life) list.splice(i, 1);
    }
  }
  fx.shake = Math.max(0, fx.shake - dt * 30);
  if (fx.banner) {
    fx.banner.t += dt;
    if (fx.banner.t > fx.banner.life) fx.banner = null;
  }
}

/** True while a move tween or a number is still playing (the controller waits before the next enemy). */
export function effectsBusy(fx) {
  return fx.tweens.size > 0 || fx.floaters.some((f) => f.t < 0.55) || fx.trails.length > 0;
}

/** Screen position of a unit, following its tween if it has one. */
export function unitScreenPos(fx, unit) {
  const tw = fx.tweens.get(unit.id);
  if (!tw) return tileToScreen(unit.x, unit.y);
  const f = Math.min(1, tw.t / tw.duration) * (tw.path.length - 1);
  const i = Math.min(tw.path.length - 2, Math.floor(f));
  const k = f - i;
  const [ax, ay] = tileToScreen(tw.path[i][0], tw.path[i][1]);
  const [bx, by] = tileToScreen(tw.path[i + 1][0], tw.path[i + 1][1]);
  return [ax + (bx - ax) * k, ay + (by - ay) * k - Math.sin(k * Math.PI) * 6];
}

const FLOAT_COLORS = { damage: '#ff3b2f', heal: '#2fd06e', miss: '#dfe6ee', crit: '#ffd23d', relay: '#ffd23d', burn: '#ff7a1a' };

export function drawEffects(ctx, fx) {
  for (const tr of fx.trails) {
    const k = tr.t / tr.life;
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = tr.color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tr.from[0], tr.from[1]);
    ctx.lineTo(tr.to[0], tr.to[1]);
    ctx.stroke();
    ctx.restore();
  }
  for (const s of fx.sparks) {
    const k = Math.min(1, s.t / s.life);
    const x = s.from[0] + (s.to[0] - s.from[0]) * k;
    const y = s.from[1] + (s.to[1] - s.from[1]) * k - Math.sin(k * Math.PI) * 40;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23d';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  for (const f of fx.flashes) {
    if (f.t < 0) continue;
    const [px, py] = tileToScreen(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = 0.7 * (1 - f.t / f.life);
    ctx.fillStyle = f.color;
    ctx.fillRect(px, py, T, T);
    ctx.restore();
  }
  for (const f of fx.floaters) {
    if (f.t < 0) continue;
    drawFloater(ctx, f);
  }
}

/** Screen boxes of the MISS + reason labels now floating, so board labels can keep clear of them. */
export function floaterBoxes(fx) {
  return fx.floaters.filter((f) => f.t >= 0).map((f) => {
    const [px, py] = tileToScreen(f.x, f.y);
    const y = py - (f.high ? 70 : 10) - (f.kind === 'miss' ? T : 0) - Math.min(1, f.t / f.life) * 10;
    if (f.kind !== 'miss') {
      const half = f.label.length * 18 + 8;
      return { x0: px + T / 2 - half, y0: y - 52, x1: px + T / 2 + half, y1: y + 8 };
    }
    const half = f.reason ? Math.max(70, f.reason.length * 5.6 + 8) : 70;
    return { x0: px + T / 2 - half, y0: y - 46 - (f.reason ? 49 : 0), x1: px + T / 2 + half, y1: y + 6 };
  });
}

/** One floating number; `f.t` is its age in seconds (shots freeze it at a chosen age). */
export function drawFloater(ctx, f) {
  const [px, py] = tileToScreen(f.x, f.y);
  const pop = f.t < 0.12 ? 0.6 + (f.t / 0.12) * 0.6 : 1.2 - Math.min(0.2, (f.t - 0.12) * 0.6);
  const size = (f.kind === 'miss' ? 38 : f.kind === 'relay' ? 30 : 54) * pop * (f.big ?? 1);
  // Above the unit's HP bar (never over the figure), rising only a little.
  // Above the unit's HP bar (never over the figure); a MISS and its reason go one row higher still.
  const y = py - (f.high ? 70 : 10) - (f.kind === 'miss' ? T : 0) - Math.min(1, f.t / f.life) * 10;
  ctx.save();
  ctx.globalAlpha = f.t > f.life - 0.3 ? Math.max(0, (f.life - f.t) / 0.3) : 1;
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size / 5;
  ctx.strokeStyle = INK;
  ctx.strokeText(f.label, px + T / 2, y);
  ctx.fillStyle = FLOAT_COLORS[f.kind] ?? '#ffffff';
  ctx.fillText(f.label, px + T / 2, y);
  if (f.reason) {
    // The reason rides above the MISS, clear of the unit that dodged.
    ctx.font = `900 19px ${FONT}`;
    const w = ctx.measureText(f.reason).width + 16;
    const top = y - size - 22;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + T / 2 - w / 2, top, w, 27);
    ctx.lineWidth = 3;
    ctx.strokeRect(px + T / 2 - w / 2, top, w, 27);
    ctx.fillStyle = '#c8321f';
    ctx.fillText(f.reason, px + T / 2, top + 20);
  }
  ctx.restore();
}
