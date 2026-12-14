// Enemy AI: each foe plans its next strike as a visible intent (who, from where, how hard), then carries it out on its turn.
import { basicProfile } from './abilities.js';
import { ENEMY_KINDS } from './classes.js';
import { forecastAttack, resolveAttack } from './combat-forecast.js';
import { lineOfSight, manhattan, tileAt } from './grid.js';
import { distanceField, reachableTiles } from './pathfinding.js';
import { coverAgainst, isHighGround } from './terrain.js';
import { healUnit, livingUnits, unitAt } from './units.js';

function strikeProfile(enemy) {
  const k = ENEMY_KINDS[enemy.kind];
  return { power: k.power ?? 0, acc: 0, range: k.range, push: k.push ?? 0, aoe: k.aoe ?? 0 };
}

function movePoints(enemy) {
  return Math.max(1, enemy.mov - (enemy.status.pinned ?? 0) - (enemy.status.chill ?? 0));
}

/** Tiles a strike centred on (x, y) hits: just that tile, or a plus shape for blast attackers. */
export function strikeTiles(enemy, x, y) {
  const k = ENEMY_KINDS[enemy.kind];
  const tiles = [[x, y]];
  if (k.aoe) tiles.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  return tiles;
}

/**
 * Plan what `enemy` will do on its next turn if the board stays as it is: the best strike it can reach
 * (expected damage, knockouts and the escort cart first), or an advance toward the nearest Ranger.
 * Returns {enemyId, type: 'attack'|'heal'|'advance'|'idle', path, from, targetId, tiles, dmg, hit}.
 */
export function planEnemyIntent(battle, enemy) {
  const kind = ENEMY_KINDS[enemy.kind];
  const reach = reachableTiles(battle, enemy, movePoints(enemy));
  const profile = strikeProfile(enemy);
  const foes = livingUnits(battle).filter((u) => u.team === 'ally');
  const friends = livingUnits(battle, 'enemy').filter((u) => u !== enemy && u.hp < u.maxHp);
  let best = null;
  for (const node of reach.values()) {
    const from = { x: node.x, y: node.y };
    const tileBonus = coverAgainst(tileAt(battle.grid, node.x, node.y), true) / 40 + (isHighGround(tileAt(battle.grid, node.x, node.y)) ? 0.4 : 0);
    if (kind.heals) {
      for (const f of friends) {
        const d = manhattan(node.x, node.y, f.x, f.y);
        if (d < kind.range[0] || d > kind.range[1]) continue;
        const score = Math.min(kind.heals, f.maxHp - f.hp) + tileBonus - node.cost * 0.01;
        if (!best || score > best.score) best = { score, type: 'heal', node, target: f, dmg: kind.heals, hit: 100 };
      }
      continue;
    }
    for (const t of foes) {
      const d = manhattan(node.x, node.y, t.x, t.y);
      if (d < profile.range[0] || d > profile.range[1]) continue;
      if (d > 1 && !lineOfSight(battle.grid, node.x, node.y, t.x, t.y)) continue;
      const f = forecastAttack(battle, enemy, t, profile, from, null);
      let score = (f.hit / 100) * f.dmg + tileBonus - node.cost * 0.01;
      if (f.dmg >= t.hp) score += 8;
      if (t.kind === 'cart') score += 1.5;
      if (t.inert) score += 2;
      if (!best || score > best.score) best = { score, type: 'attack', node, target: t, dmg: f.dmg, hit: f.hit };
    }
  }
  if (best) {
    return {
      enemyId: enemy.id, type: best.type, path: best.node.path, from: { x: best.node.x, y: best.node.y },
      targetId: best.target.id, tiles: best.type === 'attack' ? strikeTiles(enemy, best.target.x, best.target.y) : [[best.target.x, best.target.y]],
      dmg: best.dmg, hit: best.hit,
    };
  }
  if (kind.holds && foes.every((f) => manhattan(f.x, f.y, enemy.x, enemy.y) > 6)) {
    return { enemyId: enemy.id, type: 'idle', path: [[enemy.x, enemy.y]], from: { x: enemy.x, y: enemy.y }, tiles: [] };
  }
  return planAdvance(battle, enemy, reach, foes);
}

/** No strike in reach: walk the shortest route toward the nearest Ranger (or the objective) as far as moves allow. */
function planAdvance(battle, enemy, reach, foes) {
  const field = distanceField(battle, enemy);
  let goal = null;
  const goals = battle.mission.objective.zone && enemy.kind !== 'slinger' ? battle.mission.objective.zone.map(([x, y]) => ({ x, y, zone: true })) : [];
  for (const t of [...foes, ...goals]) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = field.get(`${t.x + dx},${t.y + dy}`);
      if (n && (!goal || n.cost < goal.cost)) goal = n;
    }
  }
  if (!goal) return { enemyId: enemy.id, type: 'idle', path: [[enemy.x, enemy.y]], from: { x: enemy.x, y: enemy.y }, tiles: [] };
  let stop = goal.path[0];
  for (const step of goal.path) {
    const node = reach.get(`${step[0]},${step[1]}`);
    if (node && !unitAt(battle, step[0], step[1])) stop = step;
    else if (!node && step !== goal.path[0]) break;
  }
  const node = reach.get(`${stop[0]},${stop[1]}`) ?? { path: [[enemy.x, enemy.y]], x: enemy.x, y: enemy.y };
  return { enemyId: enemy.id, type: 'advance', path: node.path, from: { x: node.x, y: node.y }, tiles: [] };
}

/**
 * Carry out the enemy's turn: re-plan against the board as it is now, walk, then strike every intent tile
 * (whoever stands there takes it). Returns the events to show.
 */
export function executeEnemyTurn(battle, enemy) {
  const intent = planEnemyIntent(battle, enemy);
  const events = [];
  const last = intent.path[intent.path.length - 1];
  if (last && (last[0] !== enemy.x || last[1] !== enemy.y)) {
    events.push({ type: 'move', unitId: enemy.id, path: intent.path });
    enemy.x = last[0];
    enemy.y = last[1];
  }
  const kind = ENEMY_KINDS[enemy.kind];
  if (kind.boss && !enemy.overdrive && enemy.hp <= enemy.maxHp / 2) {
    enemy.overdrive = true;
    enemy.atk += 2;
    enemy.mov += 1;
    events.push({ type: 'overdrive', unitId: enemy.id, line: `${enemy.name} OVERDRIVE: +2 ATK, +1 move` });
  }
  if (intent.type === 'heal') {
    const t = unitAt(battle, intent.tiles[0][0], intent.tiles[0][1]);
    if (t) {
      const amount = healUnit(t, kind.heals);
      events.push({ type: 'heal', unitId: t.id, amount, x: t.x, y: t.y, line: `${enemy.name} patched ${t.name} +${amount}` });
    }
  } else if (intent.type === 'attack') {
    const profile = strikeProfile(enemy);
    for (const [x, y] of intent.tiles) {
      const t = unitAt(battle, x, y);
      if (!t || t === enemy || !enemy.alive) continue;
      if (kind.aoe && t.team === 'enemy') continue;
      const result = resolveAttack(battle, enemy, t, profile, x === intent.tiles[0][0] && y === intent.tiles[0][1] ? basicProfile(t) : null, kind.verb ?? 'hit');
      events.push({ type: 'attack', result, line: result.line });
      if (result.counterLine) events.push({ type: 'counter', result: result.counter, attackerId: t.id, targetId: enemy.id, line: result.counterLine });
    }
  }
  return events;
}
