// The battle screen's controller: turns commands into moves and abilities, keeps selection, undo and end-turn confirm, paces enemy turns, plays events as effects and sound.
import { ABILITIES, abilitiesOf, abilityTargets, attackProfile, basicProfile, canTarget } from './abilities.js';
import { forecastAttack } from './combat-forecast.js';
import { upcomingTurns } from './turn-order.js';
import { chooseBotPlan } from './autoplay-bot.js';
import { activeBonus, activeReach, activeUnit, drainEvents, endActivation, moveActive, runEnemyActivation, snapshotBattle, useAbility } from './battle-engine.js';
import { addBanner, addFlash, addFloater, addMoveTween, addSpark, addTrail, effectsBusy } from './effects.js';
import { planEnemyIntent } from './enemy-ai.js';
import { LAYOUT, screenToTile, tileToScreen } from './render-board.js';
import { unitAt, unitById } from './units.js';

const ENEMY_PAUSE = 0.35;
const BOT_PAUSE = 0.45;

export function createBattleController(battle, fx, audio, autoplay = false) {
  const ctl = { battle, fx, audio, autoplay, cursor: { x: 0, y: 0 }, abilityId: null, pending: null, confirmEnd: false, undo: null, inspectId: null, wait: 0.4, version: 0, intents: [], intentsVersion: -1, botPlan: null };
  focusActive(ctl);
  playEvents(ctl, drainEvents(battle));
  return ctl;
}

/** Point the cursor at the active unit and reset its ability choice to its first (basic) ability. */
function focusActive(ctl) {
  const u = activeUnit(ctl.battle);
  if (!u) return;
  ctl.cursor = { x: u.x, y: u.y };
  ctl.abilityId = u.team === 'ally' ? abilitiesOf(u)[0]?.id ?? null : null;
  ctl.pending = null;
  ctl.confirmEnd = false;
  ctl.undo = null;
  ctl.inspectId = null;
}

function changed(ctl) {
  ctl.version += 1;
}

/** Turn engine events into animation, numbers and sound; later events wait for earlier moves to finish. */
export function playEvents(ctl, events) {
  const { fx, audio, battle } = ctl;
  let delay = 0;
  const center = (x, y) => {
    const [px, py] = tileToScreen(x, y);
    return [px + LAYOUT.tile / 2, py + LAYOUT.tile / 2];
  };
  for (const e of events) {
    if (e.type === 'move') {
      delay += addMoveTween(fx, e.unitId, e.path);
      audio.play('move');
    } else if (e.type === 'attack' || e.type === 'counter') {
      const r = e.result;
      const attacker = unitById(battle, e.type === 'attack' ? r.attackerId : e.attackerId);
      const tx = e.type === 'attack' ? r.x : r.x;
      const ty = e.type === 'attack' ? r.y : r.y;
      const high = Boolean(unitById(battle, e.type === 'attack' ? r.targetId : e.targetId)?.boss);
      if (attacker) addTrail(fx, center(attacker.x, attacker.y), center(tx, ty), r.hit ? '#ffffff' : '#c5d3e0');
      if (r.hit) {
        addFloater(fx, tx, ty, `${r.crit ? 'CRIT ' : ''}-${r.dmg}`, r.crit ? 'crit' : 'damage', delay, null, high);
        addFlash(fx, tx, ty, '#ffffff', delay);
        fx.shake = r.crit || r.killed ? 8 : 4;
        audio.play(r.killed ? 'ko' : r.crit ? 'crit' : 'hit');
      } else {
        addFloater(fx, tx, ty, 'MISS', 'miss', delay, r.reasonText ?? null, high);
        audio.play('miss');
      }
      delay += 0.25;
    } else if (e.type === 'heal') {
      addFloater(fx, e.x, e.y, `+${e.amount}`, 'heal', delay);
      audio.play('heal');
    } else if (e.type === 'burn') {
      addFloater(fx, e.x, e.y, `-${e.amount}`, 'burn', delay);
      audio.play('hit');
    } else if (e.type === 'terrain') {
      addFlash(fx, e.x, e.y, e.tile === 'fire' ? '#ff7a1a' : '#bdf3ff', delay);
      audio.play(e.tile === 'fire' ? 'hit' : 'guard');
    } else if (e.type === 'overdrive') {
      fx.shake = 8;
      audio.play('crit');
    } else if (e.type === 'guard') {
      for (const id of e.ids) {
        const u = unitById(battle, id);
        if (u) addFlash(fx, u.x, u.y, '#9cc2ff', delay);
      }
      audio.play('guard');
    } else if (e.type === 'relay') {
      const from = unitById(battle, e.fromId);
      const to = unitById(battle, e.toId);
      if (from && to) addSpark(fx, center(from.x, from.y), center(to.x, to.y));
      addBanner(fx);
      audio.play('relay');
    } else if (e.type === 'outcome') {
      audio.play(e.outcome === 'victory' ? 'victory' : 'defeat');
    } else if (e.type === 'activate') {
      const u = unitById(battle, e.unitId);
      if (u && u.team === 'enemy') audio.play('enemy');
    }
  }
  changed(ctl);
}

/** Every enemy's planned strike, recomputed only when the board changed. */
export function currentIntents(ctl) {
  if (ctl.intentsVersion !== ctl.version) {
    const b = ctl.battle;
    ctl.intents = b.outcome ? [] : b.units.filter((u) => u.alive && u.team === 'enemy').map((e) => planEnemyIntent(b, e));
    ctl.intentsVersion = ctl.version;
  }
  return ctl.intents;
}

function selectedAbility(ctl) {
  return ctl.abilityId ? ABILITIES[ctl.abilityId] : null;
}

function finishIfDone(ctl) {
  const a = ctl.battle.active;
  if (a && a.acted && (a.moved || !canMoveAgain(ctl))) endActivation(ctl.battle);
}

function canMoveAgain(ctl) {
  const a = ctl.battle.active;
  return a && !a.moved && a.moveLeft > 0;
}

function afterAction(ctl) {
  const before = ctl.battle.active?.unitId;
  finishIfDone(ctl);
  playEvents(ctl, drainEvents(ctl.battle));
  if (ctl.battle.active?.unitId !== before) {
    focusActive(ctl);
    ctl.wait = ENEMY_PAUSE;
  }
}

/** Use the selected (or first fitting) ability on (x, y), or move there, or inspect what stands there. */
function actAt(ctl, x, y) {
  const b = ctl.battle;
  const u = activeUnit(b);
  if (!u || u.team !== 'ally' || b.outcome) return;
  const bonus = activeBonus(b);
  const a = b.active;
  const sel = selectedAbility(ctl);
  if (ctl.pending && ctl.pending.x === x && ctl.pending.y === y && sel) {
    if (useAbility(b, sel.id, x, y)) {
      ctl.pending = null;
      afterAction(ctl);
    }
    return;
  }
  if (!a.acted) {
    const fits = [sel, ...abilitiesOf(u)].filter(Boolean).find((ab) => canTarget(b, u, ab, x, y, bonus.range) && !(ab.range[1] === 0 && (x !== u.x || y !== u.y)));
    if (fits) {
      ctl.abilityId = fits.id;
      ctl.pending = { x, y };
      ctl.audio.play('select');
      changed(ctl);
      return;
    }
  }
  if (!a.moved) {
    const snap = snapshotBattle(b);
    if (moveActive(b, x, y)) {
      ctl.undo = snap;
      ctl.pending = null;
      ctl.cursor = { x, y };
      afterAction(ctl);
      return;
    }
  }
  const other = unitAt(b, x, y);
  if (other) ctl.inspectId = other.id;
  else ctl.audio.play('error');
}

function undoMove(ctl) {
  const b = ctl.battle;
  if (!ctl.undo || !b.active || b.active.acted || !b.active.moved) return;
  const snap = structuredClone(ctl.undo);
  for (const k of Object.keys(snap)) b[k] = snap[k];
  ctl.undo = null;
  ctl.pending = null;
  const u = activeUnit(b);
  ctl.cursor = { x: u.x, y: u.y };
  b.log.push({ text: `${u.name}: move undone`, round: b.round, kind: 'undo' });
  ctl.audio.play('select');
  changed(ctl);
}

function endTurnNow(ctl) {
  ctl.confirmEnd = false;
  endActivation(ctl.battle);
  playEvents(ctl, drainEvents(ctl.battle));
  focusActive(ctl);
  ctl.wait = ENEMY_PAUSE;
}

/** Handle one input command on the battle screen. */
export function handleBattleCommand(ctl, cmd) {
  const b = ctl.battle;
  if (cmd.type === 'mute') {
    ctl.audio.toggleMute();
    return;
  }
  if (cmd.type === 'legend') {
    ctl.showLegend = !ctl.showLegend;
    return;
  }
  if (b.outcome) return;
  const u = activeUnit(b);
  const mine = u && u.team === 'ally' && !ctl.autoplay;
  if (ctl.confirmEnd) {
    if (cmd.type === 'confirm' || cmd.type === 'end' || (cmd.type === 'click' && cmd.x < 640)) endTurnNow(ctl);
    else if (cmd.type === 'cancel' || cmd.type === 'click') ctl.confirmEnd = false;
    return;
  }
  if (cmd.type === 'hover' || cmd.type === 'click') {
    const tile = screenToTile(b, cmd.x, cmd.y);
    if (tile) {
      ctl.cursor = { x: tile[0], y: tile[1] };
      if (cmd.type === 'click' && mine) actAt(ctl, tile[0], tile[1]);
      else if (cmd.type === 'click') {
        const other = unitAt(b, tile[0], tile[1]);
        ctl.inspectId = other ? other.id : null;
      }
    } else if (cmd.type === 'click' && mine) {
      const ab = abilityButtonAt(cmd.x, cmd.y);
      if (ab !== null) chooseAbility(ctl, ab);
    }
    return;
  }
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  if (dirs[cmd.type]) {
    const [dx, dy] = dirs[cmd.type];
    ctl.cursor = { x: Math.max(0, Math.min(b.grid.w - 1, ctl.cursor.x + dx)), y: Math.max(0, Math.min(b.grid.h - 1, ctl.cursor.y + dy)) };
    ctl.audio.play('cursor');
    return;
  }
  if (cmd.type === 'tab') {
    const list = b.units.filter((v) => v.alive).sort((p, q) => (p.team === q.team ? p.id - q.id : p.team === 'ally' ? -1 : 1));
    const cur = list.findIndex((v) => v.x === ctl.cursor.x && v.y === ctl.cursor.y);
    const next = list[(cur + (cmd.shift ? list.length - 1 : 1)) % list.length];
    if (next) {
      ctl.cursor = { x: next.x, y: next.y };
      ctl.inspectId = next.id;
      ctl.audio.play('cursor');
    }
    return;
  }
  if (!mine) return;
  if (cmd.type === 'confirm') actAt(ctl, ctl.cursor.x, ctl.cursor.y);
  else if (cmd.type === 'cancel') {
    if (ctl.pending) ctl.pending = null;
    else {
      ctl.abilityId = abilitiesOf(u)[0]?.id ?? null;
      ctl.cursor = { x: u.x, y: u.y };
    }
  } else if (cmd.type === 'end') {
    ctl.confirmEnd = true;
  } else if (cmd.type === 'undo') undoMove(ctl);
  else if (cmd.type.startsWith('ability')) chooseAbility(ctl, Number(cmd.type.slice(7)) - 1);
}

function chooseAbility(ctl, index) {
  const u = activeUnit(ctl.battle);
  const ab = abilitiesOf(u)[index];
  if (!ab || ctl.battle.active.acted) return;
  if ((u.cooldowns[ab.id] ?? 0) > 0) {
    ctl.audio.play('error');
    return;
  }
  ctl.abilityId = ab.id;
  ctl.pending = ab.range[1] === 0 ? { x: u.x, y: u.y } : null;
  if (ab.range[1] === 0) ctl.cursor = { x: u.x, y: u.y };
  ctl.audio.play('select');
}

/** Which ability row (0-2) of the side panel is at a screen point, or null. */
export function abilityButtonAt(x, y) {
  const top = LAYOUT.boardY + 248;
  if (x < LAYOUT.panelX || x > LAYOUT.panelX + LAYOUT.panelW || y < top) return null;
  const i = Math.floor((y - top) / 46);
  return i >= 0 && i < 3 ? i : null;
}

/** Advance the controller: run enemy turns (and bot turns in autoplay) once animations settle. */
export function updateBattleController(ctl, dt) {
  const b = ctl.battle;
  if (b.outcome || effectsBusy(ctl.fx)) return;
  ctl.wait -= dt;
  if (ctl.wait > 0) return;
  const u = activeUnit(b);
  if (!u) return;
  if (u.team === 'enemy') {
    runEnemyActivation(b);
    playEvents(ctl, drainEvents(b));
    focusActive(ctl);
    ctl.wait = ENEMY_PAUSE;
  } else if (ctl.autoplay) {
    const plan = chooseBotPlan(b);
    if (plan.move) moveActive(b, plan.move[0], plan.move[1]);
    if (plan.ability) useAbility(b, plan.ability.id, plan.target[0], plan.target[1]);
    if (b.active) endActivation(b);
    playEvents(ctl, drainEvents(b));
    focusActive(ctl);
    ctl.wait = BOT_PAUSE;
  }
}

/**
 * What the board should show right now: reachable tiles, attack range, path, forecast and intents.
 * The attack range is drawn from the hovered move tile, so a move previews what it will reach.
 */
export function battleView(ctl) {
  const b = ctl.battle;
  const u = activeUnit(b);
  const view = { active: u, moveTiles: [], attackTiles: [], friendlyRange: false, path: null, forecast: null, forecastAt: null, intents: currentIntents(ctl), bonus: activeBonus(b) };
  if (!u || u.team !== 'ally' || b.outcome) return view;
  const a = b.active;
  const reach = activeReach(b);
  if (!a.moved) view.moveTiles = [...reach.values()].map((n) => [n.x, n.y]);
  const sel = selectedAbility(ctl);
  const hoverNode = !a.moved ? reach.get(`${ctl.cursor.x},${ctl.cursor.y}`) : null;
  const from = hoverNode && !unitAt(b, ctl.cursor.x, ctl.cursor.y) ? hoverNode : { x: u.x, y: u.y };
  if (hoverNode && hoverNode.path.length > 1) view.path = hoverNode.path;
  if (sel && !a.acted) {
    const home = { x: u.x, y: u.y };
    u.x = from.x;
    u.y = from.y;
    view.attackTiles = sel.range[1] === 0 ? [[u.x, u.y]] : abilityTargets(b, u, sel, view.bonus.range);
    u.x = home.x;
    u.y = home.y;
    view.friendlyRange = sel.kind !== 'attack';
  }
  const target = ctl.pending ?? ctl.cursor;
  const victim = unitAt(b, target.x, target.y);
  if (sel && sel.kind === 'attack' && victim && victim.team === 'enemy' && canTarget(b, u, sel, target.x, target.y, view.bonus.range)) {
    view.forecast = forecastAttack(b, u, victim, attackProfile(sel, view.bonus.dmg), u, basicProfile(victim));
    view.forecastAt = [target.x, target.y];
    view.forecastTitle = `${u.name} ${sel.name} > ${victim.name}${ctl.pending ? ' · ENTER to fire' : ''}`;
    view.forecastAct = sel.name;
    const queue = upcomingTurns(b, 30);
    const at = queue.findIndex((t, i) => i > 0 && t.id === victim.id);
    view.targetNextIn = at > 0 ? at - 1 : null;
  }
  return view;
}
