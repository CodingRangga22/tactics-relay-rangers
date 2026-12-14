// Unit classes (the Rangers' squad) and enemy kinds (the Rustbucket Raiders): stats, silhouette shape and ability lists.

/** Player classes. `shape` names the silhouette drawn by unit-silhouettes.js: every class has its own outline. */
export const CLASSES = {
  vanguard: {
    id: 'vanguard', name: 'Vanguard', role: 'shield wall', shape: 'shield',
    hp: 24, atk: 7, def: 3, mov: 4, spd: 5, acc: 90, crit: 5,
    abilities: ['strike', 'shield_bash', 'bulwark'],
  },
  ranger: {
    id: 'ranger', name: 'Ranger', role: 'long bow', shape: 'bow',
    hp: 16, atk: 6, def: 1, mov: 4, spd: 7, acc: 85, crit: 15,
    abilities: ['arrow', 'pin_shot', 'arc_shot'],
  },
  medic: {
    id: 'medic', name: 'Medic', role: 'healer', shape: 'cross',
    hp: 16, atk: 4, def: 1, mov: 4, spd: 6, acc: 90, crit: 5,
    abilities: ['staff', 'patch', 'aegis'],
  },
  striker: {
    id: 'striker', name: 'Striker', role: 'fast blade', shape: 'blade',
    hp: 18, atk: 7, def: 2, mov: 5, spd: 8, acc: 88, crit: 20,
    abilities: ['slash', 'lunge', 'sprint'],
  },
};

/** Enemy kinds. Each strikes with one attack (`range`, `power`); some have a special (`aoe`, `heals`). */
export const ENEMY_KINDS = {
  raider: {
    id: 'raider', name: 'Raider', shape: 'horns',
    hp: 14, atk: 6, def: 1, mov: 4, spd: 6, acc: 80, crit: 5, range: [1, 1], power: 0,
  },
  slinger: {
    id: 'slinger', name: 'Slingbot', shape: 'antenna',
    hp: 11, atk: 5, def: 0, mov: 3, spd: 5, acc: 80, crit: 5, range: [2, 4], power: 0,
  },
  rammer: {
    id: 'rammer', name: 'Rammer', shape: 'wedge',
    hp: 13, atk: 7, def: 1, mov: 6, spd: 9, acc: 78, crit: 10, range: [1, 1], power: 0, push: 1,
  },
};

export function classDef(id) {
  return CLASSES[id] ?? ENEMY_KINDS[id];
}
