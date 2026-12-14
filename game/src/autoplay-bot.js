// The deterministic autoplay bot: plays the Rangers' turns by scoring every move + ability pair (damage, kills, heals, danger, objective).
import { abilitiesOf, abilityTargets, areaTiles, canTarget, attackProfile, basicProfile } from './abilities.js';
import { forecastAttack } from './combat-forecast.js';
import { manhattan, tileAt, tilesInRange } from './grid.js';
import { reachableTiles } from './pathfinding.js';
import { activeBonus, activeReach, activeUnit, endActivation, moveActive, useAbility } from './battle-engine.js';
import { ENEMY_KINDS } from './classes.js';
import { coverAgainst, terrainInfo } from './terrain.js';
import { livingUnits, unitAt } from './units.js';

/** How hard each tile is hit next enemy phase if a Ranger stands there: sum of each foe's damage it could bring. */
export function threatMap(battle) {
  const threat = new Map();
  for (const e of livingUnits(battle, 'enemy')) {
    const k = ENEMY_KINDS[e.kind];
    if (!k || k.heals) continue;
    const seen = new Set();
    for (const node of reachableTiles(battle, e, e.mov).values()) {
      for (const [x, y] of tilesInRange(battle.grid, node.x, node.y, k.range[0], k.range[1])) {
        const key = `${x},${y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        threat.set(key, (threat.get(key) ?? 0) + e.atk + (k.power ?? 0));
      }
    }
  }
  return threat;
}

function objectiveScore(battle, unit, x, y) {
  const o = battle.mission.objective;
  const foes = livingUnits(battle, 'enemy');
  if (o.zone) {
    const inZone = o.zone.some(([zx, zy]) => zx === x && zy === y);
    const holder = livingUnits(battle, 'ally').some((u) => u !== unit && o.zone.some(([zx, zy]) => zx === u.x && zy === u.y));
    const dz = Math.min(...o.zone.map(([zx, zy]) => manhattan(x, y, zx, zy)));
    return (inZone ? (holder ? 1 : 4) : 0) - dz * 0.3;
  }
  if (o.type === 'escort') {
    const cart = battle.units.find((u) => u.kind === 'cart' && u.alive);
    if (!cart) return 0;
    const ahead = o.route.slice((battle.cartStep ?? 0) + 1, (battle.cartStep ?? 0) + 1 + o.step);
    const blocking = ahead.some(([rx, ry]) => rx === x && ry === y) ? 4 : 0;
    const d = manhattan(x, y, cart.x + 2, cart.y);
    return -blocking - Math.max(0, d - 2) * 0.3;
  }
  const target = o.targetKind ? foes.filter((f) => f.kind === o.targetKind) : foes;
  if (target.length === 0) return 0;
  const d = Math.min(...target.map((f) => manhattan(x, y, f.x, f.y)));
  return -d * 0.25;
}

/** Score one action from the unit's current (temporary) tile. */
function actionScore(battle, unit, ability, tx, ty, bonus) {
  const other = unitAt(battle, tx, ty);
  if (ability.kind === 'attack') {
    let s = 0;
    for (const [ax, ay] of areaTiles(tx, ty, ability.aoe)) {
      const foe = unitAt(battle, ax, ay);
      if (!foe || foe.team !== 'enemy') continue;
      const f = forecastAttack(battle, unit, foe, attackProfile(ability, bonus.dmg), unit, foe === other && !ability.aoe ? basicProfile(foe) : null);
      const p = f.hit / 100;
      s += p * Math.min(f.dmg, foe.hp) * 1.2;
      if (f.dmg >= foe.hp) s += p * (8 + foe.atk);
      if (f.counter) s -= (f.counter.hit / 100) * f.counter.dmg * 0.8;
      if (battle.mission.objective.targetKind === foe.kind) s += 6;
    }
    if (ability.push) s += 1;
    if (ability.status) s += 1.5;
    if (ability.ignite) s += 0.5;
    return s;
  }
  if (ability.kind === 'buff') return other.inert ? 0 : 1.2;
  if (ability.kind === 'rally') return battle.active.received ? 2.5 : 1;
  if (ability.kind === 'shape') return tileAt(battle.grid, tx, ty) === 'fire' ? 1.2 : 0.1;
  if (ability.kind === 'heal') return Math.min(ability.heal, other.maxHp - other.hp) * (other.hp < other.maxHp / 2 ? 1.5 : 0.8);
  if (ability.kind === 'guard') {
    if (ability.area) return 1.4 * livingUnits(battle, 'ally').filter((u) => areaTiles(tx, ty, 1).some(([ax, ay]) => u.x === ax && u.y === ay)).length;
    const allies = ability.range[1] === 0 ? livingUnits(battle, 'ally').filter((u) => manhattan(u.x, u.y, unit.x, unit.y) <= 1).length : 1;
    return 1.6 * allies;
  }
  return 0;
}

/** The bot's choice for the active Ranger: {move: [x, y] | null, ability, target: [x, y] | null}. */
export function chooseBotPlan(battle) {
  const unit = activeUnit(battle);
  const bonus = activeBonus(battle);
  const threat = threatMap(battle);
  const reach = activeReach(battle);
  const home = { x: unit.x, y: unit.y };
  let best = { score: -Infinity, move: null, ability: null, target: null };
  for (const node of reach.values()) {
    unit.x = node.x;
    unit.y = node.y;
    const tile = terrainInfo(tileAt(battle.grid, node.x, node.y));
    let pos = -(threat.get(`${node.x},${node.y}`) ?? 0) * 0.3 * (unit.hp <= 8 ? 1.6 : 1) + objectiveScore(battle, unit, node.x, node.y);
    pos += coverAgainst(tileAt(battle.grid, node.x, node.y), true) / 20;
    if (tile.burn) pos -= 5;
    if (tile.heal && unit.hp < unit.maxHp) pos += 1.5;
    if (tile.high) pos += 0.6;
    const consider = (ability, tx, ty) => {
      const s = pos + (ability ? actionScore(battle, unit, ability, tx, ty, bonus) : 0) - node.cost * 0.02;
      if (s > best.score) best = { score: s, move: node.x === home.x && node.y === home.y ? null : [node.x, node.y], ability, target: ability ? [tx, ty] : null };
    };
    consider(null, 0, 0);
    if (!battle.active.acted) {
      for (const ability of abilitiesOf(unit)) {
        if (ability.kind === 'dash') continue;
        for (const [tx, ty] of abilityTargets(battle, unit, ability, bonus.range)) {
          if (canTarget(battle, unit, ability, tx, ty, bonus.range)) consider(ability, tx, ty);
        }
      }
    }
  }
  unit.x = home.x;
  unit.y = home.y;
  return best;
}

/** Play the active Ranger's whole activation with the bot's plan. */
export function playBotActivation(battle) {
  const plan = chooseBotPlan(battle);
  if (plan.move) moveActive(battle, plan.move[0], plan.move[1]);
  if (plan.ability) useAbility(battle, plan.ability.id, plan.target[0], plan.target[1]);
  if (battle.active) endActivation(battle);
  return plan;
}
