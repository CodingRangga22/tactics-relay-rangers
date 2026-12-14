// The eight terrain kinds that change a plan (plus open grass and rock walls): move cost, cover, height and turn-start effects.

export const TERRAIN = {
  grass: { id: 'grass', char: '.', name: 'Grass', cost: 1, note: 'open ground' },
  wall: { id: 'wall', char: '#', name: 'Rock', cost: 99, blocks: true, blocksSight: true, note: 'impassable' },
  cover: { id: 'cover', char: 'h', name: 'Hedge', cost: 2, cover: 20, note: 'half cover -20% hit' },
  high: { id: 'high', char: '^', name: 'Hill', cost: 2, high: true, note: 'high ground +10% hit, +1 range' },
  water: { id: 'water', char: '~', name: 'Shallows', cost: 3, accPenalty: 10, note: 'slow: costs 3 move' },
  fire: { id: 'fire', char: 'f', name: 'Fire', cost: 1, burn: 3, note: 'burns 3 at turn start' },
  ice: { id: 'ice', char: 'i', name: 'Ice', cost: 1, slide: true, note: 'slide until you stop' },
  mud: { id: 'mud', char: 'm', name: 'Mud', cost: 1, stop: true, note: 'stops your move' },
  door: { id: 'door', char: 'D', name: 'Gate', cost: 1, cover: 40, rangedOnly: true, note: 'chokepoint: full cover vs shots' },
  glade: { id: 'glade', char: 'g', name: 'Glade', cost: 1, heal: 3, note: 'heals 3 at turn start' },
};

/** The kinds that change the plan, in legend order (grass and rock are the canvas, not counted). */
export const PLAN_TERRAINS = ['cover', 'high', 'water', 'fire', 'ice', 'mud', 'door', 'glade'];

const BY_CHAR = new Map(Object.values(TERRAIN).map((t) => [t.char, t.id]));

/** The terrain id a map character stands for (unknown characters are grass). */
export function terrainForChar(char) {
  return BY_CHAR.get(char) ?? 'grass';
}

export function terrainInfo(id) {
  return TERRAIN[id] ?? TERRAIN.grass;
}

/** Movement points it costs to step onto a tile of this kind. */
export function moveCost(id) {
  return terrainInfo(id).cost;
}

/** The hit-chance penalty a defender on this tile gets against an attack (ranged or not). */
export function coverAgainst(id, ranged) {
  const t = terrainInfo(id);
  if (!t.cover) return 0;
  if (t.rangedOnly && !ranged) return 0;
  return t.cover;
}

export function isHighGround(id) {
  return terrainInfo(id).high === true;
}

/** What a tile does to the unit that starts its turn on it: burn damage or glade healing. */
export function turnStartEffect(id) {
  const t = terrainInfo(id);
  if (t.burn) return { kind: 'burn', amount: t.burn };
  if (t.heal) return { kind: 'heal', amount: t.heal };
  return null;
}
