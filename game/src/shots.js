// Screenshot scenes behind ?shot=cover|terrain|combo|victory: each plays the real rules with the autoplay bot from a fixed seed to a telling moment, then freezes the UI there.
import { activeUnit, createBattle, drainEvents, runEnemyActivation } from './battle-engine.js';
import { abilitiesOf, abilityTargets, canTarget } from './abilities.js';
import { playBotActivation } from './autoplay-bot.js';
import { applyUpgrade, createCampaign, markCleared, offerUpgrades, squadFor } from './campaign.js';
import { addBanner, addFloater, createEffects } from './effects.js';
import { MISSIONS } from './missions.js';
import { createBattleController } from './player-controller.js';
import { mixSeed } from './random.js';
import { unitById } from './units.js';

/** Play one activation (bot for the Rangers, AI for the Raiders); returns its events. */
function stepBattle(battle) {
  const u = activeUnit(battle);
  if (!u) return [];
  if (u.team === 'enemy') runEnemyActivation(battle);
  else playBotActivation(battle);
  return drainEvents(battle);
}

function newBattle(campaign, index, seed) {
  const mission = MISSIONS[index];
  return createBattle(mission, squadFor(campaign, mission), mixSeed(seed, index));
}

/** Freeze the floating numbers of `events` at `age` seconds, as they look mid-animation. */
function freezeFloaters(fx, events, age, battle) {
  for (const e of events) {
    if (e.type !== 'attack') continue;
    const r = e.result;
    // Over the unit where it stands now (a push may have moved it since the blow).
    const t = unitById(battle, r.targetId);
    const [x, y] = t && t.alive ? [t.x, t.y] : [r.x, r.y];
    const high = Boolean(t?.boss);
    if (r.hit) addFloater(fx, x, y, `${r.crit ? 'CRIT ' : ''}-${r.dmg}`, r.crit ? 'crit' : 'damage', 0, null, high);
    else addFloater(fx, x, y, 'MISS', 'miss', 0, r.reasonText, high);
  }
  for (const f of fx.floaters) f.t = age;
}

function battleApp(campaign, battle, events, age = 0.3) {
  const fx = createEffects();
  freezeFloaters(fx, events, age, battle);
  const ctl = createBattleController(battle, fx, { play() {}, toggleMute() {}, muted: false });
  for (const f of fx.floaters) f.t = age;
  fx.tweens.clear();
  fx.sparks.length = 0;
  fx.trails.length = 0;
  fx.flashes.length = 0;
  return { screen: 'battle', campaign, ctl, fx, time: 0.2, selected: 0 };
}

/**
 * Cover: mid-battle on Sunny Meadow. A Ranger is up with its move range, its attack range and a forecast on a
 * foe, the last ally's hit still floating, the relay badge riding the turn-order bar.
 */
function coverScene(seed) {
  const campaign = createCampaign(seed);
  for (let s = 0; s < 80; s += 1) {
    const battle = newBattle(campaign, 0, seed + s * 7919);
    let lastAllyEvents = [];
    for (let step = 0; step < 40 && !battle.outcome; step += 1) {
      const u = activeUnit(battle);
      if (u && u.team === 'ally' && battle.round >= 2) {
        const allies = battle.units.filter((v) => v.alive && v.team === 'ally').length;
        const foes = battle.units.filter((v) => v.alive && v.team === 'enemy').length;
        const hit = lastAllyEvents.find((e) => e.type === 'attack' && e.result.hit && unitById(battle, e.result.targetId)?.alive);
        const basic = abilitiesOf(u)[0];
        const targets = abilityTargets(battle, u, basic).filter(([x, y]) => canTarget(battle, u, basic, x, y));
        if (allies >= 4 && foes >= 4 && hit && targets.length && battle.relay && battle.relay.toId === u.id && battle.relay.chain >= (s < 60 ? 2 : 1)) {
          const app = battleApp(campaign, battle, [hit], 0.28);
          const [tx, ty] = targets.find(([x, y]) => !(x === hit.result.x && y === hit.result.y)) ?? targets[0];
          app.ctl.cursor = { x: tx, y: ty };
          app.ctl.pending = null;
          app.showStrip = true;
          return app;
        }
      }
      const events = stepBattle(battle);
      if (u && u.team === 'ally') lastAllyEvents = events;
    }
  }
  return battleApp(campaign, newBattle(campaign, 0, seed), []);
}

/** Terrain: Windmill Hill mid-mission with the terrain legend open, the hold objective and foes left. */
function terrainScene(seed) {
  const campaign = createCampaign(seed);
  const battle = newBattle(campaign, 1, seed);
  for (let step = 0; step < 60 && !battle.outcome; step += 1) {
    const u = activeUnit(battle);
    if (u && u.team === 'ally' && battle.round >= 2) break;
    stepBattle(battle);
  }
  const app = battleApp(campaign, battle, []);
  app.ctl.showLegend = true;
  const u = activeUnit(battle);
  if (u) app.ctl.cursor = { x: u.x, y: u.y };
  return app;
}

/** Combo: a relay chain of 3+ resolving across allies, with a miss and its reason on the board and in the log. */
function comboScene(seed) {
  const campaign = createCampaign(seed);
  for (let s = 0; s < 60; s += 1) {
    const battle = newBattle(campaign, s % 2, seed + s * 104729);
    let missSeen = null;
    for (let step = 0; step < 80 && !battle.outcome; step += 1) {
      const u = activeUnit(battle);
      const events = stepBattle(battle);
      for (const e of events) if (e.type === 'attack' && !e.result.hit && /cover|uphill|water|guarded/.test(e.result.reasonText ?? '')) missSeen = { e, at: battle.log.length };
      const relay = events.find((e) => e.type === 'relay' && e.chain >= 3);
      if (relay && missSeen && battle.log.length - missSeen.at < 5 && u && u.team === 'ally') {
        const shown = events.filter((e) => e.type === 'attack');
        const app = battleApp(campaign, battle, [...shown, missSeen.e], 0.3);
        addBanner(app.fx);
        const to = unitById(battle, relay.toId);
        if (to) app.ctl.cursor = { x: to.x, y: to.y };
        for (const f of app.fx.floaters) f.t = 0.3;
        app.fx.banner.t = 0.2;
        return app;
      }
    }
  }
  return terrainScene(seed);
}

/** Victory: Sunny Meadow won by the bot, an upgrade picked, the campaign map and roster beside it. */
function victoryScene(seed) {
  const campaign = createCampaign(seed);
  for (let s = 0; s < 30; s += 1) {
    const battle = newBattle(campaign, 0, seed + s * 31337);
    for (let step = 0; step < 400 && !battle.outcome; step += 1) stepBattle(battle);
    if (battle.outcome?.outcome !== 'victory') continue;
    markCleared(campaign, battle.mission.id);
    const offers = offerUpgrades(campaign, 0);
    applyUpgrade(campaign, offers[0]);
    const result = {
      outcome: 'victory', reason: battle.outcome.reason, missionName: battle.mission.name, missionIndex: 0,
      stats: { rounds: battle.round, kos: battle.stats.kos, bestChain: battle.stats.bestChain, relays: battle.stats.relays, lost: battle.stats.lost },
      offers, picked: 0,
    };
    return { screen: 'result', campaign, result, time: 0, selected: 1 };
  }
  return { screen: 'campaign', campaign, selected: 0, time: 0 };
}

/** Stage the named scene; unknown names give the campaign map. */
export function stageShot(name, seed) {
  if (name === 'cover') return coverScene(seed);
  if (name === 'terrain') return terrainScene(seed);
  if (name === 'combo') return comboScene(seed);
  if (name === 'victory') return victoryScene(seed);
  return { screen: 'campaign', campaign: createCampaign(seed), selected: 0, time: 0 };
}

