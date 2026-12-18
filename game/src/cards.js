// GILDED DUEL — the salon's card catalogue.
// Every card is an original invention of the house: three suits (Moon, Tide,
// Ember), creatures that hold a lane, and salon tricks (spells). `art` seeds
// the procedural constellation portrait each card is dealt with, so no two
// cards in the salon ever wear the same face.

export const SUITS = {
  moon:  { name: 'Moon',  glyph: '☾', hue: '#c9b8ff', deep: '#3a2d6b' },
  tide:  { name: 'Tide',  glyph: '≋', hue: '#7fe3d0', deep: '#0d4a4a' },
  ember: { name: 'Ember', glyph: '✦', hue: '#ffb36b', deep: '#6b2d12' },
};

// keyword glossary shown on the title screen and in card tooltips
export const KEYWORDS = {
  swift:  'Swift — strikes the turn it is played.',
  guard:  'Guard — the lane opposite must strike this card first.',
  drain:  'Drain — damage it deals also restores your life.',
  thorn:  'Thorn — attackers take 1 damage back.',
  ward:   'Ward — ignores the first damage it would take.',
  gilded: 'Gilded lane — the creature holding it strikes for double.',
  resonance: 'Resonance — second card of a suit in a turn gains +1.',
  sweep: 'Sweep — a trick that strikes every opposing creature.',
  rally: 'Rally — a trick that raises every creature you hold.',
};

let nextId = 1;
function creature(name, suit, cost, power, health, rarity, keywords, flavour, art) {
  return { id: nextId++, kind: 'creature', name, suit, cost, power, health,
           rarity, keywords, flavour, art };
}
function trick(name, suit, cost, rarity, effect, amount, flavour, art) {
  return { id: nextId++, kind: 'trick', name, suit, cost, rarity,
           effect, amount, flavour, art };
}

// 36 unique cards — twelve per suit. A duelling deck takes one copy of
// each; in the Three Evenings campaign, drafted cards join your deck
// as extra copies and keeper decks lean into their own suit.
export const CATALOGUE = [
  // — Moon: patience, wards and theft of tempo —
  creature('Pale Usher',        'moon', 1, 1, 2, 'common', ['ward'],        'He seats late guests beside their regrets.', 11),
  creature('Moth Confessor',    'moon', 2, 2, 2, 'common', ['drain'],       'Tell her everything. She keeps the light.', 23),
  creature('Velvet Astronomer', 'moon', 3, 2, 5, 'rare',   ['guard'],       'She charts losses before they happen.', 37),
  creature('The Ninth Guest',   'moon', 4, 4, 4, 'rare',   ['ward'],        'Eight invitations were sent. Nine arrived.', 41),
  creature('Madame Perigee',    'moon', 6, 5, 7, 'legend', ['guard','drain'],'The salon orbits her, politely.', 53),
  trick('Hushed Confession',    'moon', 2, 'common', 'draw', 2,   'Two secrets, traded at par.', 61),
  trick('Candle Snuffed',       'moon', 3, 'rare',   'freeze', 0, 'One lane sleeps until the next bell.', 67),
  trick('Silver Reprieve',      'moon', 2, 'common', 'heal', 5,   'The house forgives five points of debt.', 71),

  // — Tide: flow, return and drowning arithmetic —
  creature('Brine Page',        'tide', 1, 2, 1, 'common', ['swift'],       'Fast feet, wet footprints.', 83),
  creature('Oyster Banker',     'tide', 2, 1, 4, 'common', ['guard'],       'Every pearl is a small, patient loan.', 89),
  creature('Current Dancer',    'tide', 3, 3, 3, 'common', ['swift'],       'She leads; the river follows.', 97),
  creature('The Drowned Valet', 'tide', 4, 3, 6, 'rare',   ['thorn'],       'Still holding your coat. Still dripping.', 103),
  creature('Admiral Undertow',  'tide', 6, 6, 6, 'legend', ['swift','thorn'],'Retired from the sea. Not from winning.', 109),
  trick('Second Tide',          'tide', 1, 'common', 'energy', 2, 'The water comes back for what it lent.', 113),
  trick('Riptide Rebuke',       'tide', 3, 'rare',   'damage', 4, 'Four points of cold correction.', 127),
  trick('Pearl Dividend',       'tide', 2, 'common', 'buff', 2,   'Interest, paid in muscle.', 131),

  // — Ember: appetite, sparks and expensive courage —
  creature('Cinder Footman',    'ember', 1, 2, 1, 'common', [],             'He carries trays and grudges equally hot.', 137),
  creature('Ash Duelist',       'ember', 2, 3, 2, 'common', [],             'Her honour is flammable and well kept.', 139),
  creature('Furnace Widow',     'ember', 3, 3, 4, 'rare',   ['thorn'],      'She has buried three husbands and one stove.', 149),
  creature('Gilded Pyromancer', 'ember', 5, 5, 4, 'rare',   ['swift'],      'Applause is just fire, agreeing.', 151),
  creature('The Last Sommelier','ember', 7, 7, 7, 'legend', ['drain'],      'He pours the final vintage himself.', 157),
  trick('Spark of Scandal',     'ember', 1, 'common', 'damage', 2, 'Two points, and everyone saw.', 163),
  trick('Champagne Sabre',      'ember', 4, 'rare',   'damage', 6, 'Six points, opened with ceremony.', 167),
  trick('Kindled Pride',        'ember', 2, 'common', 'buff', 3,   'Pride burns brighter than caution.', 173),

  // — House cards: the salon itself intervenes —
  creature('Clockwork Croupier', 'moon', 3, 3, 3, 'rare',  ['guard'],      'He deals at exactly sixty beats a minute.', 179),
  creature('Mirror Attendant',  'tide', 4, 4, 5, 'rare',  ['ward'],       'She reflects your best angle back at you.', 181),
  trick('The House Wagers',     'ember', 3, 'rare',  'wager', 0,  'Stake 3 life. Win the next exchange, gain 6.', 191),

  // — The second dealing: nine cards the keepers kept face-down —
  creature('Lantern Archivist', 'moon', 2, 1, 3, 'common', ['ward'],       'She files every shadow by candlelight.', 197),
  creature('Sister of Bells',   'moon', 5, 4, 6, 'rare',   ['guard','drain'],'When she rings, the whole salon listens.', 199),
  trick('Moonlit Audit',       'moon', 3, 'rare',   'draw', 3,   'Three secrets, reconciled at midnight.', 211),
  creature('Pearl Diver',       'tide', 2, 2, 3, 'common', ['swift'],      'Down for pearls, up for applause.', 223),
  creature("Leviathan's Secretary",'tide', 5, 5, 5, 'rare', ['thorn','ward'],'She schedules the deep. It keeps her hours.', 227),
  trick('Returning Wave',      'tide', 4, 'rare',   'sweep', 2,  'The tide collects from every lane at once.', 229),
  creature('Gilded Fencer',     'ember', 3, 4, 2, 'common', ['swift'],      'Her riposte is already gilded.', 233),
  creature('Phoenix Usher',     'ember', 6, 6, 4, 'legend', ['swift','drain'],'He has shown guests to this seat before. In other centuries.', 239),
  trick('Encore of Ashes',     'ember', 3, 'rare',   'rally', 1,  'Every creature you hold rises for one more bow.', 241),
];

export function cardById(id) {
  return CATALOGUE.find((c) => c.id === id) || null;
}

// A duelling deck: the full catalogue, shuffled by the caller's rng.
// Campaign decks bend it: `extras` are drafted card ids added as extra
// copies; `suitBias` duplicates that suit's commons and rares, so a
// keeper's deck leans into the suit they rule.
export function buildDeck(rng, options = {}) {
  const deck = CATALOGUE.map((c) => c.id);
  for (const id of options.extras || []) deck.push(id);
  if (options.suitBias) {
    for (const card of CATALOGUE) {
      if (card.suit === options.suitBias && card.rarity !== 'legend') deck.push(card.id);
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function deckStats() {
  const bySuit = { moon: 0, tide: 0, ember: 0 };
  const byKind = { creature: 0, trick: 0 };
  const byRarity = { common: 0, rare: 0, legend: 0 };
  let totalCost = 0;
  for (const card of CATALOGUE) {
    bySuit[card.suit]++;
    byKind[card.kind]++;
    byRarity[card.rarity]++;
    totalCost += card.cost;
  }
  return { size: CATALOGUE.length, bySuit, byKind, byRarity,
           averageCost: totalCost / CATALOGUE.length };
}
