// The campaign: the Ranger roster with its upgrades, cleared missions, upgrade offers after each victory, and save/continue.
import { MISSIONS } from './missions.js';
import { mixSeed, nextRandom } from './random.js';

const SAVE_KEY = 'relay-rangers.campaign.v1';

export const HEROES = [
  { kind: 'vanguard', name: 'Bram' },
  { kind: 'ranger', name: 'Tali' },
  { kind: 'medic', name: 'Ozzie' },
  { kind: 'striker', name: 'Vex' },
];

export const UPGRADES = [
  { id: 'hp', label: '+4 HP', stat: 'hp', amount: 4 },
  { id: 'atk', label: '+1 ATK', stat: 'atk', amount: 1 },
  { id: 'mov', label: '+1 MOVE', stat: 'mov', amount: 1 },
  { id: 'acc', label: '+8% ACC', stat: 'acc', amount: 8 },
  { id: 'def', label: '+1 DEF', stat: 'def', amount: 1 },
];

export function createCampaign(seed = 1) {
  return {
    seed,
    cleared: [],
    roster: HEROES.map((h) => ({ ...h, level: 1, bonus: { hp: 0, atk: 0, mov: 0, acc: 0, def: 0 } })),
    selected: 0,
  };
}

export function loadCampaign() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    return c && Array.isArray(c.roster) ? c : null;
  } catch {
    return null;
  }
}

export function saveCampaign(campaign) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(campaign));
  } catch {
    // Private windows can refuse storage: progress then lasts this visit only.
  }
}

/** A mission is open once the one before it is cleared. */
export function missionUnlocked(campaign, index) {
  return index === 0 || campaign.cleared.includes(MISSIONS[index - 1].id);
}

/** The squad for a mission: the roster hero of each class the mission fields, with their upgrades. */
export function squadFor(campaign, mission) {
  return mission.allies.map(([kind]) => {
    const hero = campaign.roster.find((h) => h.kind === kind) ?? { kind, name: null, bonus: {} };
    return { kind, name: hero.name, bonus: hero.bonus };
  });
}

/** Three upgrade offers (hero + stat) for clearing `missionIndex`, the same for the same campaign seed. */
export function offerUpgrades(campaign, missionIndex) {
  const dice = { rng: mixSeed(campaign.seed, 100 + missionIndex) };
  const offers = [];
  const heroes = campaign.roster.map((h, i) => i);
  while (offers.length < 3 && heroes.length > 0) {
    const hi = heroes.splice(Math.floor(nextRandom(dice) * heroes.length), 1)[0];
    const up = UPGRADES[Math.floor(nextRandom(dice) * UPGRADES.length)];
    offers.push({ hero: hi, upgrade: up.id });
  }
  return offers;
}

export function applyUpgrade(campaign, offer) {
  const hero = campaign.roster[offer.hero];
  const up = UPGRADES.find((u) => u.id === offer.upgrade);
  hero.bonus[up.stat] = (hero.bonus[up.stat] ?? 0) + up.amount;
  hero.level += 1;
}

export function markCleared(campaign, missionId) {
  if (!campaign.cleared.includes(missionId)) campaign.cleared.push(missionId);
}
