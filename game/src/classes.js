// Unit classes (the Rangers' squad), enemy kinds (the Rustbucket Raiders), the boss and the escort cart: stats and ability lists.

/** Player classes: each has its own silhouette (unit-silhouettes.js) and three abilities. */
export const CLASSES = {
  vanguard: { id: 'vanguard', name: 'Vanguard', role: 'shield wall', hp: 24, atk: 7, def: 3, mov: 4, spd: 5, acc: 90, crit: 5, abilities: ['strike', 'shield_bash', 'bulwark'] },
  ranger: { id: 'ranger', name: 'Ranger', role: 'long bow', hp: 16, atk: 6, def: 1, mov: 4, spd: 7, acc: 85, crit: 15, abilities: ['arrow', 'pin_shot', 'arc_shot'] },
  medic: { id: 'medic', name: 'Medic', role: 'healer', hp: 16, atk: 4, def: 1, mov: 4, spd: 6, acc: 90, crit: 5, abilities: ['staff', 'patch', 'aegis'] },
  striker: { id: 'striker', name: 'Striker', role: 'fast blade', hp: 18, atk: 7, def: 2, mov: 5, spd: 8, acc: 88, crit: 20, abilities: ['slash', 'lunge', 'sprint'] },
  sapper: { id: 'sapper', name: 'Sapper', role: 'fire bombs', hp: 17, atk: 6, def: 2, mov: 4, spd: 5, acc: 85, crit: 5, abilities: ['wrench', 'firebomb', 'blast_charge'] },
  frostcaller: { id: 'frostcaller', name: 'Frostcaller', role: 'ice mage', hp: 15, atk: 6, def: 1, mov: 4, spd: 6, acc: 88, crit: 10, abilities: ['frost_bolt', 'gale', 'ice_bridge'] },
  scout: { id: 'scout', name: 'Scout', role: 'marks prey', hp: 14, atk: 5, def: 1, mov: 6, spd: 9, acc: 90, crit: 15, abilities: ['dagger', 'mark', 'smoke'] },
  herald: { id: 'herald', name: 'Herald', role: 'relay boost', hp: 18, atk: 5, def: 2, mov: 4, spd: 6, acc: 88, crit: 5, abilities: ['baton', 'rally', 'surge'] },
};

/** Enemy kinds: one strike each (`range`, `power`), some with a twist (`aoe` blast, `heals`, `push`). */
export const ENEMY_KINDS = {
  raider: { id: 'raider', name: 'Raider', hp: 14, atk: 6, def: 1, mov: 4, spd: 6, acc: 80, crit: 5, range: [1, 1], power: 0 },
  slinger: { id: 'slinger', name: 'Slingbot', hp: 11, atk: 5, def: 0, mov: 3, spd: 5, acc: 80, crit: 5, range: [2, 4], power: 0 },
  rammer: { id: 'rammer', name: 'Rammer', hp: 13, atk: 7, def: 1, mov: 6, spd: 9, acc: 78, crit: 10, range: [1, 1], power: 0, push: 1 },
  patcher: { id: 'patcher', name: 'Patcher', hp: 12, atk: 3, def: 1, mov: 4, spd: 7, acc: 100, crit: 0, range: [1, 3], power: 0, heals: 5 },
  boomer: { id: 'boomer', name: 'Boomer', hp: 12, atk: 5, def: 0, mov: 3, spd: 4, acc: 75, crit: 0, range: [2, 3], power: 0, aoe: 1 },
  shieldbot: { id: 'shieldbot', name: 'Shieldbot', hp: 22, atk: 5, def: 3, mov: 3, spd: 3, acc: 80, crit: 0, range: [1, 1], power: 0 },
  captain: { id: 'captain', name: 'Captain Crank', hp: 24, atk: 7, def: 2, mov: 4, spd: 7, acc: 85, crit: 10, range: [1, 2], power: 0, elite: true, holds: true },
  gearjaw: { id: 'gearjaw', name: 'GEARJAW', hp: 36, atk: 7, def: 2, mov: 3, spd: 4, acc: 85, crit: 5, range: [1, 2], power: 0, aoe: 1, boss: true },
};

/** Neither side's fighter: the cart the Rangers escort (it rolls on its own at each round's end). */
export const NEUTRAL_KINDS = {
  cart: { id: 'cart', name: 'Supply Cart', hp: 36, atk: 0, def: 2, mov: 2, spd: 0, acc: 0, crit: 0 },
};

export function classDef(id) {
  return CLASSES[id] ?? ENEMY_KINDS[id] ?? NEUTRAL_KINDS[id];
}
