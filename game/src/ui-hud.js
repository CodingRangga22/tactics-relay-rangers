// The battle HUD: title and rule banner, turn-order bar with the relay badge, objective card, unit card, abilities, log and key hints.
import { abilitiesOf, relayKindOfAbility } from './abilities.js';
import { CLASSES, ENEMY_KINDS } from './classes.js';
import { objectiveLabel } from './missions.js';
import { CHAIN_BOOST_AT, RELAY_KINDS, relayLabel } from './relay-bonus.js';
import { FONT, LAYOUT } from './render-board.js';
import { PLAN_TERRAINS, TERRAIN } from './terrain.js';
import { upcomingTurns } from './turn-order.js';
import { ALLY_RING, ENEMY_RING, INK, drawUnitSilhouette } from './unit-silhouettes.js';

export const RULE_TEXT = 'EVERY ACTION HANDS THE NEXT ALLY A BONUS';

/** The turn-order portraits stop here; the relay chain box sits to the right. */
const ORDER_RIGHT = 852;
/** Panel cards: a warm cream with a muted 2.5 px outline (titles and key numbers keep their full contrast). */
const CARD = '#fff7e6';
const CARD_EDGE = '#a8916c';

export function roundRect(ctx, x, y, w, h, r, fill, stroke, lw = 3) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function text(ctx, value, x, y, size, color, align = 'left', weight = 800, maxWidth) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if (maxWidth) ctx.fillText(value, x, y, maxWidth);
  else ctx.fillText(value, x, y);
}

/** Outlined display text (white or yellow fill, thick navy outline). */
export function bigText(ctx, value, x, y, size, fill, align = 'left', outline = INK) {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, size / 6);
  ctx.strokeStyle = outline;
  ctx.strokeText(value, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(value, x, y);
}

/** Logo plus the one-sentence rule as a yellow ribbon. */
export function drawTitleBar(ctx) {
  ctx.fillStyle = CARD;
  ctx.fillRect(0, 0, LAYOUT.W, 46);
  ctx.fillStyle = CARD_EDGE;
  ctx.fillRect(0, 46, LAYOUT.W, 2);
  bigText(ctx, 'RELAY RANGERS', 16, 35, 30, '#ffd23d');
  roundRect(ctx, 284, 5, 982, 36, 18, '#ffd23d', INK, 3);
  text(ctx, `RULE: ${RULE_TEXT}`, 775, 32, 24, INK, 'center', 900);
}

/**
 * The turn-order bar: the next activations as portraits (Rangers round with blue rings, Raiders spiked red),
 * the active one large. The relay bonus rides as a yellow badge on the next ally's portrait: what the active
 * Ranger will hand on (NEXT), or the relay already waiting for that ally; the active one's held bonus is a chip.
 */
export function drawTurnOrderBar(ctx, battle, preview = null) {
  text(ctx, 'TURN', 16, 88, 17, INK, 'left', 900);
  text(ctx, 'ORDER', 16, 108, 17, INK, 'left', 900);
  const upcoming = upcomingTurns(battle, 12);
  const relay = battle.relay;
  const badgeFor = preview ? preview.toId : relay ? relay.toId : null;
  let x = 92;
  let badgeX = null;
  let lastRound = upcoming[0]?.round;
  upcoming.forEach((turn, i) => {
    const u = battle.units.find((v) => v.id === turn.id);
    if (!u || x + 80 > ORDER_RIGHT) return;
    if (turn.round !== lastRound) {
      ctx.fillStyle = INK;
      ctx.fillRect(x - 6, 68, 3, 48);
      text(ctx, `R${turn.round}`, x + 2, 78, 13, INK, 'left', 900);
      x += 24;
      lastRound = turn.round;
    }
    const size = i === 0 ? 58 : 50;
    const top = i === 0 ? 62 : 66;
    const enemy = u.team === 'enemy';
    roundRect(ctx, x, top, size, size, enemy ? 6 : size / 2, enemy ? '#ffe1da' : '#ffffff', enemy ? ENEMY_RING : ALLY_RING, i === 0 ? 5 : 3.5);
    drawUnitSilhouette(ctx, u.kind, u.team, x + size / 2, top + size / 2 + 6, size * 0.82, { noBase: true });
    if (i === 0) {
      roundRect(ctx, x - 4, 49, size + 8, 17, 8, INK, null);
      text(ctx, 'NOW', x + size / 2, 62, 13, '#ffd23d', 'center', 900);
      if (relay && relay.toId === u.id) {
        const chip = relayLabel(relay);
        ctx.font = `900 13px ${FONT}`;
        const w = ctx.measureText(chip).width + 12;
        roundRect(ctx, x + size - w + 10, top + size - 14, w, 20, 10, '#ffd23d', INK, 2.5);
        text(ctx, chip, x + size - w / 2 + 10, top + size + 1, 13, INK, 'center', 900);
      }
    } else if (badgeX === null && u.id === badgeFor) badgeX = x + size / 2;
    x += size + 10;
  });
  if (badgeX !== null) {
    const label = preview ? `NEXT ${preview.label}` : relayLabel(relay);
    ctx.font = `900 18px ${FONT}`;
    const w = ctx.measureText(label).width + 22;
    const bx = Math.min(ORDER_RIGHT - w, Math.max(170, badgeX - w / 2));
    roundRect(ctx, bx, 50, w, 24, 12, '#ffd23d', INK, 3);
    text(ctx, label, bx + w / 2, 68, 17, INK, 'center', 900);
  }
}

/**
 * The relay chain box beside the turn order: the one place the chain count is shown (battle.relay.chain, the
 * same number the log's "chain xN" line carries). It pulses when a relay lands (`pulse` 0..1).
 */
export function drawChainBox(ctx, battle, pulse = 0) {
  const x = LAYOUT.panelX;
  const y = 54;
  const w = LAYOUT.panelW;
  const h = 72;
  const relay = battle.relay;
  const chain = relay ? relay.chain : 0;
  const boosted = chain >= CHAIN_BOOST_AT;
  roundRect(ctx, x, y, w, h, 14, pulse > 0 ? '#fff3b8' : CARD, CARD_EDGE, 2.5 + pulse * 3);
  text(ctx, 'RELAY CHAIN', x + 14, y + 21, 15, '#34506b', 'left', 900);
  const big = `x${chain}`;
  const size = 40 + pulse * 8;
  ctx.font = `900 ${size}px ${FONT}`;
  const bw = Math.max(84, ctx.measureText(big).width + 22);
  roundRect(ctx, x + 12, y + 28, bw, 36, 18, chain ? '#ff5d8f' : '#dfe6ee', INK, 3);
  bigText(ctx, big, x + 12 + bw / 2, y + 60, Math.min(size, 38), chain ? '#ffffff' : '#8a99a8', 'center');
  const to = relay ? battle.units.find((u) => u.id === relay.toId) : null;
  if (to) {
    text(ctx, `${to.name.toUpperCase()} GETS`, x + w - 14, y + 21, 15, INK, 'right', 900);
    roundRect(ctx, x + bw + 22, y + 28, w - bw - 34, 36, 18, '#ffd23d', INK, 3);
    text(ctx, `${relayLabel(relay)}${boosted ? ' BOOSTED' : ''}`, x + bw + 22 + (w - bw - 34) / 2, y + 53, 19, INK, 'center', 900, w - bw - 46);
  } else {
    text(ctx, 'act to start a chain', x + bw + 24, y + 42, 14, '#34506b', 'left', 800, w - bw - 34);
    text(ctx, `chain ${CHAIN_BOOST_AT}+ boosts the bonus`, x + bw + 24, y + 62, 14, '#34506b', 'left', 800, w - bw - 34);
  }
}

/**
 * The attack forecast, docked in the panel and itemised: hit chance from its base with every modifier, damage
 * with its parts and a red KILL tag when the hit is lethal, the counter, and when the target acts next.
 */
export function drawForecastCard(ctx, f, title, nextIn = null) {
  const x = LAYOUT.panelX;
  const y = LAYOUT.boardY + 94;
  const w = LAYOUT.panelW;
  roundRect(ctx, x, y, w, 156, 12, CARD, CARD_EDGE, 2.5);
  roundRect(ctx, x + 2, y + 2, w - 4, 28, 10, '#ffd23d', null);
  text(ctx, fitText(ctx, `FORECAST · ${title}`, w - 24, 16, 900), x + 12, y + 22, 16, INK, 'left', 900);
  const hitColor = f.hit >= 70 ? '#14804a' : f.hit >= 45 ? '#b86e00' : '#c8321f';
  text(ctx, `HIT ${f.hit}%`, x + 10, y + 62, 28, hitColor, 'left', 900);
  ctx.font = `900 28px ${FONT}`;
  const hw = ctx.measureText(`HIT ${f.hit}%`).width;
  text(ctx, `DMG ${f.dmg}`, x + 22 + hw, y + 62, 28, INK, 'left', 900);
  const lethal = f.dmg >= f.targetHp ? 'KILL' : f.critDmg >= f.targetHp ? 'LETHAL ON CRIT' : null;
  if (lethal) {
    ctx.font = `900 16px ${FONT}`;
    const lw = ctx.measureText(lethal).width + 18;
    roundRect(ctx, x + w - lw - 8, y + 38, lw, 28, 14, '#e8432e', INK, 3);
    text(ctx, lethal, x + w - 8 - lw / 2, y + 58, 16, '#ffffff', 'center', 900);
  }
  const cover = f.reasons.some((r) => /cover|guarded/.test(r.label)) ? [] : ['-0 cover'];
  const hitItems = [`base ${f.base}`, ...f.reasons.map((r) => `${r.value > 0 ? '+' : ''}${r.value} ${r.label}`), ...cover];
  text(ctx, fitText(ctx, `hit: ${hitItems.join(' / ')}`, w - 20, 14, 800), x + 10, y + 84, 14, '#34506b', 'left', 800);
  const dmgItems = [`${f.baseDmg}`, ...(f.relayDmg ? [`+${f.relayDmg} relay`] : []), ...(f.height ? ['+1 height'] : [])];
  text(ctx, fitText(ctx, `dmg: ${dmgItems.join(' ')} = ${f.dmg}`, w - 20, 14, 800), x + 10, y + 103, 14, '#34506b', 'left', 800);
  text(ctx, fitText(ctx, `crit ${f.critDmg} @${f.crit}%${nextIn !== null ? ` · next turn: acts ${nextIn} later` : ''}`, w - 20, 14, 800), x + 10, y + 122, 14, '#34506b', 'left', 800);
  text(ctx, f.counter ? `Counter: ${f.counter.dmg} at ${f.counter.hit}%` : 'Counter: none', x + 10, y + 146, 17, f.counter ? '#c8321f' : '#14804a', 'left', 900);
}

/**
 * The relay plan ribbon on the diorama's front edge: the chain so far, link by link, and (with a forecast) the
 * strike it sets up with the same numbers as the forecast card: "RELAY x2: BRAM STRIKE +2 DMG -> TALI ARROW 6 +2 RELAY = 8 DMG KILL".
 */
export function drawRelayPlan(ctx, battle, forecast, attackerName, actName) {
  const chain = battle.relay ? battle.relay.chain : 0;
  const links = chain ? battle.chainLinks.slice(-chain) : [];
  const parts = links.map((l) => `${l.name} ${l.act} ${l.label.replace(' DMG', '')}`.toUpperCase());
  if (forecast) {
    const adds = [...(forecast.relayDmg ? [`+${forecast.relayDmg} RELAY`] : []), ...(forecast.height ? ['+1 HIGH'] : [])];
    const lethal = forecast.dmg >= forecast.targetHp ? ' KILL' : '';
    parts.push(`${attackerName} ${actName} ${forecast.baseDmg}${adds.length ? ` ${adds.join(' ')}` : ''} = ${forecast.dmg}${lethal}`.toUpperCase());
  }
  const label = parts.length ? `RELAY x${chain}: ${parts.join(' > ')}` : 'RELAY x0: act to start a chain · chain 3+ boosts every bonus';
  const w = 13 * LAYOUT.tile;
  const value = fitText(ctx, label, w - 24, 16, 900);
  ctx.font = `900 16px ${FONT}`;
  const tw = ctx.measureText(value).width + 24;
  const x0 = LAYOUT.boardX + (w - tw) / 2;
  const y0 = LAYOUT.boardY + 9 * LAYOUT.tile + 4;
  roundRect(ctx, x0, y0, tw, 24, 12, '#ffd23d', INK, 3);
  text(ctx, value, x0 + tw / 2, y0 + 18, 16, INK, 'center', 900);
}

/** Shorten `value` with an ellipsis so it fits `maxW` at this font size (the font never shrinks). */
export function fitText(ctx, value, maxW, size, weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  if (ctx.measureText(value).width <= maxW) return value;
  let v = value;
  while (v.length > 1 && ctx.measureText(`${v}…`).width > maxW) v = v.slice(0, -1);
  return `${v.trimEnd()}…`;
}

/** Split `value` into lines that fit `maxW` at this font, breaking at spaces. */
function wrapText(ctx, value, maxW, size, weight) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const out = [];
  let line = '';
  for (const word of value.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      out.push(line);
      line = `  ${word}`;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Objective card: big title and live count, round counter. */
export function drawObjectiveCard(ctx, battle) {
  const x = LAYOUT.panelX;
  const y = LAYOUT.boardY;
  const o = objectiveLabel(battle);
  roundRect(ctx, x, y, LAYOUT.panelW, 86, 12, CARD, CARD_EDGE, 2.5);
  text(ctx, `OBJECTIVE · ${battle.mission.name.toUpperCase()}`, x + 16, y + 24, 15, '#34506b', 'left', 900);
  ctx.font = `900 24px ${FONT}`;
  const w = ctx.measureText(o.status).width + 26;
  text(ctx, fitText(ctx, o.title, LAYOUT.panelW - w - 34, 24, 900), x + 14, y + 58, 24, INK, 'left', 900);
  roundRect(ctx, x + LAYOUT.panelW - w - 14, y + 34, w, 34, 17, '#e8432e', INK, 3);
  text(ctx, o.status, x + LAYOUT.panelW - 14 - w / 2, y + 59, 24, '#ffffff', 'center', 900);
  text(ctx, `ROUND ${battle.round} · ${o.foes} FOES LEFT${battle.difficulty && battle.difficulty !== 'normal' ? ` · ${battle.difficulty.toUpperCase()}` : ''}`, x + 16, y + 79, 14, '#34506b', 'left', 800);
}

/** The card of the unit under focus (active, hovered or inspected). */
export function drawUnitCard(ctx, battle, unit, bonus, heldRelay) {
  const x = LAYOUT.panelX;
  const y = LAYOUT.boardY + 94;
  roundRect(ctx, x, y, LAYOUT.panelW, 156, 12, CARD, CARD_EDGE, 2.5);
  if (!unit) return;
  const enemy = unit.team === 'enemy';
  roundRect(ctx, x + 12, y + 12, 86, 104, 10, enemy ? '#ffe1da' : '#e3efff', enemy ? ENEMY_RING : ALLY_RING, 3);
  drawUnitSilhouette(ctx, unit.kind, unit.team, x + 55, y + 70, 78);
  const cls = CLASSES[unit.kind] ?? ENEMY_KINDS[unit.kind];
  const cw = LAYOUT.panelW - 120;
  text(ctx, unit.name.toUpperCase(), x + 108, y + 34, 24, INK, 'left', 900, cw);
  text(ctx, enemy ? `RAIDER · ${cls.name}` : `RANGER · ${cls.name} (${cls.role})`, x + 108, y + 54, 14, '#34506b', 'left', 800, cw);
  const bw = cw;
  roundRect(ctx, x + 108, y + 62, bw, 20, 6, '#ffffff', INK, 2.5);
  ctx.fillStyle = enemy ? '#ff4b3a' : '#2fd06e';
  ctx.fillRect(x + 110, y + 64, ((bw - 4) * unit.hp) / unit.maxHp, 16);
  text(ctx, `${unit.hp} / ${unit.maxHp} HP`, x + 108 + bw / 2, y + 78, 15, INK, 'center', 900);
  const range = enemy ? cls.range : null;
  const stats = enemy
    ? `MOV ${unit.mov} · RNG ${range[0]}-${range[1]} · ATK ${unit.atk} · DEF ${unit.def}`
    : `MOV ${unit.mov}${bonus?.move ? `+${bonus.move}` : ''} · ATK ${unit.atk}${bonus?.dmg ? `+${bonus.dmg}` : ''} · DEF ${unit.def} · ACC ${unit.acc}`;
  // Two short stat lines (the panel is slim): move and attack, then the rest.
  const parts = stats.split(' · ');
  text(ctx, parts.slice(0, 2).join(' · '), x + 108, y + 100, 14, INK, 'left', 800, cw);
  text(ctx, parts.slice(2).join(' · '), x + 108, y + 118, 14, INK, 'left', 800, cw);
  if (heldRelay) {
    roundRect(ctx, x + 108, y + 126, 136, 22, 11, '#ffd23d', INK, 2.5);
    text(ctx, `HOLDS ${relayLabel(heldRelay)}`, x + 176, y + 142, 13, INK, 'center', 900, 126);
  }
}

/** The active Ranger's three abilities, numbered for keys 1-3, each tagged with the relay it hands on. */
export function drawAbilityList(ctx, unit, selectedId, cooldowns) {
  const x = LAYOUT.panelX;
  const y = LAYOUT.boardY + 258;
  roundRect(ctx, x, y, LAYOUT.panelW, 140, 12, CARD, CARD_EDGE, 2.5);
  if (!unit || unit.team !== 'ally') {
    text(ctx, 'ENEMY TURN', x + LAYOUT.panelW / 2, y + 70, 26, '#c8321f', 'center', 900);
    text(ctx, 'red marks = where each foe strikes next', x + LAYOUT.panelW / 2, y + 98, 15, '#34506b', 'center', 800);
    return;
  }
  abilitiesOf(unit).forEach((a, i) => {
    const ry = y + 6 + i * 44;
    const sel = a.id === selectedId;
    const cd = cooldowns?.[a.id] ?? 0;
    roundRect(ctx, x + 8, ry, LAYOUT.panelW - 16, 42, 8, sel ? '#fff3b8' : '#fbf1dc', sel ? '#8a6a3a' : '#e0cfab', sel ? 2.5 : 2);
    roundRect(ctx, x + 14, ry + 7, 28, 28, 6, INK, null);
    text(ctx, String(i + 1), x + 28, ry + 28, 18, '#ffffff', 'center', 900);
    text(ctx, a.name, x + 52, ry + 20, 18, cd ? '#8a99a8' : INK, 'left', 900);
    text(ctx, cd ? `ready in ${cd}` : a.desc, x + 52, ry + 37, 13, '#34506b', 'left', 700, LAYOUT.panelW - 66);
    const relay = RELAY_KINDS[relayKindOfAbility(a)];
    if (relay) {
      roundRect(ctx, x + LAYOUT.panelW - 100, ry + 5, 86, 20, 10, '#ffd23d', INK, 2);
      text(ctx, `> ${relay.label}`, x + LAYOUT.panelW - 57, ry + 20, 12, INK, 'center', 900, 80);
    }
  });
}

/** The battle log: newest at the bottom, misses carry their reason. */
export function drawLog(ctx, battle) {
  const x = LAYOUT.panelX;
  const y = LAYOUT.boardY + 406;
  const h = 190;
  roundRect(ctx, x, y, LAYOUT.panelW, h, 12, CARD, CARD_EDGE, 2.5);
  text(ctx, 'BATTLE LOG', x + 14, y + 22, 14, '#34506b', 'left', 900);
  const rows = [];
  const recent = battle.log.slice(-7);
  recent.forEach((l, i) => {
    const color = /missed/.test(l.text) ? '#b86e00' : /RELAY|chain/.test(l.text) ? '#1a5fd8' : /KO|VICTORY/.test(l.text) ? '#c8321f' : INK;
    const weight = i === recent.length - 1 ? 900 : 700;
    for (const part of wrapText(ctx, l.text, LAYOUT.panelW - 28, 15, weight)) rows.push({ part, color, weight });
  });
  rows.slice(-7).forEach((r, i) => text(ctx, r.part, x + 14, y + 44 + i * 23, 15, r.color, 'left', r.weight));
}

/** Key hints along the bottom. */
export function drawKeyHints(ctx, muted) {
  const y = 752;
  const keys = [['TAB', 'next unit'], ['ARROWS', 'cursor'], ['ENTER', 'confirm'], ['ESC', 'cancel'], ['1-3', 'ability'], ['U', 'undo move'], ['E', 'end turn'], ['M', muted ? 'sound off' : 'sound on']];
  let x = 20;
  for (const [k, label] of keys) {
    ctx.font = `900 14px ${FONT}`;
    const kw = ctx.measureText(k).width + 16;
    roundRect(ctx, x, y + 14, kw, 26, 6, INK, null);
    text(ctx, k, x + kw / 2, y + 32, 14, '#ffffff', 'center', 900);
    ctx.font = `700 15px ${FONT}`;
    const lw = ctx.measureText(label).width;
    text(ctx, label, x + kw + 6, y + 32, 15, INK, 'left', 700);
    x += kw + lw + 22;
  }
}

/** The terrain legend: each kind that changes the plan, with its tile art and what it does. */
export function drawTerrainLegend(ctx, drawTile) {
  const x = LAYOUT.panelX;
  const y = LAYOUT.boardY + 94;
  roundRect(ctx, x, y, LAYOUT.panelW, 298, 12, CARD, CARD_EDGE, 2.5);
  text(ctx, 'TERRAIN (L to close)', x + 14, y + 22, 14, '#34506b', 'left', 900);
  PLAN_TERRAINS.forEach((id, i) => {
    const t = TERRAIN[id];
    const ry = y + 34 + i * 32.5;
    ctx.save();
    ctx.translate(x + 12, ry);
    ctx.scale(0.44, 0.44);
    drawTile(ctx, id, 0, 0, 0, 0, 0);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 12, ry, 28, 28);
    text(ctx, t.name.toUpperCase(), x + 47, ry + 20, 14, INK, 'left', 900, 76);
    // The note sits right of the name, on two short lines when it is long.
    const lines = wrapText(ctx, t.note, LAYOUT.panelW - 138, 13, 700).slice(0, 2);
    lines.forEach((line, j) => text(ctx, line, x + 128, ry + (lines.length > 1 ? 12 + j * 14 : 20), 13, '#34506b', 'left', 700, LAYOUT.panelW - 136));
  });
}

/** A modal yes/no box (end-turn confirm). */
export function drawConfirm(ctx, title, detail) {
  ctx.fillStyle = 'rgba(27,42,58,0.35)';
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  roundRect(ctx, 340, 300, 600, 180, 16, '#ffffff', INK, 5);
  text(ctx, title, 640, 356, 30, INK, 'center', 900);
  text(ctx, detail, 640, 394, 18, '#34506b', 'center', 700, 560);
  roundRect(ctx, 400, 414, 220, 46, 12, '#2fd06e', INK, 3);
  text(ctx, 'ENTER / E: YES', 510, 444, 18, INK, 'center', 900);
  roundRect(ctx, 660, 414, 220, 46, 12, '#f4f8fc', INK, 3);
  text(ctx, 'ESC: NO', 770, 444, 18, INK, 'center', 900);
}
