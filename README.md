# tactics-relay-rangers

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/CodingRangga22/tactics-relay-rangers/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/CodingRangga22/tactics-relay-rangers/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**RELAY RANGERS** is a bright, original turn-based tactics game for the browser. Its one rule: **every action hands the next ally a bonus**. Whatever a Ranger does passes a RELAY to the next ally in the turn order: a move passes +1 MOVE, an attack +2 DMG, a heal +1 RANGE, a guard +COVER. Spend the bonus you were handed and the chain grows; at chain x3 every relay is boosted. The turn-order bar shows the bonus riding on the next ally's portrait.

- A 13x9 diorama board: every tile a block, hills raised 14 px, rock cliffs 28 px (units stand on top), shallows sunk with waterfalls over the front edge; interleaved turn order by speed; move and attack ranges drawn as light tints with outlined edges
- An itemised forecast (hit from its base with each modifier, damage parts, KILL tag, counter, when the target acts next) and a relay plan ribbon that spells out the chain and the strike it sets up
- 6 status effects shown as icons on the units (burn, chill, pinned, guarded, marked, shaken) and 3 difficulties on the mission select
- 8 squad classes drawn as small figures with their own prop and distinct silhouettes (Vanguard shield, Ranger bow, Medic cross staff, Striker twin blades, Sapper bomb, Frostcaller ice staff, Scout dagger, Herald flag), 24 abilities that combine: push into fire, set tiles ablaze, freeze shallows to ice, mark prey, smoke cover, and the Herald's Rally Horn that adds a link to the relay chain
- Terrain that changes the plan: hedges (half cover), hills (high ground), shallows (slow), fire, ice (slide), mud (stops you), gates (chokepoint cover) and healing glades
- 7 Raider kinds plus the boss GEARJAW (it overdrives at half HP); the AI telegraphs its next strike on the board (red marked tile with the damage it will deal)
- Attack forecast before you commit (hit %, damage, crit, counter, and why), a log that says why a shot missed
- 6 campaign missions with different objectives: defeat all, hold the mill, escort the cart, assassinate Captain Crank, survive the Frost Pass, scrap the boss; victory and defeat screens, an 8-hero roster with upgrades, save/continue
- Undo move, end-turn confirm, synthesized sound, a deterministic autoplay bot (`?autoplay=1`)
- Vanilla JavaScript, Canvas 2D and WebAudio: every unit, tile and sound is made in code. No network, no build step.

Controls: **mouse** (click a blue tile to move, a foe to see the forecast, again to strike) or **keyboard**: **Tab** cycle units · **arrows** cursor · **Enter** confirm · **Esc** cancel · **1-3** ability · **U** undo move · **E** end turn · **L** terrain legend · **M** mute.

## Run it

```sh
# play: serve game/ then open http://localhost:8080
node serve.ts
# hand-in (writes out/dossier.json)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# balance: the autoplay bot over 200 seeds per mission
node tools/bot-sim.mjs 200
# screenshots: real renders of the ?shot= scenes in headless Chrome
node tools/capture-shots.mjs screenshots
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
