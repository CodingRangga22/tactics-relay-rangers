// The squad's abilities (three per class): targeting rules, attack profiles and how each one resolves on the board.
import { CLASSES, ENEMY_KINDS } from './classes.js';
import { resolveAttack } from './combat-forecast.js';
import { lineOfSight, manhattan, setTile, tileAt, tilesInRange } from './grid.js';
import { isHighGround } from './terrain.js';
import { healUnit, livingUnits, unitAt } from './units.js';

/**
 * kind: attack | heal | guard | dash. relay: what it hands the next ally (attack -> power, heal -> reach,
 * guard -> cover, dash -> move). range [min, max]; cd = cooldown in the unit's own turns.
 */
export const ABILITIES = {
  strike: { id: 'strike', name: 'Strike', kind: 'attack', range: [1, 1], power: 0, desc: 'sword blow' },
  shield_bash: { id: 'shield_bash', name: 'Shield Bash', kind: 'attack', range: [1, 1], power: -2, push: 1, cd: 2, desc: 'push 1: into fire, rock or a foe' },
  bulwark: { id: 'bulwark', name: 'Bulwark', kind: 'guard', range: [0, 0], cover: 20, radius: 1, cd: 2, desc: 'cover self + adjacent allies' },
  arrow: { id: 'arrow', name: 'Arrow', kind: 'attack', range: [2, 4], power: 0, desc: 'shot, range 2-4' },
  pin_shot: { id: 'pin_shot', name: 'Pin Shot', kind: 'attack', range: [2, 4], power: -2, status: { pinned: 2 }, cd: 2, desc: 'target -2 move next turn' },
  arc_shot: { id: 'arc_shot', name: 'Arc Shot', kind: 'attack', range: [3, 5], power: -1, acc: -10, ignoresCover: true, noSight: true, cd: 2, desc: 'lob over cover and rock' },
  staff: { id: 'staff', name: 'Staff Tap', kind: 'attack', range: [1, 1], power: 0, desc: 'light blow' },
  patch: { id: 'patch', name: 'Patch Up', kind: 'heal', range: [1, 3], heal: 7, desc: 'heal ally 7' },
  aegis: { id: 'aegis', name: 'Aegis', kind: 'guard', range: [1, 3], cover: 20, heal: 2, cd: 2, desc: 'ally: cover + heal 2' },
  slash: { id: 'slash', name: 'Slash', kind: 'attack', range: [1, 1], power: 0, desc: 'quick cut' },
  lunge: { id: 'lunge', name: 'Lunge', kind: 'attack', range: [1, 2], power: 1, straight: true, cd: 2, desc: 'reach 2 in a line, +1' },
  sprint: { id: 'sprint', name: 'Sprint', kind: 'dash', range: [0, 0], move: 3, cd: 3, desc: '+3 move now, then move' },
  wrench: { id: 'wrench', name: 'Wrench', kind: 'attack', range: [1, 1], power: 0, desc: 'heavy tool swing' },
  firebomb: { id: 'firebomb', name: 'Firebomb', kind: 'attack', range: [2, 3], power: -2, ignite: true, cd: 2, desc: 'sets the tile ablaze' },
  blast_charge: { id: 'blast_charge', name: 'Blast Charge', kind: 'attack', range: [1, 3], power: -1, aoe: 1, cd: 3, desc: 'hits a plus of 5 tiles' },
  frost_bolt: { id: 'frost_bolt', name: 'Frost Bolt', kind: 'attack', range: [1, 3], power: -1, status: { pinned: 2 }, desc: 'chills: -2 move' },
  gale: { id: 'gale', name: 'Gale', kind: 'attack', range: [1, 3], power: -3, push: 2, cd: 2, desc: 'push 2: into fire or ice' },
  ice_bridge: { id: 'ice_bridge', name: 'Ice Bridge', kind: 'shape', range: [1, 3], tile: 'ice', cd: 2, desc: 'freeze shallows or fire' },
  dagger: { id: 'dagger', name: 'Dagger', kind: 'attack', range: [1, 1], power: 0, critBonus: 15, desc: 'crit +15%' },
  mark: { id: 'mark', name: 'Mark Prey', kind: 'attack', range: [2, 5], power: -3, acc: 10, status: { marked: 1 }, desc: 'next hits on it +20%' },
  smoke: { id: 'smoke', name: 'Smoke Pot', kind: 'guard', range: [1, 3], cover: 20, area: 1, cd: 2, desc: 'cover allies in a plus' },
  baton: { id: 'baton', name: 'Baton', kind: 'attack', range: [1, 1], power: 0, desc: 'quick rap' },
  rally: { id: 'rally', name: 'Rally Horn', kind: 'rally', range: [0, 0], cd: 2, relay: 'power', desc: 'relay chain +1 now' },
  surge: { id: 'surge', name: 'Surge', kind: 'buff', range: [1, 3], status: { haste: 2 }, desc: 'ally +2 move next turn' },
};

/** Relay each ability kind hands on. */
const RELAY_OF_KIND = { attack: 'power', heal: 'reach', guard: 'cover', dash: 'move', shape: 'move', buff: 'move', rally: 'power' };

export function relayKindOfAbility(ability) {
  return ability.relay ?? RELAY_OF_KIND[ability.kind] ?? null;
}

export function abilitiesOf(unit) {
  const cls = CLASSES[unit.kind];
  return cls ? cls.abilities.map((id) => ABILITIES[id]) : [];
}

/** The profile a unit counters with: an ally's first ability, an enemy's own strike. */
export function basicProfile(unit) {
  const cls = CLASSES[unit.kind];
  if (cls) {
    const a = ABILITIES[cls.abilities[0]];
    return { power: a.power ?? 0, acc: a.acc ?? 0, range: a.range };
  }
  const k = ENEMY_KINDS[unit.kind];
  if (!k || k.heals || k.noCounter) return null;
  return { power: k.power ?? 0, acc: 0, range: k.range, push: 0 };
}

/** An ability's effective range from a tile, with high ground (+1 for shots) and the relay's reach bonus. */
export function effectiveRange(battle, unit, ability, rangeBonus = 0, from = unit) {
  let [min, max] = ability.range;
  if (max === 0) return [0, 0];
  if (max >= 2 && isHighGround(tileAt(battle.grid, from.x, from.y))) max += 1;
  return [min, max + rangeBonus];
}

/** Tiles an ability can be aimed at from where the unit stands now, as [x, y] pairs. */
export function abilityTargets(battle, unit, ability, rangeBonus = 0) {
  if (ability.range[1] === 0) return [[unit.x, unit.y]];
  const [min, max] = effectiveRange(battle, unit, ability, rangeBonus);
  const out = [];
  for (const [x, y] of tilesInRange(battle.grid, unit.x, unit.y, min, max)) {
    if (ability.straight && x !== unit.x && y !== unit.y) continue;
    if (!ability.noSight && manhattan(unit.x, unit.y, x, y) > 1 && !lineOfSight(battle.grid, unit.x, unit.y, x, y)) continue;
    out.push([x, y]);
  }
  return out;
}

/** True when `ability` may be used on (x, y): the right kind of unit stands there and it is in range. */
export function canTarget(battle, unit, ability, x, y, rangeBonus = 0) {
  if ((unit.cooldowns[ability.id] ?? 0) > 0) return false;
  if (!abilityTargets(battle, unit, ability, rangeBonus).some(([tx, ty]) => tx === x && ty === y)) return false;
  const other = unitAt(battle, x, y);
  if (ability.kind === 'attack') return other !== null && other.team !== unit.team && other.team !== 'neutral';
  if (ability.kind === 'heal') return other !== null && other.team === unit.team && other.hp < other.maxHp;
  if (ability.kind === 'guard') return ability.range[1] === 0 || ability.area > 0 || (other !== null && other.team === unit.team);
  if (ability.kind === 'buff') return other !== null && other.team === unit.team && !other.inert;
  if (ability.kind === 'shape') return other === null && SHAPEABLE.has(tileAt(battle.grid, x, y));
  return true;
}

/** Tiles Ice Bridge can freeze. */
const SHAPEABLE = new Set(['water', 'fire', 'grass', 'mud']);

/** Tiles an area effect centred on (x, y) covers: the tile and its 4 neighbours when `area` is 1. */
export function areaTiles(x, y, area) {
  return area ? [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] : [[x, y]];
}

/** The attack profile of an ability for this unit, with the relay damage bonus folded in. */
export function attackProfile(ability, relayDmg = 0) {
  return { power: ability.power ?? 0, acc: ability.acc ?? 0, range: ability.range, ignoresCover: ability.ignoresCover, push: ability.push ?? 0, status: ability.status, critBonus: ability.critBonus ?? 0, relayDmg };
}

/**
 * Use `ability` at (x, y). Mutates the battle and returns {events, relayKind}; events are what the screen shows
 * (attack results, heals, guards) and each carries its log line.
 */
export function resolveAbility(battle, unit, ability, x, y, bonus) {
  const events = [];
  if (ability.cd) unit.cooldowns[ability.id] = ability.cd;
  if (ability.kind === 'attack') {
    const centre = unitAt(battle, x, y);
    const victims = areaTiles(x, y, ability.aoe).map(([tx, ty]) => unitAt(battle, tx, ty)).filter((t) => t && t.team === 'enemy');
    for (const target of victims) {
      const counter = target === centre && !ability.aoe ? basicProfile(target) : null;
      const result = resolveAttack(battle, unit, target, attackProfile(ability, bonus.dmg), counter, ability.verb ?? 'hit');
      events.push({ type: 'attack', ability: ability.id, result, line: result.line });
      if (result.counterLine) events.push({ type: 'counter', result: result.counter, attackerId: target.id, targetId: unit.id, line: result.counterLine });
    }
    if (ability.ignite && SHAPEABLE.has(tileAt(battle.grid, x, y))) {
      setTile(battle.grid, x, y, 'fire');
      events.push({ type: 'terrain', x, y, tile: 'fire', line: `${unit.name}: tile set ablaze` });
    }
  } else if (ability.kind === 'shape') {
    setTile(battle.grid, x, y, ability.tile);
    events.push({ type: 'terrain', x, y, tile: ability.tile, line: `${unit.name}: ${ability.name} - ice tile` });
  } else if (ability.kind === 'buff') {
    const target = unitAt(battle, x, y);
    for (const [k, v] of Object.entries(ability.status)) target.status[k] = Math.max(target.status[k] ?? 0, v);
    events.push({ type: 'guard', ids: [target.id], line: `${unit.name}: ${ability.name} - ${target.name} +2 move` });
  } else if (ability.kind === 'rally') {
    events.push({ type: 'rally', unitId: unit.id, line: `${unit.name}: Rally Horn - chain +1` });
  } else if (ability.kind === 'heal') {
    const target = unitAt(battle, x, y);
    const amount = healUnit(target, ability.heal);
    events.push({ type: 'heal', unitId: target.id, amount, x: target.x, y: target.y, line: `${unit.name} healed ${target.name} +${amount}` });
  } else if (ability.kind === 'guard') {
    const area = ability.area ? areaTiles(x, y, ability.area) : null;
    const targets = area
      ? livingUnits(battle, unit.team).filter((u) => area.some(([tx, ty]) => u.x === tx && u.y === ty))
      : ability.range[1] === 0
        ? livingUnits(battle, unit.team).filter((u) => manhattan(u.x, u.y, unit.x, unit.y) <= (ability.radius ?? 0))
        : [unitAt(battle, x, y)];
    for (const t of targets) {
      t.status.cover = Math.max(t.status.cover, ability.cover);
      if (ability.heal) healUnit(t, ability.heal);
    }
    events.push({ type: 'guard', ids: targets.map((t) => t.id), line: `${unit.name}: ${ability.name} - ${targets.length} guarded -${ability.cover}%` });
  } else if (ability.kind === 'dash') {
    events.push({ type: 'dash', unitId: unit.id, amount: ability.move, line: `${unit.name} sprints: +${ability.move} move` });
  }
  return { events, relayKind: relayKindOfAbility(ability) };
}
