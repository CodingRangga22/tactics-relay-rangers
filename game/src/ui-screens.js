// Full screens: the campaign map with mission select, the victory/defeat results with roster upgrades, and the content strip.
import { ABILITIES } from './abilities.js';
import { DIFFICULTIES } from './battle-engine.js';
import { STATUS_EFFECTS } from './units.js';
import { UPGRADES } from './campaign.js';
import { CLASSES, ENEMY_KINDS } from './classes.js';
import { MISSIONS } from './missions.js';
import { FONT, LAYOUT } from './render-board.js';
import { PLAN_TERRAINS } from './terrain.js';
import { bigText, drawTitleBar, roundRect, text } from './ui-hud.js';
import { INK, drawUnitSilhouette } from './unit-silhouettes.js';

const OBJECTIVE_TAGS = { rout: 'DEFEAT ALL', hold: 'HOLD', escort: 'ESCORT', assassinate: 'ASSASSINATE', survive: 'SURVIVE', boss: 'BOSS' };

/** Counted from the game's own data, so the strip never claims what is not there. */
export function contentCounts() {
  const bosses = Object.values(ENEMY_KINDS).filter((k) => k.boss).length;
  return {
    classes: Object.keys(CLASSES).length,
    abilities: Object.keys(ABILITIES).length,
    terrains: PLAN_TERRAINS.length,
    missions: MISSIONS.length,
    enemies: Object.values(ENEMY_KINDS).filter((k) => !k.boss).length,
    bosses,
    statuses: STATUS_EFFECTS.length,
    difficulties: Object.keys(DIFFICULTIES).length,
  };
}

export function contentStripText() {
  const c = contentCounts();
  const parts = [`${c.classes} CLASSES`, `${c.abilities} ABILITIES`, `${c.terrains} TERRAINS`, `${c.missions} MISSIONS`, `${c.enemies} ENEMY KINDS`];
  if (c.bosses) parts.push(`${c.bosses} BOSS`);
  parts.push(`${c.statuses} STATUSES`, `${c.difficulties} DIFFICULTIES`);
  return parts.join(' · ');
}

export function drawContentStrip(ctx, y = 752) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, y, LAYOUT.W, LAYOUT.H - y);
  text(ctx, contentStripText(), LAYOUT.W / 2, y + 32, 22, '#ffd23d', 'center', 900, LAYOUT.W - 40);
}

function drawSkyAndHills(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, LAYOUT.H);
  g.addColorStop(0, '#bfe6ff');
  g.addColorStop(1, '#eaf7ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  for (const [y, color, amp] of [[420, '#b6eb98', 40], [520, '#9fe27e', 30], [620, '#8fd870', 24]]) {
    ctx.beginPath();
    ctx.moveTo(0, LAYOUT.H);
    for (let x = 0; x <= LAYOUT.W; x += 40) ctx.lineTo(x, y + Math.sin(x / 160 + y) * amp);
    ctx.lineTo(LAYOUT.W, LAYOUT.H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
}

export const NODE_POS = [[110, 520], [250, 380], [400, 500], [540, 350], [660, 480], [790, 310]];

/** The campaign path with one node per mission: cleared (star), open (yellow), locked (grey). */
export function drawCampaignPath(ctx, campaign, selected, ox = 0, oy = 0, scale = 1) {
  const pts = MISSIONS.map((_, i) => [ox + NODE_POS[i][0] * scale, oy + NODE_POS[i][1] * scale]);
  ctx.save();
  ctx.setLineDash([12 * scale, 10 * scale]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6 * scale;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.restore();
  MISSIONS.forEach((m, i) => {
    const [x, y] = pts[i];
    const cleared = campaign.cleared.includes(m.id);
    const open = i === 0 || campaign.cleared.includes(MISSIONS[i - 1].id);
    const r = 30 * scale;
    if (i === selected) {
      ctx.beginPath();
      ctx.arc(x, y, r + 10 * scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,210,61,0.6)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = cleared ? '#ffd23d' : open ? '#ffffff' : '#c5d3e0';
    ctx.fill();
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = INK;
    ctx.stroke();
    text(ctx, cleared ? '★' : String(i + 1), x, y + 10 * scale, 28 * scale, INK, 'center', 900);
    if (scale >= 0.7) {
      const tag = OBJECTIVE_TAGS[m.objective.type];
      roundRect(ctx, x - 80 * scale, y + 38 * scale, 160 * scale, 46 * scale, 10 * scale, '#ffffff', INK, 3 * scale);
      text(ctx, m.name, x, y + 58 * scale, 17 * scale, INK, 'center', 900, 150 * scale);
      text(ctx, tag, x, y + 77 * scale, 13 * scale, '#c8321f', 'center', 900);
    }
  });
}

/** Roster cards: each hero's silhouette, level and upgrades. */
export function drawRoster(ctx, campaign, x, y, w, highlight = -1) {
  const n = campaign.roster.length;
  const cw = (w - (n - 1) * 10) / n;
  campaign.roster.forEach((h, i) => {
    const cx = x + i * (cw + 10);
    roundRect(ctx, cx, y, cw, 92, 10, i === highlight ? '#fff3b8' : '#ffffff', INK, 3);
    const narrow = cw < 170;
    const tx = cx + (narrow ? 71 : 80);
    // The hero's full figure (same sprite as on the board), feet near the card's bottom edge.
    drawUnitSilhouette(ctx, h.kind, 'ally', cx + (narrow ? 33 : 40), y + 66, narrow ? 60 : 72, { noBase: true });
    text(ctx, h.name.toUpperCase(), tx, y + 28, 18, INK, 'left', 900);
    text(ctx, CLASSES[h.kind].name, tx, y + 48, 13, '#34506b', 'left', 800);
    const ups = Object.entries(h.bonus).filter(([, v]) => v).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(' ');
    text(ctx, `LV ${h.level}${ups ? ` ${ups}` : ''}`, tx, y + 70, 12, ups ? '#1a5fd8' : '#8a99a8', 'left', 900);
  });
}

/** Title + mission select over the campaign map. */
/** The three difficulties, picked on the mission select with keys 1-3 or a click. */
export const DIFFICULTY_ORDER = ['easy', 'normal', 'hard'];
const DIFF_CHIP = { x: 40, y: 158, w: 118, h: 34, gap: 10 };

function drawDifficultyChips(ctx, current) {
  text(ctx, 'DIFFICULTY (1-3)', DIFF_CHIP.x, DIFF_CHIP.y + 54, 14, INK, 'left', 900);
  DIFFICULTY_ORDER.forEach((id, i) => {
    const x = DIFF_CHIP.x + i * (DIFF_CHIP.w + DIFF_CHIP.gap);
    const on = id === current;
    roundRect(ctx, x, DIFF_CHIP.y, DIFF_CHIP.w, DIFF_CHIP.h, 17, on ? ['#2fd06e', '#ffd23d', '#ff5d8f'][i] : '#ffffff', INK, on ? 4 : 2.5);
    text(ctx, `${i + 1} ${id.toUpperCase()}`, x + DIFF_CHIP.w / 2, DIFF_CHIP.y + 23, 16, INK, 'center', 900);
  });
}

/** The difficulty chip under a click, or null. */
export function difficultyChipAt(px, py) {
  for (let i = 0; i < DIFFICULTY_ORDER.length; i += 1) {
    const x = DIFF_CHIP.x + i * (DIFF_CHIP.w + DIFF_CHIP.gap);
    if (px >= x && px <= x + DIFF_CHIP.w && py >= DIFF_CHIP.y && py <= DIFF_CHIP.y + DIFF_CHIP.h) return DIFFICULTY_ORDER[i];
  }
  return null;
}

export function drawCampaignScreen(ctx, campaign, selected, time = 0) {
  drawSkyAndHills(ctx);
  drawTitleBar(ctx);
  bigText(ctx, 'CAMPAIGN', 40, 112, 40, '#ffffff');
  text(ctx, 'Arrows pick a mission · ENTER deploys · click a node', 40, 140, 17, INK, 'left', 800);
  drawDifficultyChips(ctx, campaign.difficulty ?? 'normal');
  drawCampaignPath(ctx, campaign, selected);
  const m = MISSIONS[selected];
  const x = 880;
  roundRect(ctx, x, 80, 380, 520, 14, '#ffffff', INK, 4);
  text(ctx, `MISSION ${selected + 1}`, x + 20, 116, 16, '#34506b', 'left', 900);
  text(ctx, m.name.toUpperCase(), x + 20, 150, 30, INK, 'left', 900, 340);
  roundRect(ctx, x + 20, 166, 200, 32, 16, '#e8432e', INK, 3);
  text(ctx, OBJECTIVE_TAGS[m.objective.type], x + 120, 189, 17, '#ffffff', 'center', 900);
  wrap(ctx, m.brief, x + 20, 230, 340, 22, 17);
  text(ctx, 'FOES', x + 20, 318, 15, '#34506b', 'left', 900);
  const kinds = [...new Set([...m.enemies, ...m.waves.flatMap((w) => w.units)].map((e) => e[0]))];
  kinds.forEach((k, i) => {
    drawUnitSilhouette(ctx, k, 'enemy', x + 50 + (i % 5) * 66, 370 + Math.floor(i / 5) * 70, 56);
    text(ctx, ENEMY_KINDS[k].name, x + 50 + (i % 5) * 66, 410 + Math.floor(i / 5) * 70, 11, INK, 'center', 800);
  });
  text(ctx, 'SQUAD', x + 20, 470, 15, '#34506b', 'left', 900);
  m.allies.forEach(([k], i) => drawUnitSilhouette(ctx, k, 'ally', x + 50 + i * 66, 520, 56));
  const open = selected === 0 || campaign.cleared.includes(MISSIONS[selected - 1].id);
  roundRect(ctx, x + 20, 548, 340, 44, 12, open ? '#2fd06e' : '#c5d3e0', INK, 3);
  text(ctx, open ? 'ENTER: DEPLOY' : 'LOCKED: clear the mission before', x + 190, 577, 19, INK, 'center', 900);
  drawRoster(ctx, campaign, 20, 640, 1240);
  drawContentStrip(ctx);
}

function wrap(ctx, value, x, y, w, lh, size) {
  ctx.font = `700 ${size}px ${FONT}`;
  const words = value.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w && line) {
      text(ctx, line, x, y, size, INK, 'left', 700);
      line = word;
      y += lh;
    } else line = test;
  }
  if (line) text(ctx, line, x, y, size, INK, 'left', 700);
}

/**
 * Results: VICTORY or DEFEAT with the reason and battle stats, the upgrade pick (victory), the campaign
 * progress and the roster.
 */
export function drawResultScreen(ctx, result, campaign, time = 0) {
  drawSkyAndHills(ctx);
  drawTitleBar(ctx);
  const win = result.outcome === 'victory';
  roundRect(ctx, 20, 72, 600, 260, 16, win ? '#fff3b8' : '#ffe1da', INK, 5);
  bigText(ctx, win ? 'VICTORY!' : 'DEFEAT', 320, 150, 76, win ? '#ffd23d' : '#ff6a3d', 'center');
  text(ctx, `${result.missionName.toUpperCase()} · ${result.reason}`, 320, 190, 20, INK, 'center', 900, 560);
  const stats = [['ROUNDS', result.stats.rounds], ['KOs', result.stats.kos], ['BEST CHAIN', `x${result.stats.bestChain}`], ['RELAYS', result.stats.relays], ['LOST', result.stats.lost]];
  stats.forEach(([label, value], i) => {
    const sx = 44 + i * 114;
    roundRect(ctx, sx, 214, 104, 94, 10, '#ffffff', INK, 3);
    text(ctx, String(value), sx + 52, 266, 34, INK, 'center', 900);
    text(ctx, label, sx + 52, 292, 13, '#34506b', 'center', 900);
  });
  roundRect(ctx, 640, 72, 620, 260, 16, '#ffffff', INK, 4);
  text(ctx, 'CAMPAIGN MAP', 660, 100, 16, '#34506b', 'left', 900);
  drawCampaignPath(ctx, campaign, result.missionIndex, 640 - 110 * 0.72 + 70, 72 - 310 * 0.72 + 36, 0.72);
  roundRect(ctx, 20, 346, 1240, 176, 16, '#ffffff', INK, 4);
  if (win && result.offers) {
    text(ctx, result.picked === null ? 'PICK ONE UPGRADE (1-3 or click)' : 'UPGRADE TAKEN · ENTER to continue', 40, 380, 20, INK, 'left', 900);
    result.offers.forEach((o, i) => {
      const hero = campaign.roster[o.hero];
      const up = UPGRADES.find((u) => u.id === o.upgrade);
      const cx = 40 + i * 410;
      const picked = result.picked === i;
      roundRect(ctx, cx, 396, 390, 112, 12, picked ? '#ffd23d' : '#f4f8fc', INK, picked ? 5 : 3);
      roundRect(ctx, cx + 12, 408, 30, 30, 6, INK, null);
      text(ctx, String(i + 1), cx + 27, 430, 18, '#ffffff', 'center', 900);
      drawUnitSilhouette(ctx, hero.kind, 'ally', cx + 92, 466, 90);
      text(ctx, up.label, cx + 150, 448, 34, INK, 'left', 900);
      text(ctx, `${hero.name} the ${CLASSES[hero.kind].name}`, cx + 150, 480, 17, '#34506b', 'left', 800);
    });
  } else {
    text(ctx, win ? 'CAMPAIGN COMPLETE · ENTER for the map' : 'ENTER: retry · ESC: campaign map', 40, 380, 20, INK, 'left', 900);
    text(ctx, win ? 'Every mission cleared.' : 'Tip: dodge the red-marked tiles and chain relays.', 40, 430, 22, '#34506b', 'left', 800);
  }
  text(ctx, 'ROSTER · 8 RANGERS', 24, 543, 16, INK, 'left', 900);
  drawRoster(ctx, campaign, 20, 550, 1240, result.picked !== null && result.offers ? result.offers[result.picked].hero : -1);
  drawContentStrip(ctx, 660);
  ctx.fillStyle = '#eaf7ff';
  ctx.fillRect(0, 708, LAYOUT.W, 92);
  text(ctx, 'every action hands the next ally a bonus: move > +1 MOVE · attack > +2 DMG · heal > +1 RANGE · guard > +COVER', LAYOUT.W / 2, 760, 19, INK, 'center', 800, 1240);
}

/** Which upgrade card (0-2) is at a screen point, or null. */
export function upgradeCardAt(x, y) {
  if (y < 396 || y > 508) return null;
  const i = Math.floor((x - 40) / 410);
  return i >= 0 && i < 3 ? i : null;
}

/** Which campaign node is at a screen point on the campaign screen, or null. */
export function campaignNodeAt(x, y) {
  for (let i = 0; i < MISSIONS.length; i += 1) {
    const [nx, ny] = NODE_POS[i];
    if ((x - nx) ** 2 + (y - ny) ** 2 < 40 ** 2) return i;
  }
  return null;
}
