// Units on the board: creation from a class or enemy kind, lookup by tile, damage, healing and statuses.
import { classDef } from './classes.js';

/** The status effects a unit can carry (statuses shown as icons on the board). `guarded` is status.cover. */
export const STATUS_EFFECTS = ['burn', 'chill', 'pinned', 'guarded', 'marked', 'shaken'];

/** Make a unit of a class (ally) or enemy kind, with optional roster upgrades `bonus` ({hp, atk, mov, acc}). */
export function createUnit(id, kindId, team, x, y, bonus = {}, name = null) {
  const def = classDef(kindId);
  const hp = def.hp + (bonus.hp ?? 0);
  return {
    id,
    kind: kindId,
    name: name ?? def.name,
    team,
    x,
    y,
    hp,
    maxHp: hp,
    atk: def.atk + (bonus.atk ?? 0),
    def: def.def + (bonus.def ?? 0),
    mov: def.mov + (bonus.mov ?? 0),
    spd: def.spd,
    acc: def.acc + (bonus.acc ?? 0),
    crit: def.crit,
    boss: def.boss === true,
    alive: true,
    status: { cover: 0, pinned: 0, marked: 0, burn: 0, chill: 0, shaken: 0 },
    cooldowns: {},
  };
}

export function unitById(battle, id) {
  return battle.units.find((u) => u.id === id) ?? null;
}

/** The living unit standing on (x, y), or null. */
export function unitAt(battle, x, y) {
  for (const u of battle.units) if (u.alive && u.x === x && u.y === y) return u;
  return null;
}

export function livingUnits(battle, team) {
  return battle.units.filter((u) => u.alive && (team === undefined || u.team === team));
}

/** Take `amount` damage; returns true when this blow knocked the unit out. */
export function damageUnit(unit, amount) {
  if (!unit.alive) return false;
  unit.hp = Math.max(0, unit.hp - amount);
  if (unit.hp === 0) {
    unit.alive = false;
    return true;
  }
  return false;
}

/** Heal up to max HP; returns the HP actually restored. */
export function healUnit(unit, amount) {
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + amount);
  return unit.hp - before;
}

export function isEnemyOf(a, b) {
  return a.team !== b.team;
}
