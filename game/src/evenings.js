// GILDED DUEL — The Three Evenings, a roguelike salon campaign.
// One run, three keepers, escalating house rules. Win an evening and
// the salon offers a draft (keep 1 of 3 cards for your deck, forever
// this run) and a relic (a passive rule that bends every later duel).
// Lose and the run ends — the house keeps your drafted cards. Pure
// data + helpers: the controller in main.js stages the screens, the
// engine in engine.js enforces keeper rules and relics in the duel.

import { CATALOGUE } from './cards.js';
import { makeRng } from './engine.js';

export const EVENINGS = [
  {
    id: 'perigee', numeral: 'I', keeper: 'Madame Perigee',
    title: 'The Moon Accountant', glyph: '☾', foeLife: 18, playerLife: 20,
    rule: 'moon-ward', ruleName: 'Moonlit Wards',
    ruleText: 'Her creatures arrive with Ward — the first blow against each is forgiven.',
    intro: 'She counts your cards the way moons count tides. Evening one: prove you can count back.',
    suitBias: 'moon',
  },
  {
    id: 'undertow', numeral: 'II', keeper: 'Admiral Undertow',
    title: 'The Drowned Host', glyph: '≋', foeLife: 22, playerLife: 20,
    rule: 'tide-swift', ruleName: 'The Returning Tide',
    ruleText: 'His creatures strike the turn they arrive. No lane is ever safe to leave open.',
    intro: 'The tide always returns, and so does he — faster than you left him.',
    suitBias: 'tide',
  },
  {
    id: 'aurelia', numeral: 'III', keeper: 'Madame Aurelia',
    title: 'Keeper of the Salon', glyph: '♛', foeLife: 24, playerLife: 20,
    rule: 'gilded-crown', ruleName: 'The Gilded Crown',
    ruleText: 'In her salon the gilded lane strikes for triple — for her creatures only. Yours still double.',
    intro: 'The last candle. The whole salon, her rules, her lane. Take it from her.',
    suitBias: 'ember',
  },
];

export const RELICS = [
  { id: 'brass-bell', glyph: '🔔', name: 'The Brass Bell',
    text: 'Your gilded-lane creature strikes for +2 more.',
    detail: 'Every bell you ring, the gilded lane answers louder.' },
  { id: 'second-candle', glyph: '🕯', name: 'The Second Candle',
    text: 'Begin every duel with +4 life and an extra card.',
    detail: 'One candle for the duel, one for the way home.' },
  { id: 'marked-deck', glyph: '🂡', name: 'The Marked Deck',
    text: 'Resonance grants +2 instead of +1.',
    detail: 'The house marks its cards. Now so do you.' },
  { id: 'iron-ledger', glyph: '📒', name: 'The Iron Ledger',
    text: 'The first damage you take each round is reduced by 2.',
    detail: 'Every debt is written down. Some are written off.' },
  { id: 'gilded-gloves', glyph: '🧤', name: 'Gilded Gloves',
    text: 'Your creatures cost 1 less in the gilded lane.',
    detail: 'Handle gold long enough and it handles you back — kindly.' },
  { id: 'sommelier-key', glyph: '🗝', name: "The Sommelier's Key",
    text: 'Draw an extra card at the start of every round.',
    detail: 'He pours the final vintage. You hold the cellar key.' },
];

export function relicById(id) { return RELICS.find((r) => r.id === id) || null; }

// A fresh run: evening index, drafted card ids (extra copies added to
// the player's deck), relic ids, and the run seed every offer derives
// from, so a run replays exactly.
export function newRun(seed) {
  return { seed, evening: 0, drafted: [], relics: [], wins: 0, over: false, champion: false };
}

export function currentEvening(run) {
  return EVENINGS[Math.min(run.evening, EVENINGS.length - 1)];
}

// Draft offer: 3 distinct cards, weighted toward rares and legends —
// the salon rewards a winner properly. Deterministic per run+evening.
export function draftOffer(run) {
  const rng = makeRng(run.seed * 31 + run.evening * 101 + 7);
  const pool = CATALOGUE.filter((c) => !run.drafted.includes(c.id));
  const weighted = [];
  for (const card of pool) {
    const copies = card.rarity === 'legend' ? 3 : card.rarity === 'rare' ? 2 : 1;
    for (let i = 0; i < copies; i++) weighted.push(card.id);
  }
  const offer = [];
  while (offer.length < 3 && weighted.length) {
    const id = weighted[Math.floor(rng() * weighted.length)];
    if (!offer.includes(id)) offer.push(id);
  }
  return offer;
}

// Relic offer: 3 relics the run does not already hold.
export function relicOffer(run) {
  const rng = makeRng(run.seed * 17 + run.evening * 57 + 3);
  const pool = RELICS.filter((r) => !run.relics.includes(r.id)).map((r) => r.id);
  const offer = [];
  while (offer.length < 3 && pool.length) {
    const id = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    offer.push(id);
  }
  return offer;
}

export function takeDraft(run, cardId) {
  return { ...run, drafted: [...run.drafted, cardId] };
}
export function takeRelic(run, relicId) {
  return { ...run, relics: [...run.relics, relicId] };
}

// Advance after a won evening. Winning evening III crowns the run.
export function advanceRun(run) {
  const wins = run.wins + 1;
  if (run.evening >= EVENINGS.length - 1) {
    return { ...run, wins, over: true, champion: true };
  }
  return { ...run, wins, evening: run.evening + 1 };
}

export function runSummary(run) {
  const ev = currentEvening(run);
  return run.champion
    ? 'Champion of the Three Evenings'
    : `Evening ${ev.numeral} of III · ${run.drafted.length} drafted · ${run.relics.length} relics`;
}

const RUN_KEY = 'gilded-duel-three-evenings';
export function saveRun(storage, run) {
  try { storage && storage.setItem(RUN_KEY, JSON.stringify(run)); } catch { /* ignore */ }
}
export function loadRun(storage) {
  try {
    const raw = storage && storage.getItem(RUN_KEY);
    if (raw) { const run = JSON.parse(raw); if (!run.over) return run; }
  } catch { /* ignore */ }
  return null;
}
export function clearRun(storage) {
  try { storage && storage.removeItem(RUN_KEY); } catch { /* ignore */ }
}
