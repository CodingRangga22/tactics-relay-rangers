// Balance harness: the autoplay bot plays every mission over many seeds in Node and prints win rates.
import { createBattle, activeUnit, runEnemyActivation } from '../game/src/battle-engine.js';
import { playBotActivation } from '../game/src/autoplay-bot.js';
import { MISSIONS } from '../game/src/missions.js';
import { mixSeed } from '../game/src/random.js';

const seeds = Number(process.argv[2] ?? 200);
const only = process.argv[3];

export function playMission(mission, seed) {
  const battle = createBattle(mission, [], seed);
  let guard = 0;
  while (!battle.outcome && guard < 2000) {
    guard += 1;
    const u = activeUnit(battle);
    if (!u) break;
    if (u.team === 'enemy') runEnemyActivation(battle);
    else playBotActivation(battle);
  }
  return battle;
}

for (const m of MISSIONS) {
  if (only && m.id !== only) continue;
  let wins = 0, rounds = 0, chain = 0, lost = 0;
  const reasons = {};
  for (let s = 1; s <= seeds; s += 1) {
    const b = playMission(m, mixSeed(s, 7));
    if (b.outcome?.outcome === 'victory') wins += 1;
    else reasons[b.outcome?.reason ?? 'stuck'] = (reasons[b.outcome?.reason ?? 'stuck'] ?? 0) + 1;
    rounds += b.round; chain += b.stats.bestChain; lost += b.stats.lost;
  }
  console.log(`${m.id.padEnd(10)} win ${(100 * wins / seeds).toFixed(1)}%  rounds ${(rounds / seeds).toFixed(1)}  bestChain ${(chain / seeds).toFixed(2)}  lost ${(lost / seeds).toFixed(2)}  ${JSON.stringify(reasons)}`);
}
