// The Relay rule: every action hands the next ally in the turn order a bonus that depends on what you did; unbroken chains grow it.

/** Relay kinds: what each action passes on, at chain 1-2 and at chain 3+ (boosted). */
export const RELAY_KINDS = {
  move: { id: 'move', from: 'a move', label: '+1 MOVE', boosted: '+2 MOVE', move: 1, boostMove: 2 },
  power: { id: 'power', from: 'an attack', label: '+2 DMG', boosted: '+3 DMG', dmg: 2, boostDmg: 3 },
  reach: { id: 'reach', from: 'a heal', label: '+1 RANGE', boosted: '+2 RANGE', range: 1, boostRange: 2 },
  cover: { id: 'cover', from: 'a guard', label: '+COVER', boosted: '+FULL COVER', cover: 20, boostCover: 40 },
};

/** The chain length at which a relay is boosted. */
export const CHAIN_BOOST_AT = 3;

/** What an activation passes on: its ability's relay kind, else 'move' if it moved, else nothing (waiting breaks the chain). */
export function relayKindForActivation(activation) {
  if (activation.relayKind) return activation.relayKind;
  if (activation.moved) return 'move';
  return null;
}

/** The concrete bonus numbers a relay grants. */
export function relayNumbers(relay) {
  if (!relay) return { move: 0, dmg: 0, range: 0, cover: 0 };
  const kind = RELAY_KINDS[relay.kind];
  const boosted = relay.chain >= CHAIN_BOOST_AT;
  return {
    move: (boosted ? kind.boostMove : kind.move) ?? 0,
    dmg: (boosted ? kind.boostDmg : kind.dmg) ?? 0,
    range: (boosted ? kind.boostRange : kind.range) ?? 0,
    cover: (boosted ? kind.boostCover : kind.cover) ?? 0,
  };
}

/** Short label for the badge over the receiving ally's portrait, e.g. "+2 DMG". */
export function relayLabel(relay) {
  if (!relay) return '';
  const kind = RELAY_KINDS[relay.kind];
  return relay.chain >= CHAIN_BOOST_AT ? kind.boosted : kind.label;
}

/** True when an activation used the relay it received: +DMG on a hit, +MOVE or +RANGE past its normal reach, cover by guarding or healing. */
export function relaySpent(received, activation) {
  if (!received) return false;
  return activation.spent === received.kind;
}

/**
 * Hand the giver's relay to the next ally. `received` is the relay the giver itself was holding this activation:
 * spending it extends the chain (chain 3+ boosts the bonus), otherwise a new chain starts at 1. `extra` is the
 * Herald's Rally Horn (+1 link).
 */
export function passRelay(kind, giver, nextAlly, received, spent, extra = 0) {
  if (!kind || !nextAlly) return null;
  const chain = (spent && received && received.toId === giver.id ? received.chain + 1 : 1) + extra;
  return { kind, fromId: giver.id, toId: nextAlly.id, chain };
}
