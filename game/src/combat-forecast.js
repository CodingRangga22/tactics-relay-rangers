// Attack math shared by forecast and resolution: hit chance with its reasons, damage, crit, counterattack, push, and the log line.
import { inBounds, manhattan, tileAt } from './grid.js';
import { rollPercent } from './random.js';
import { coverAgainst, isHighGround, terrainInfo } from './terrain.js';
import { damageUnit, unitAt } from './units.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Forecast `attacker` (standing at `from`) striking `target` with `profile`
 * ({power, acc, range, ignoresCover, critBonus, relayDmg, push}). Returns hit %, damage, crit %, counter and the
 * list of hit modifiers with their reasons, so the HUD can show "78% HIT - 6 DMG - COUNTER 2".
 */
export function forecastAttack(battle, attacker, target, profile, from = attacker, counterProfile = null) {
  const grid = battle.grid;
  const dist = manhattan(from.x, from.y, target.x, target.y);
  const ranged = dist > 1;
  const atkTile = tileAt(grid, from.x, from.y);
  const defTile = tileAt(grid, target.x, target.y);
  const reasons = [];
  const base = attacker.acc + (profile.acc ?? 0);
  let hit = base;
  if (!profile.ignoresCover) {
    const cover = coverAgainst(defTile, ranged);
    if (cover) reasons.push({ label: cover >= 40 ? 'full cover' : 'half cover', value: -cover });
    if (target.status.cover) reasons.push({ label: 'guarded', value: -target.status.cover });
  }
  const atkHigh = isHighGround(atkTile);
  const defHigh = isHighGround(defTile);
  if (atkHigh && !defHigh) reasons.push({ label: 'high ground', value: 10 });
  if (defHigh && !atkHigh) reasons.push({ label: 'uphill', value: -10 });
  const wet = terrainInfo(atkTile).accPenalty;
  if (wet) reasons.push({ label: 'in water', value: -wet });
  if (target.status.marked) reasons.push({ label: 'marked', value: 20 });
  if (attacker.status.shaken) reasons.push({ label: 'shaken', value: -15 });
  for (const r of reasons) hit += r.value;
  hit = clamp(hit, 5, 100);

  const dmgParts = [];
  let dmg = attacker.atk + (profile.power ?? 0) - target.def;
  const baseDmg = dmg;
  if (profile.relayDmg) {
    dmg += profile.relayDmg;
    dmgParts.push(`relay +${profile.relayDmg}`);
  }
  if (atkHigh && !defHigh) {
    dmg += 1;
    dmgParts.push('height +1');
  }
  dmg = Math.max(1, dmg);
  const crit = clamp(attacker.crit + (profile.critBonus ?? 0), 0, 100);

  let counter = null;
  if (counterProfile && dmg < target.hp) {
    const [cmin, cmax] = counterProfile.range;
    if (dist >= cmin && dist <= cmax) {
      const back = forecastAttack(battle, target, { ...attacker, x: from.x, y: from.y, status: attacker.status }, counterProfile, target, null);
      counter = { dmg: back.dmg, hit: back.hit };
    }
  }
  return { hit, base, dmg, baseDmg: Math.max(1, baseDmg), critDmg: Math.floor(dmg * 1.5), crit, counter, reasons, dmgParts, dist, relayDmg: profile.relayDmg ?? 0, height: atkHigh && !defHigh ? 1 : 0, targetHp: target.hp };
}

/** "half cover -20%, high ground +10%" */
export function describeReasons(reasons) {
  return reasons.map((r) => `${r.label} ${r.value > 0 ? '+' : ''}${r.value}%`).join(', ');
}

/** Push `unit` `tiles` steps along (dx, dy). Slamming into rock, a unit or the edge deals 2; landing in fire burns. */
export function pushUnit(battle, unit, dx, dy, tiles) {
  const notes = [];
  let slam = false;
  for (let i = 0; i < tiles && unit.alive; i += 1) {
    const nx = unit.x + dx;
    const ny = unit.y + dy;
    if (!inBounds(battle.grid, nx, ny) || terrainInfo(tileAt(battle.grid, nx, ny)).blocks || unitAt(battle, nx, ny)) {
      slam = true;
      break;
    }
    unit.x = nx;
    unit.y = ny;
  }
  if (slam) {
    const ko = damageUnit(unit, 2);
    unit.status.shaken = 1;
    notes.push(`slammed 2${ko ? ', KO' : ', shaken'}`);
  }
  const t = terrainInfo(tileAt(battle.grid, unit.x, unit.y));
  if (unit.alive && t.burn) {
    const ko = damageUnit(unit, t.burn);
    notes.push(`pushed into fire ${t.burn}${ko ? ', KO' : ''}`);
  }
  if (unit.alive && t.slide) {
    while (true) {
      const nx = unit.x + dx;
      const ny = unit.y + dy;
      if (!terrainInfo(tileAt(battle.grid, unit.x, unit.y)).slide) break;
      if (!inBounds(battle.grid, nx, ny) || terrainInfo(tileAt(battle.grid, nx, ny)).blocks || unitAt(battle, nx, ny)) break;
      unit.x = nx;
      unit.y = ny;
    }
    notes.push('slid on ice');
  }
  return notes;
}

/**
 * Roll and apply one attack (and the target's counter). Returns {hit, crit, dmg, killed, counter, notes, line}:
 * `line` is the log entry that says what happened and why a miss missed.
 */
export function resolveAttack(battle, attacker, target, profile, counterProfile = null, verb = 'hit') {
  const f = forecastAttack(battle, attacker, target, profile, attacker, counterProfile);
  const roll = rollPercent(battle);
  const result = { attackerId: attacker.id, targetId: target.id, hit: roll <= f.hit, crit: false, dmg: 0, killed: false, counter: null, notes: [], chance: f.hit, x: target.x, y: target.y };
  if (result.hit) {
    result.crit = rollPercent(battle) <= f.crit;
    result.dmg = result.crit ? Math.floor(f.dmg * 1.5) : f.dmg;
    result.killed = damageUnit(target, result.dmg);
    if (!result.killed && profile.push) {
      const [dx, dy] = [Math.sign(target.x - attacker.x), Math.sign(target.y - attacker.y)];
      const dir = Math.abs(target.x - attacker.x) >= Math.abs(target.y - attacker.y) ? [dx, 0] : [0, dy];
      result.notes.push(...pushUnit(battle, target, dir[0], dir[1], profile.push));
      result.killed = !target.alive;
    }
    if (!result.killed && profile.status) {
      for (const [k, v] of Object.entries(profile.status)) target.status[k] = Math.max(target.status[k] ?? 0, v);
      result.notes.push(Object.keys(profile.status).join(', '));
    }
  }
  if (result.hit) {
    const why = [...f.dmgParts, ...result.notes];
    result.line = `${attacker.name} ${verb} ${target.name} ${result.dmg}${result.crit ? ' CRIT' : ''}${result.killed ? ' KO!' : ''}${why.length ? ` (${why.join(', ')})` : ''}`;
  } else {
    result.reasonText = f.reasons.filter((r) => r.value < 0).map((r) => `${r.label} ${r.value}%`).join(', ') || `${f.hit}% shot`;
    result.line = `${attacker.name} missed ${target.name}: ${f.reasons.length ? describeReasons(f.reasons) : `${f.hit}% shot`}`;
  }
  // The counter: a surviving target strikes back if the attacker stands in its range.
  if (counterProfile && target.alive && !result.killed) {
    const dist = manhattan(attacker.x, attacker.y, target.x, target.y);
    if (dist >= counterProfile.range[0] && dist <= counterProfile.range[1]) {
      const back = forecastAttack(battle, target, attacker, counterProfile, target, null);
      const croll = rollPercent(battle);
      const chit = croll <= back.hit;
      let ko = false;
      if (chit) ko = damageUnit(attacker, back.dmg);
      result.counter = { hit: chit, dmg: chit ? back.dmg : 0, killed: ko, x: attacker.x, y: attacker.y, chance: back.hit };
      result.counterLine = chit
        ? `${target.name} counters ${back.dmg}${ko ? ' KO!' : ''}`
        : `${target.name}'s counter missed: ${back.reasons.length ? describeReasons(back.reasons) : `${back.hit}% shot`}`;
    }
  }
  return result;
}
