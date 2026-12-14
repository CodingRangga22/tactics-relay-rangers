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
export function addFloater(fx, x, y, label, kind = 'damage', delay = 0, reason = null) {
  fx.floaters.push({ x, y, label, kind, reason, t: -delay, life: reason ? 2 : 1.3 });
}

/** A big call-out across the top of the board ("RELAY CHAIN x3!"). */
export function addBanner(fx, label) {
  fx.banner = { label, t: 0, life: 1.6 };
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
  if (fx.banner) {
    const b = fx.banner;
    const pop = b.t < 0.15 ? 0.7 + (b.t / 0.15) * 0.3 : 1;
    const cx = LAYOUT.boardX + (13 * T) / 2;
    const cy = LAYOUT.boardY + 58;
    ctx.save();
    ctx.globalAlpha = b.t > b.life - 0.3 ? Math.max(0, (b.life - b.t) / 0.3) : 1;
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#ffd23d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-300, -34);
    ctx.lineTo(300, -34);
    ctx.lineTo(320, 0);
    ctx.lineTo(300, 34);
    ctx.lineTo(-300, 34);
    ctx.lineTo(-320, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = `900 46px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.fillText(b.label, 0, 16);
    ctx.restore();
  }
}

/** One floating number; `f.t` is its age in seconds (shots freeze it at a chosen age). */
export function drawFloater(ctx, f) {
  const [px, py] = tileToScreen(f.x, f.y);
  const pop = f.t < 0.12 ? 0.6 + (f.t / 0.12) * 0.6 : 1.2 - Math.min(0.2, (f.t - 0.12) * 0.6);
  const size = (f.kind === 'miss' ? 40 : f.kind === 'relay' ? 30 : 64) * pop * (f.big ?? 1);
  const y = py - 6 - Math.min(1, f.t / f.life) * 34;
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
    ctx.font = `900 21px ${FONT}`;
    const w = ctx.measureText(f.reason).width + 18;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + T / 2 - w / 2, y + 8, w, 30);
    ctx.lineWidth = 3;
    ctx.strokeRect(px + T / 2 - w / 2, y + 8, w, 30);
    ctx.fillStyle = '#c8321f';
    ctx.fillText(f.reason, px + T / 2, y + 30);
  }
  ctx.restore();
}
