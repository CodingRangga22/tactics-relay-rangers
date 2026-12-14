// The battle rules loop: set up a mission, run rounds and activations, apply moves, abilities, terrain and relays, decide the end.
import { ABILITIES, abilitiesOf, canTarget, effectiveRange, resolveAbility } from './abilities.js';
import { executeEnemyTurn } from './enemy-ai.js';
import { createGrid, manhattan, tileAt } from './grid.js';
import { advanceCart, evaluateObjective } from './missions.js';
import { reachableTiles } from './pathfinding.js';
import { passRelay, relayKindForActivation, relayLabel, relayNumbers, relaySpent } from './relay-bonus.js';
import { turnStartEffect } from './terrain.js';
import { buildRoundOrder, nextAllyAfterCurrent } from './turn-order.js';
import { createUnit, damageUnit, healUnit, unitAt, unitById } from './units.js';

/** Difficulty settings: Raider HP and accuracy multipliers (NORMAL is the balanced campaign). */
export const DIFFICULTIES = {
  easy: { id: 'easy', label: 'EASY', hp: 0.75, acc: -5 },
  normal: { id: 'normal', label: 'NORMAL', hp: 1, acc: 0 },
  hard: { id: 'hard', label: 'HARD', hp: 1.25, acc: 5 },
};

/** Start a battle: `squad` lists {kind, name, bonus} per ally slot of the mission (in mission order). */
export function createBattle(mission, squad, seed, difficulty = 'normal') {
  const battle = {
    mission,
    difficulty: DIFFICULTIES[difficulty] ? difficulty : 'normal',
    grid: createGrid(mission.map),
    units: [],
    nextId: 1,
    round: 0,
    order: [],
    turnPos: 0,
    rng: seed | 0,
    relay: null,
    active: null,
    log: [],
    events: [],
    outcome: null,
    cartStep: 0,
    chainLinks: [],
    stats: { bestChain: 0, relays: 0, kos: 0, lost: 0, activations: 0 },
  };
  mission.allies.forEach(([kind, x, y], i) => {
    const hero = squad[i] ?? { kind, name: null, bonus: {} };
    addUnit(battle, hero.kind ?? kind, 'ally', x, y, hero.bonus, hero.name);
  });
  for (const [kind, x, y] of mission.neutrals ?? []) addUnit(battle, kind, 'ally', x, y).inert = true;
  for (const [kind, x, y] of mission.enemies) addUnit(battle, kind, 'enemy', x, y);
  startRound(battle);
  return battle;
}

function addUnit(battle, kind, team, x, y, bonus, name) {
  const u = createUnit(battle.nextId, kind, team, x, y, bonus, name);
  const diff = DIFFICULTIES[battle.difficulty];
  if (team === 'enemy' && diff.hp !== 1) {
    u.maxHp = Math.max(1, Math.round(u.maxHp * diff.hp));
    u.hp = u.maxHp;
  }
  if (team === 'enemy') u.acc += diff.acc;
  battle.nextId += 1;
  battle.units.push(u);
  return u;
}

function emit(battle, event) {
  battle.events.push(event);
  if (event.line) battle.log.push({ text: event.line, round: battle.round, kind: event.type });
}

/** The nearest free, passable tile to (x, y) (for reinforcements arriving on a crowded edge). */
function freeTileNear(battle, x, y) {
  for (let r = 0; r < 6; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) !== r) continue;
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= battle.grid.w || ty >= battle.grid.h) continue;
        if (tileAt(battle.grid, tx, ty) === 'wall' || unitAt(battle, tx, ty)) continue;
        return [tx, ty];
      }
    }
  }
  return null;
}

function startRound(battle) {
  battle.round += 1;
  for (const wave of battle.mission.waves) {
    if (wave.round !== battle.round) continue;
    const names = [];
    for (const [kind, x, y] of wave.units) {
      const spot = freeTileNear(battle, x, y);
      if (spot) names.push(addUnit(battle, kind, 'enemy', spot[0], spot[1]).name);
    }
    if (names.length) emit(battle, { type: 'wave', line: `Reinforcements! ${names.join(', ')}` });
  }
  battle.order = buildRoundOrder(battle.units);
  battle.turnPos = 0;
  emit(battle, { type: 'round', round: battle.round });
  beginActivation(battle);
}

function endRound(battle) {
  const rolled = advanceCart(battle);
  if (rolled) emit(battle, { type: 'cart', line: `Cart rolls ${rolled} tile${rolled > 1 ? 's' : ''}` });
  else if (rolled === 0) emit(battle, { type: 'cart', line: 'Cart blocked: clear the road!' });
  const end = evaluateObjective(battle, 'roundEnd');
  if (end) return finish(battle, end);
  startRound(battle);
}

function finish(battle, end) {
  battle.outcome = end;
  battle.active = null;
  emit(battle, { type: 'outcome', outcome: end.outcome, line: `${end.outcome === 'victory' ? 'VICTORY' : 'DEFEAT'}: ${end.reason}` });
}

/** The unit whose activation it is, or null. */
export function activeUnit(battle) {
  return battle.active ? unitById(battle, battle.active.unitId) : null;
}

/** The relay bonus numbers the active unit holds right now. */
export function activeBonus(battle) {
  const a = battle.active;
  if (!a || !a.received) return relayNumbers(null);
  return relayNumbers(a.received);
}

function beginActivation(battle) {
  while (battle.turnPos < battle.order.length) {
    const unit = unitById(battle, battle.order[battle.turnPos]);
    if (unit && unit.alive) break;
    battle.turnPos += 1;
  }
  if (battle.turnPos >= battle.order.length) return endRound(battle);
  const unit = unitById(battle, battle.order[battle.turnPos]);
  const received = battle.relay && battle.relay.toId === unit.id ? battle.relay : null;
  if (battle.relay && !unitById(battle, battle.relay.toId)?.alive) battle.relay = null;
  const bonus = relayNumbers(received);
  let mov = unit.mov - (unit.status.pinned ?? 0) - (unit.status.chill ?? 0) + (unit.status.haste ?? 0) + bonus.move;
  unit.status.pinned = 0;
  unit.status.chill = 0;
  unit.status.haste = 0;
  unit.status.cover = bonus.cover;
  unit.status.marked = 0;
  for (const k of Object.keys(unit.cooldowns)) unit.cooldowns[k] = Math.max(0, unit.cooldowns[k] - 1);
  battle.active = { unitId: unit.id, moved: false, acted: false, moveLeft: Math.max(1, mov), baseMove: Math.max(1, mov - bonus.move), received, relayKind: null, spent: null, startX: unit.x, startY: unit.y };
  battle.stats.activations += 1;
  if (unit.status.burn > 0) {
    unit.status.burn -= 1;
    const ko = damageUnit(unit, 2);
    emit(battle, { type: 'burn', unitId: unit.id, amount: 2, x: unit.x, y: unit.y, line: `${unit.name} burning: 2${ko ? ' KO!' : ''}` });
    if (ko) return endActivation(battle);
  }
  const effect = turnStartEffect(tileAt(battle.grid, unit.x, unit.y));
  if (effect && effect.kind === 'burn') {
    const ko = damageUnit(unit, effect.amount);
    emit(battle, { type: 'burn', unitId: unit.id, amount: effect.amount, x: unit.x, y: unit.y, line: `${unit.name} burns for ${effect.amount}${ko ? ' and is knocked out' : ''}` });
    if (ko) return endActivation(battle);
  } else if (effect && effect.kind === 'heal' && unit.hp < unit.maxHp) {
    const amount = healUnit(unit, effect.amount);
    emit(battle, { type: 'heal', unitId: unit.id, amount, x: unit.x, y: unit.y, line: `${unit.name} rests in the glade +${amount}` });
  }
  emit(battle, { type: 'activate', unitId: unit.id });
}

/** Tiles the active unit may still move to (empty map once it has moved). */
export function activeReach(battle) {
  const a = battle.active;
  const unit = activeUnit(battle);
  if (!a || !unit || a.moved) return new Map([[`${unit?.x},${unit?.y}`, { x: unit?.x, y: unit?.y, cost: 0, path: [] }]]);
  return reachableTiles(battle, unit, a.moveLeft);
}

/** Move the active unit to (x, y) along its shortest path. Returns the path, or null if it cannot go there. */
export function moveActive(battle, x, y) {
  const a = battle.active;
  const unit = activeUnit(battle);
  if (!a || !unit || a.moved) return null;
  const node = activeReach(battle).get(`${x},${y}`);
  if (!node || (node.x === unit.x && node.y === unit.y)) return null;
  unit.x = node.x;
  unit.y = node.y;
  a.moved = true;
  a.moveLeft -= node.cost;
  if (a.received && a.received.kind === 'move' && node.cost > a.baseMove) a.spent = 'move';
  emit(battle, { type: 'move', unitId: unit.id, path: node.path });
  return node.path;
}

/** Use one of the active ally's abilities at (x, y). Returns true when it resolved. */
export function useAbility(battle, abilityId, x, y) {
  const a = battle.active;
  const unit = activeUnit(battle);
  const ability = ABILITIES[abilityId];
  if (!a || !unit || a.acted || !ability) return false;
  if (!abilitiesOf(unit).includes(ability)) return false;
  const bonus = activeBonus(battle);
  if (!canTarget(battle, unit, ability, x, y, bonus.range)) return false;
  const dist = manhattan(unit.x, unit.y, x, y);
  const baseMax = effectiveRange(battle, unit, ability, 0)[1];
  const { events, relayKind } = resolveAbility(battle, unit, ability, x, y, bonus);
  if (a.received) {
    const kind = a.received.kind;
    if (kind === 'power' && events.some((e) => e.type === 'attack' && e.result.hit)) a.spent = 'power';
    if (kind === 'reach' && dist > baseMax) a.spent = 'reach';
    if (kind === 'cover' && (ability.kind === 'guard' || ability.kind === 'heal' || ability.kind === 'buff')) a.spent = 'cover';
  }
  if (ability.kind === 'rally') a.rallied = true;
  for (const e of events) {
    emit(battle, e);
    if (e.type === 'attack' && e.result.killed) battle.stats.kos += 1;
  }
  a.acted = true;
  a.relayKind = relayKind;
  a.actName = ability.name;
  if (ability.kind === 'dash') {
    a.moved = false;
    a.moveLeft += ability.move;
  }
  return true;
}

/** True when the active ally may still do something this activation. */
export function canStillAct(battle) {
  const a = battle.active;
  return Boolean(a && (!a.acted || !a.moved));
}

/** Close the active unit's activation: pass its relay to the next ally, check the objective, start the next unit. */
export function endActivation(battle) {
  const a = battle.active;
  const unit = activeUnit(battle);
  if (!a) return;
  if (unit && unit.team === 'ally' && unit.alive) {
    const kind = relayKindForActivation(a);
    const next = nextAllyAfterCurrent(battle);
    battle.relay = passRelay(kind, unit, next, a.received, relaySpent(a.received, a), a.rallied ? 1 : 0);
    if (battle.relay) {
      battle.stats.relays += 1;
      battle.stats.bestChain = Math.max(battle.stats.bestChain, battle.relay.chain);
      // The chain's story for the relay plan ribbon: who did what and what it handed on.
      const link = { name: unit.name, act: a.actName ?? 'Move', label: relayLabel(battle.relay), fromId: unit.id, toId: next.id };
      battle.chainLinks = battle.relay.chain > 1 ? [...battle.chainLinks, link].slice(-6) : [link];
      const nums = relayNumbers(battle.relay);
      if (nums.cover && next) next.status.cover = Math.max(next.status.cover, nums.cover);
      emit(battle, { type: 'relay', fromId: unit.id, toId: next.id, kind, chain: battle.relay.chain, line: `RELAY ${unit.name} > ${next.name}${battle.relay.chain > 1 ? ` (chain x${battle.relay.chain})` : ''}` });
    } else if (a.received) {
      battle.chainLinks = [];
      emit(battle, { type: 'chainbreak', line: `${unit.name} waited: relay chain broken` });
    }
  } else if (unit && unit.team === 'ally' && !unit.alive && a.received) {
    battle.relay = null;
  }
  for (const u of battle.units) if (!u.alive && !u.counted) {
    u.counted = true;
    if (u.team === 'ally' && !u.inert) battle.stats.lost += 1;
  }
  if (unit) unit.status.shaken = 0;
  battle.active = null;
  const end = evaluateObjective(battle, 'action');
  if (end) return finish(battle, end);
  battle.turnPos += 1;
  beginActivation(battle);
}

/** Run the current enemy's whole turn (plan, walk, strike) and close it. */
export function runEnemyActivation(battle) {
  const unit = activeUnit(battle);
  if (!unit || unit.team !== 'enemy') return;
  for (const e of executeEnemyTurn(battle, unit)) emit(battle, e);
  endActivation(battle);
}

/** Copy the whole battle (plain data) for undo. */
export function snapshotBattle(battle) {
  return structuredClone({ ...battle, events: [] });
}

/** Take and clear the events emitted since the last call. */
export function drainEvents(battle) {
  const out = battle.events;
  battle.events = [];
  return out;
}
