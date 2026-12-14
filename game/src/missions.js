// The campaign's missions: maps, starting squads and foes, reinforcement waves, and how each objective is won or lost.

/**
 * Map legend: . grass, # rock, h hedge (half cover), ^ hill (high ground), ~ shallows (slow), f fire, i ice, m mud,
 * D gate (chokepoint), g glade (heals). Objectives: rout (defeat all), hold (keep foes off a zone N rounds).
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
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

const OBJECTIVE_TITLES = { rout: 'DEFEAT ALL', hold: 'HOLD THE MILL' };

/** The objective banner text: a title and its live status, e.g. {title: 'DEFEAT ALL', status: '3 LEFT'}. */
export function objectiveLabel(battle) {
  const o = battle.mission.objective;
  const foes = battle.units.filter((u) => u.alive && u.team === 'enemy').length + pendingWaveCount(battle);
  if (o.type === 'hold') return { title: OBJECTIVE_TITLES.hold, status: `ROUND ${Math.min(battle.round, o.rounds)}/${o.rounds}`, foes };
  return { title: OBJECTIVE_TITLES[o.type] ?? 'WIN', status: `${foes} LEFT`, foes };
}

export function pendingWaveCount(battle) {
  return battle.mission.waves.filter((w) => w.round > battle.round).reduce((n, w) => n + w.units.length, 0);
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
  if (o.type === 'hold' && when === 'roundEnd') {
    const onZone = foes.find((f) => o.zone.some(([x, y]) => f.x === x && f.y === y));
    if (onZone) return { outcome: 'defeat', reason: `${onZone.name} took the mill` };
    if (battle.round >= o.rounds) return { outcome: 'victory', reason: `Held the mill ${o.rounds} rounds` };
  }
  return null;
}
