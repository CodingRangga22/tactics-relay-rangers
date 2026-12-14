// The campaign's missions: maps, starting squads and foes, reinforcement waves, and how each objective is won or lost.

/**
 * Map legend: . grass, # rock, h hedge (half cover), ^ hill (high ground), ~ shallows (slow), f fire, i ice, m mud,
 * D gate (chokepoint), g glade (heals). Objectives: rout (defeat all), hold (keep foes off a zone N rounds),
 * escort (the cart rolls along `route`), assassinate / boss (defeat `targetKind`), survive (last N rounds).
 */
export const MISSIONS = [
  {
    id: 'meadow',
    name: 'Sunny Meadow',
    brief: 'Rout the Raider scouts. Chain your relays!',
    objective: { type: 'rout', limit: 12 },
    map: [
      '..h....~...^^',
      '.......~..h^^',
      '..^^...~.....',
      '..^^..hm....h',
      'g.....##...h.',
      '......~~.....',
      '..h...~...g..',
      '.....h~..^...',
      '......~..^..h',
    ],
    allies: [['vanguard', 3, 4], ['ranger', 2, 2], ['medic', 1, 5], ['striker', 2, 6]],
    enemies: [['raider', 10, 3], ['raider', 10, 6], ['slinger', 11, 1], ['slinger', 9, 7], ['rammer', 12, 4]],
    waves: [],
  },
  {
    id: 'mill',
    name: 'Windmill Hill',
    brief: 'Hold the mill 6 rounds. No foe may stand on it at round end.',
    objective: { type: 'hold', rounds: 6, zone: [[6, 4], [7, 4], [6, 5], [7, 5]] },
    map: [
      '###....#..~~~',
      '#.....h#..~i~',
      '..^...D....i.',
      '..^.........f',
      '.............',
      '.h.........m.',
      '#.....##D....',
      '#..g...#....f',
      '###....#...^.',
    ],
    allies: [['vanguard', 5, 4], ['ranger', 2, 3], ['medic', 4, 5], ['striker', 5, 6]],
    enemies: [['raider', 11, 3], ['raider', 11, 6], ['slinger', 12, 0], ['rammer', 12, 5]],
    waves: [
      { round: 2, units: [['raider', 12, 2], ['slinger', 12, 8]] },
      { round: 4, units: [['rammer', 12, 4], ['raider', 12, 7]] },
    ],
  },
  {
    id: 'road',
    name: 'Cart Road',
    brief: 'Escort the supply cart east. It rolls 2 tiles a round if the road is clear.',
    objective: { type: 'escort', limit: 11, route: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4], [12, 4]], step: 2 },
    map: [
      '..h..~~...h..',
      '.^^..~~..^^..',
      '..h......^...',
      '.....h.....h.',
      '.............',
      '..m...h...f..',
      '.~~......g...',
      '.~~..^^..h...',
      '.....^^......',
    ],
    allies: [['vanguard', 1, 3], ['sapper', 1, 5], ['medic', 0, 6], ['scout', 2, 2]],
    neutrals: [['cart', 0, 4]],
    enemies: [['raider', 8, 2], ['raider', 9, 6], ['boomer', 11, 3], ['slinger', 11, 7]],
    waves: [
      { round: 2, units: [['raider', 12, 1], ['rammer', 12, 8]] },
      { round: 4, units: [['patcher', 12, 0], ['raider', 12, 6]] },
    ],
  },
  {
    id: 'camp',
    name: "Crank's Camp",
    brief: 'Assassinate Captain Crank behind the gates. His guards do not matter.',
    objective: { type: 'assassinate', targetKind: 'captain', limit: 10 },
    map: [
      '....~~..#....',
      '..^.~~..#.h..',
      '........D....',
      '..h.....#..^.',
      '....g...#....',
      '..h.....#..^.',
      '........D....',
      '..^.~~..#.h..',
      '....~~..#....',
    ],
    allies: [['striker', 1, 4], ['scout', 2, 2], ['ranger', 0, 3], ['herald', 1, 6]],
    enemies: [['captain', 11, 4], ['shieldbot', 9, 2], ['shieldbot', 9, 6], ['raider', 6, 3], ['slinger', 10, 1], ['patcher', 12, 4]],
    waves: [{ round: 4, units: [['raider', 12, 0], ['raider', 12, 8]] }],
  },
  {
    id: 'pass',
    name: 'Frost Pass',
    brief: 'Survive 7 rounds on the ice. Waves come every round.',
    objective: { type: 'survive', rounds: 7 },
    map: [
      '##..i..ii..##',
      '#..iii..i...#',
      '..^..h....i..',
      '..^....~~....',
      '.g.....~~..f.',
      '..^....~~....',
      '..h..i....i..',
      '#...ii..iii.#',
      '##..i...i..##',
    ],
    allies: [['frostcaller', 2, 4], ['vanguard', 3, 3], ['medic', 1, 5], ['ranger', 2, 2]],
    enemies: [['raider', 10, 2], ['raider', 10, 6], ['boomer', 12, 4]],
    waves: [
      { round: 2, units: [['rammer', 12, 2], ['slinger', 12, 6]] },
      { round: 3, units: [['raider', 12, 3], ['patcher', 12, 5]] },
      { round: 4, units: [['boomer', 12, 1], ['raider', 12, 7]] },
      { round: 5, units: [['shieldbot', 12, 4], ['rammer', 12, 2]] },
      { round: 6, units: [['raider', 12, 3], ['slinger', 12, 6]] },
    ],
  },
  {
    id: 'foundry',
    name: 'Gearjaw Foundry',
    brief: 'Scrap GEARJAW, the Raider boss. At half HP it overdrives.',
    objective: { type: 'boss', targetKind: 'gearjaw', limit: 12 },
    map: [
      '..f...#...f..',
      '..f.^.#.^.f..',
      '......D......',
      '.h..f.....f..',
      'g...........m',
      '.h..f.....f..',
      '......D......',
      '..f.^.#.^.f..',
      '..f...#...f..',
    ],
    allies: [['vanguard', 2, 4], ['sapper', 1, 3], ['frostcaller', 1, 5], ['herald', 0, 4]],
    enemies: [['gearjaw', 10, 4], ['shieldbot', 8, 3], ['shieldbot', 8, 5], ['raider', 9, 7]],
    waves: [
      { round: 3, units: [['raider', 12, 0], ['slinger', 12, 8]] },
      { round: 6, units: [['rammer', 12, 2], ['patcher', 12, 6]] },
    ],
  },
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

const OBJECTIVE_TITLES = { rout: 'DEFEAT ALL', hold: 'HOLD THE MILL', escort: 'ESCORT CART', assassinate: 'GET CRANK', survive: 'SURVIVE', boss: 'SCRAP GEARJAW' };

/** The objective banner text: a title and its live status, e.g. {title: 'DEFEAT ALL', status: '3 LEFT'}. */
export function objectiveLabel(battle) {
  const o = battle.mission.objective;
  const foes = battle.units.filter((u) => u.alive && u.team === 'enemy').length + pendingWaveCount(battle);
  if (o.type === 'hold' || o.type === 'survive') return { title: OBJECTIVE_TITLES[o.type], status: `ROUND ${Math.min(battle.round, o.rounds)}/${o.rounds}`, foes };
  if (o.type === 'escort') return { title: OBJECTIVE_TITLES.escort, status: `${o.route.length - 1 - (battle.cartStep ?? 0)} TILES`, foes };
  if (o.targetKind) {
    const t = battle.units.find((u) => u.kind === o.targetKind);
    return { title: OBJECTIVE_TITLES[o.type], status: t && t.alive ? `${t.hp} HP` : 'DOWN', foes };
  }
  return { title: OBJECTIVE_TITLES[o.type] ?? 'WIN', status: `${foes} LEFT`, foes };
}

export function pendingWaveCount(battle) {
  return battle.mission.waves.filter((w) => w.round > battle.round).reduce((n, w) => n + w.units.length, 0);
}

/** Round end on an escort: the cart rolls up to `step` tiles along its route while the next tile is free. */
export function advanceCart(battle) {
  const o = battle.mission.objective;
  const cart = battle.units.find((u) => u.kind === 'cart' && u.alive);
  if (o.type !== 'escort' || !cart) return null;
  let moved = 0;
  for (let i = 0; i < o.step; i += 1) {
    const next = o.route[(battle.cartStep ?? 0) + 1];
    if (!next || battle.units.some((u) => u.alive && u !== cart && u.x === next[0] && u.y === next[1])) break;
    cart.x = next[0];
    cart.y = next[1];
    battle.cartStep = (battle.cartStep ?? 0) + 1;
    moved += 1;
  }
  return moved;
}

/**
 * Check the mission's end. `when` is 'action' (after any activation) or 'roundEnd'. Returns
 * {outcome: 'victory'|'defeat', reason} or null while it goes on.
 */
export function evaluateObjective(battle, when) {
  const o = battle.mission.objective;
  const allies = battle.units.filter((u) => u.alive && u.team === 'ally' && !u.inert);
  const foes = battle.units.filter((u) => u.alive && u.team === 'enemy');
  if (allies.length === 0) return { outcome: 'defeat', reason: 'The squad was knocked out' };
  if (o.type === 'rout') {
    if (foes.length === 0 && pendingWaveCount(battle) === 0) return { outcome: 'victory', reason: 'Every Raider defeated' };
    if (when === 'roundEnd' && battle.round >= o.limit) return { outcome: 'defeat', reason: `Out of time (${o.limit} rounds)` };
  }
  if (o.targetKind) {
    const t = battle.units.find((u) => u.kind === o.targetKind);
    if (t && !t.alive) return { outcome: 'victory', reason: `${t.name} defeated` };
  }
  if (o.type === 'escort') {
    const cart = battle.units.find((u) => u.kind === 'cart');
    if (cart && !cart.alive) return { outcome: 'defeat', reason: 'The cart was wrecked' };
    if ((battle.cartStep ?? 0) >= o.route.length - 1) return { outcome: 'victory', reason: 'The cart made it through' };
  }
  if (o.limit && when === 'roundEnd' && battle.round >= o.limit && o.type !== 'rout') return { outcome: 'defeat', reason: `Out of time (${o.limit} rounds)` };
  if (o.type === 'survive' && when === 'roundEnd' && battle.round >= o.rounds) return { outcome: 'victory', reason: `Survived ${o.rounds} rounds` };
  if (o.type === 'hold' && when === 'roundEnd') {
    const onZone = foes.find((f) => o.zone.some(([x, y]) => f.x === x && f.y === y));
    if (onZone) return { outcome: 'defeat', reason: `${onZone.name} took the mill` };
    if (battle.round >= o.rounds) return { outcome: 'victory', reason: `Held the mill ${o.rounds} rounds` };
  }
  return null;
}
