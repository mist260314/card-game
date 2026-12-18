// The Salon Book — collection gallery, house achievements and the
// keeper roster that frames every duel. Pure data + tiny helpers;
// rendering lives in main.js so this module stays testable.

// The three keepers of the Three Evenings campaign, in run order.
export const KEEPERS = [
  {
    id: 'perigee', name: 'Madame Perigee', title: 'The Moon Accountant · Evening I',
    glyph: '☾', life: 18,
    creed: 'She counts your cards the way moons count tides.',
    style: 'Moonlit Wards — her creatures arrive warded.',
  },
  {
    id: 'undertow', name: 'Admiral Undertow', title: 'The Drowned Host · Evening II',
    glyph: '≋', life: 22,
    creed: 'The house always wins. The tide always returns.',
    style: 'The Returning Tide — his creatures strike at once.',
  },
  {
    id: 'aurelia', name: 'Madame Aurelia', title: 'Keeper of the Salon · Evening III',
    glyph: '♛', life: 24,
    creed: 'Every lane is a wager. She merely collects.',
    style: 'The Gilded Crown — her gilded lane strikes for triple.',
  },
];

export const ACHIEVEMENTS = [
  { id: 'first-bell', name: 'First Bell', how: 'Ring the bell for the first time.' },
  { id: 'gilded-knife', name: 'Gilded Knife', how: 'Deal 10+ damage in one gilded strike.' },
  { id: 'resonant', name: 'Resonant', how: 'Trigger suit resonance three times in a duel.' },
  { id: 'wager-won', name: 'The Wager Pays', how: 'Win a wager card\u2019s bet.' },
  { id: 'salon-yours', name: 'The Salon Is Yours', how: 'Defeat Madame Aurelia.' },
  { id: 'high-roller', name: 'High Roller', how: 'Win on High Roller difficulty.' },
  { id: 'untouched', name: 'Untouched', how: 'Win with 15 or more life remaining.' },
  { id: 'last-candle', name: 'Last Candle', how: 'Win with exactly 1 life remaining.' },
];

const KEY = 'gilded-duel-salon-book';

export function loadBook(storage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* private mode */ }
  return { wins: 0, losses: 0, bestLife: 0, unlocked: [] };
}

export function saveBook(storage, book) {
  try { storage && storage.setItem(KEY, JSON.stringify(book)); } catch { /* ignore */ }
}

// Decide which achievements a finished duel earns. Pure function so the
// engine tests can pin the rules without a DOM.
export function earnedAchievements({ won, difficulty, lifeLeft, maxGildedStrike,
                                     resonanceCount, wagerWon, rangBell }) {
  const got = [];
  if (rangBell) got.push('first-bell');
  if (maxGildedStrike >= 10) got.push('gilded-knife');
  if (resonanceCount >= 3) got.push('resonant');
  if (wagerWon) got.push('wager-won');
  if (won) got.push('salon-yours');
  if (won && difficulty === 'high-roller') got.push('high-roller');
  if (won && lifeLeft >= 15) got.push('untouched');
  if (won && lifeLeft === 1) got.push('last-candle');
  return got;
}

export function recordDuel(book, result) {
  const next = { ...book, unlocked: [...book.unlocked] };
  if (result.won) { next.wins += 1; next.bestLife = Math.max(next.bestLife, result.lifeLeft); }
  else next.losses += 1;
  for (const id of earnedAchievements(result)) {
    if (!next.unlocked.includes(id)) next.unlocked.push(id);
  }
  return next;
}

export function collectionSummary(catalogue) {
  const bySuit = { moon: 0, tide: 0, ember: 0 };
  let legends = 0;
  for (const card of catalogue) {
    if (bySuit[card.suit] !== undefined) bySuit[card.suit] += 1;
    if (card.rarity === 'legend') legends += 1;
  }
  return { total: catalogue.length, bySuit, legends };
}
