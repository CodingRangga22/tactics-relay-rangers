// Turn order: every living unit acts once a round, fastest first (allies win ties), interleaving both teams.

/** The order of unit ids for a new round. */
export function buildRoundOrder(units) {
  return units
    .filter((u) => u.alive && u.team !== 'neutral' && !u.inert)
    .sort((a, b) => b.spd - a.spd || (a.team === 'ally' ? -1 : 0) - (b.team === 'ally' ? -1 : 0) || a.id - b.id)
    .map((u) => u.id);
}

/** The next `count` activations from now: the rest of this round, then the predicted next rounds. */
export function upcomingTurns(battle, count) {
  const out = [];
  const alive = (id) => battle.units.some((u) => u.id === id && u.alive);
  for (let i = battle.turnPos; i < battle.order.length && out.length < count; i += 1) {
    if (alive(battle.order[i])) out.push({ id: battle.order[i], round: battle.round });
  }
  let round = battle.round + 1;
  while (out.length < count && round < battle.round + 4) {
    const next = buildRoundOrder(battle.units);
    if (next.length === 0) break;
    for (const id of next) if (out.length < count) out.push({ id, round });
    round += 1;
  }
  return out;
}

/** The next ally to act after the current activation (possibly next round), or null. */
export function nextAllyAfterCurrent(battle) {
  const upcoming = upcomingTurns(battle, 24);
  const current = battle.order[battle.turnPos];
  for (let i = 0; i < upcoming.length; i += 1) {
    if (i === 0 && upcoming[i].id === current && upcoming[i].round === battle.round) continue;
    const u = battle.units.find((v) => v.id === upcoming[i].id);
    if (u && u.alive && u.team === 'ally' && !u.inert) return u;
  }
  return null;
}
