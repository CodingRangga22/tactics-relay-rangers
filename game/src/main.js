// Boot and the frame loop: scales the 1280x800 screen to the window, routes input to the campaign, battle or results screen, and draws it.
//
// ?seed=N fixes a campaign's dice. ?autoplay=1 lets the bot play the Rangers. ?shot=NAME&seed=N stages a screenshot
// scene from shots.js (real rules played to a fixed seed), paints it and sets window.__shotReady.
import { ABILITIES, relayKindOfAbility } from './abilities.js';
import { activeUnit, createBattle, drainEvents } from './battle-engine.js';
import { createAudio } from './audio.js';
import { applyUpgrade, createCampaign, loadCampaign, markCleared, missionUnlocked, offerUpgrades, saveCampaign, squadFor } from './campaign.js';
import { floaterBoxes, createEffects, drawEffects, unitScreenPos, updateEffects } from './effects.js';
import { createInput } from './input.js';
import { MISSIONS } from './missions.js';
import { mixSeed } from './random.js';
import { battleView, createBattleController, handleBattleCommand, updateBattleController } from './player-controller.js';
import { RELAY_KINDS } from './relay-bonus.js';
import { LAYOUT, drawBackdrop, drawBoard, drawTerrainTile, drawUnitHuds, drawUnits, drawZoneOutline } from './render-board.js';
import { nextAllyAfterCurrent } from './turn-order.js';
import { stageShot } from './shots.js';
import { drawAbilityList, drawChainBox, drawConfirm, drawForecastCard, drawKeyHints, drawRelayPlan, drawLog, drawObjectiveCard, drawTerrainLegend, drawTitleBar, drawTurnOrderBar, drawUnitCard } from './ui-hud.js';
import { drawAttackOverlay, drawCursor, drawIntentBadges, drawIntentMarkers, drawMoveOverlay, drawPathPreview, drawRelayLinks } from './ui-overlays.js';
import { DIFFICULTY_ORDER, campaignNodeAt, difficultyChipAt, drawCampaignScreen, drawContentStrip, drawResultScreen, upgradeCardAt } from './ui-screens.js';
import { unitById } from './units.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 2147483647);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const view = { scale: 1, x: 0, y: 0, ratio: 1 };

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  view.ratio = ratio;
  view.scale = Math.min(canvas.width / LAYOUT.W, canvas.height / LAYOUT.H);
  view.x = (canvas.width - LAYOUT.W * view.scale) / 2;
  view.y = (canvas.height - LAYOUT.H * view.scale) / 2;
}

function toLogical(clientX, clientY) {
  return [(clientX * view.ratio - view.x) / view.scale, (clientY * view.ratio - view.y) / view.scale];
}

/** Draw the battle screen: board, overlays, units, effects and HUD. */
export function drawBattleScreen(c, app) {
  const { ctl, fx } = app;
  const b = ctl.battle;
  const v = battleView(ctl);
  drawBackdrop(c);
  drawTitleBar(c);
  c.save();
  if (fx.shake > 0) c.translate(Math.sin(app.time * 70) * fx.shake * 0.5, 0);
  drawBoard(c, b, app.time);
  if (v.moveTiles.length) drawMoveOverlay(c, v.moveTiles);
  if (v.attackTiles.length) drawAttackOverlay(c, v.attackTiles, v.friendlyRange, v.moveTiles);
  drawZoneOutline(c, b);
  drawIntentMarkers(c, b, v.intents);
  drawRelayLinks(c, b, (u) => unitScreenPos(fx, u), floaterBoxes(fx));
  drawPathPreview(c, v.path);
  drawUnits(c, b, (u) => unitScreenPos(fx, u), v.active?.id);
  drawIntentBadges(c, b, v.intents);
  const onActive = v.active && ctl.cursor.x === v.active.x && ctl.cursor.y === v.active.y;
  if (!onActive || v.forecast) drawCursor(c, ctl.cursor.x, ctl.cursor.y, app.time);
  drawUnitHuds(c, b, (u) => unitScreenPos(fx, u));
  drawEffects(c, fx);
  c.restore();
  drawTurnOrderBar(c, b, relayPreview(ctl));
  drawChainBox(c, b, fx.banner ? Math.max(0, 1 - fx.banner.t / fx.banner.life) : 0);
  drawObjectiveCard(c, b);
  const hovered = b.units.find((u) => u.alive && u.x === ctl.cursor.x && u.y === ctl.cursor.y);
  const focus = (ctl.inspectId && unitById(b, ctl.inspectId)?.alive ? unitById(b, ctl.inspectId) : null) ?? hovered ?? v.active;
  const held = focus && b.relay && b.relay.toId === focus.id ? b.relay : null;
  if (ctl.showLegend) drawTerrainLegend(c, drawTerrainTile);
  else {
    if (v.forecast) drawForecastCard(c, v.forecast, v.forecastTitle, v.targetNextIn);
    else drawUnitCard(c, b, focus, focus === v.active ? v.bonus : null, held);
    drawAbilityList(c, v.active, ctl.abilityId, v.active?.cooldowns);
  }
  drawLog(c, b);
  drawRelayPlan(c, b, v.forecast, v.active?.name ?? '', v.forecastAct ?? '');
  if (app.showStrip) drawContentStrip(c, 760);
  else drawKeyHints(c, app.audio.muted);
  if (ctl.confirmEnd && v.active) {
    const nextLabel = b.active?.acted ? 'its relay passes on' : b.active?.moved ? 'it passes +1 MOVE' : 'waiting breaks the relay chain';
    drawConfirm(c, `End ${v.active.name}'s turn?`, nextLabel);
  }
}

/** What the active Ranger will hand on if it acts now with its selected ability (shown on the next ally's portrait). */
function relayPreview(ctl) {
  const b = ctl.battle;
  const u = activeUnit(b);
  if (!u || u.team !== 'ally' || !b.active) return null;
  const kind = !b.active.acted && ctl.abilityId ? relayKindOfAbility(ABILITIES[ctl.abilityId]) : b.active.relayKind ?? (b.active.moved ? 'move' : null);
  const next = nextAllyAfterCurrent(b);
  if (!kind || !next) return null;
  const held = b.active.received;
  return { toId: next.id, label: RELAY_KINDS[kind].label, chain: held ? held.chain + 1 : 1 };
}

export function drawApp(c, app) {
  c.save();
  c.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  c.lineJoin = 'round';
  if (app.screen === 'battle') drawBattleScreen(c, app);
  else if (app.screen === 'result') drawResultScreen(c, app.result, app.campaign, app.time);
  else drawCampaignScreen(c, app.campaign, app.selected, app.time);
  c.restore();
}

function announce(message) {
  if (status) status.textContent = message;
}

/** Leave the campaign map for a mission. */
export function startMission(app, index) {
  const mission = MISSIONS[index];
  const battle = createBattle(mission, squadFor(app.campaign, mission), mixSeed(app.campaign.seed + app.attempt, index), app.campaign.difficulty ?? 'normal');
  app.fx = createEffects();
  app.ctl = createBattleController(battle, app.fx, app.audio, app.autoplay);
  app.screen = 'battle';
  app.missionIndex = index;
  app.resultTimer = 0;
  announce(`${mission.name}. ${mission.brief}`);
}

/** Build the results screen once a battle has ended. */
export function buildResult(app) {
  const b = app.ctl.battle;
  const win = b.outcome.outcome === 'victory';
  if (win) markCleared(app.campaign, b.mission.id);
  const result = {
    outcome: b.outcome.outcome,
    reason: b.outcome.reason,
    missionName: b.mission.name,
    missionIndex: app.missionIndex,
    stats: { rounds: b.round, kos: b.stats.kos, bestChain: b.stats.bestChain, relays: b.stats.relays, lost: b.stats.lost },
    offers: win ? offerUpgrades(app.campaign, app.missionIndex) : null,
    picked: null,
  };
  saveCampaign(app.campaign);
  return result;
}

function handleCampaign(app, cmd) {
  const n = MISSIONS.length;
  if (cmd.type === 'left' || cmd.type === 'up') app.selected = (app.selected + n - 1) % n;
  else if (cmd.type === 'right' || cmd.type === 'down' || cmd.type === 'tab') app.selected = (app.selected + 1) % n;
  else if (cmd.type.startsWith('ability')) app.campaign.difficulty = DIFFICULTY_ORDER[Number(cmd.type.slice(7)) - 1] ?? 'normal';
  else if (cmd.type === 'click') {
    const node = campaignNodeAt(cmd.x, cmd.y);
    const diff = difficultyChipAt(cmd.x, cmd.y);
    if (diff) {
      app.campaign.difficulty = diff;
      app.audio.play('cursor');
    } else if (node !== null) app.selected = node;
    else if (cmd.x > 880 && cmd.y > 540 && cmd.y < 600 && missionUnlocked(app.campaign, app.selected)) startMission(app, app.selected);
    return;
  } else if (cmd.type === 'confirm' && missionUnlocked(app.campaign, app.selected)) {
    app.audio.play('select');
    startMission(app, app.selected);
    return;
  } else if (cmd.type === 'mute') app.audio.toggleMute();
  else return;
  app.audio.play('cursor');
}

function handleResult(app, cmd) {
  const r = app.result;
  const pick = (i) => {
    if (!r.offers || r.picked !== null || !r.offers[i]) return;
    r.picked = i;
    applyUpgrade(app.campaign, r.offers[i]);
    saveCampaign(app.campaign);
    app.audio.play('heal');
  };
  if (cmd.type.startsWith('ability')) pick(Number(cmd.type.slice(7)) - 1);
  else if (cmd.type === 'click' && upgradeCardAt(cmd.x, cmd.y) !== null) pick(upgradeCardAt(cmd.x, cmd.y));
  else if (cmd.type === 'confirm' || cmd.type === 'click') {
    if (r.outcome === 'defeat') {
      app.attempt += 1;
      startMission(app, r.missionIndex);
    } else if (!r.offers || r.picked !== null) {
      app.selected = Math.min(MISSIONS.length - 1, r.missionIndex + 1);
      app.screen = 'campaign';
    }
  } else if (cmd.type === 'cancel') app.screen = 'campaign';
  else if (cmd.type === 'mute') app.audio.toggleMute();
}

function runGame() {
  const app = {
    screen: 'campaign',
    campaign: loadCampaign() ?? createCampaign(seed),
    selected: 0,
    attempt: 0,
    audio: createAudio(),
    autoplay: params.get('autoplay') === '1',
    fx: createEffects(),
    ctl: null,
    result: null,
    time: 0,
  };
  app.selected = Math.min(MISSIONS.length - 1, app.campaign.cleared.length);
  const input = createInput(canvas, toLogical);
  let last = performance.now();
  announce('Relay Rangers. Every action hands the next ally a bonus. Pick a mission and press Enter.');
  if (app.autoplay) {
    startMission(app, Number.parseInt(params.get('mission') ?? '0', 10) || 0);
    window.__autoplay = () => ({ screen: app.screen, round: app.ctl?.battle.round, outcome: app.ctl?.battle.outcome });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    app.time += dt;
    for (const cmd of input.take()) {
      if (app.screen === 'battle') handleBattleCommand(app.ctl, cmd);
      else if (app.screen === 'result') handleResult(app, cmd);
      else handleCampaign(app, cmd);
    }
    if (app.screen === 'battle') {
      updateEffects(app.fx, dt);
      updateBattleController(app.ctl, dt);
      const b = app.ctl.battle;
      if (b.outcome) {
        app.resultTimer += dt;
        if (app.resultTimer > 1.4) {
          app.result = buildResult(app);
          app.screen = 'result';
          announce(`${b.outcome.outcome}: ${b.outcome.reason}`);
        }
      } else {
        const u = activeUnit(b);
        if (u && u.team === 'ally') announce(`${u.name}'s turn.`);
      }
      drainEvents(b);
    }
    drawApp(ctx, app);
  }
  requestAnimationFrame(frame);
}

function runShot(name) {
  const app = stageShot(name, seed);
  app.audio = { muted: false, play() {}, toggleMute() {} };
  let painted = 0;
  function paint() {
    drawApp(ctx, app);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

window.addEventListener('resize', resize);
resize();
if (shot) runShot(shot);
else runGame();
