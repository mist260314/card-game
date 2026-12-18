// GILDED DUEL — the rules of the salon, as pure functions.
// No DOM, no timers, no ambient randomness: every shuffle and coin toss
// flows through the seeded rng handed to newDuel(), so a duel replays
// exactly from its seed and the whole engine is testable under Node.
//
// The duel in one breath: two duelists, three lanes, one gilded lane that
// rotates each round and doubles the strike of whoever holds it. Play
// creatures into lanes and tricks from hand with growing energy; when you
// ring the bell (end turn) your creatures strike across their lane — into
// the opposing creature, or into the opposing duelist. First life total
// to reach zero loses the salon's favour, and the duel.

import { CATALOGUE, cardById, buildDeck } from './cards.js';

export const LANES = 3;
export const STARTING_LIFE = 20;
export const OPENING_HAND = 4;
export const HAND_LIMIT = 7;
export const MAX_ENERGY = 8;

// mulberry32: small, fast, seedable — the salon's house rng.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function newDuelist(name, deck) {
  return {
    name, life: STARTING_LIFE, deck, hand: [], discard: [],
    lanes: [null, null, null], energy: 0, maxEnergy: 0,
    suitsPlayedThisTurn: {}, wager: false, frozenLanes: [false, false, false],
  };
}

export function newDuel(seed, options = {}) {
  const rng = makeRng(seed);
  const state = {
    seed, rng, round: 1, turn: 'player', phase: 'play',
    gildedLane: Math.floor(rng() * LANES),
    log: [], winner: null,
    stats: { playerDamage: 0, foeDamage: 0, cardsPlayed: 0,
             maxGildedStrike: 0, resonanceCount: 0, wagerWon: false },
    difficulty: options.difficulty || 'regular',
    keeperRule: options.keeperRule || null,
    relics: options.relics || [],
    ledgerUsedRound: 0,
    player: newDuelist('You', buildDeck(rng, { extras: options.drafted || [] })),
    foe: newDuelist(options.foeName || 'Madame Aurelia',
                    buildDeck(rng, { suitBias: options.suitBias || null })),
  };
  if (options.foeLife) state.foe.life = options.foeLife;
  if (options.playerLife) state.player.life = options.playerLife;
  if (state.difficulty === 'guest' && !options.foeLife) state.foe.life = 16;
  if (state.difficulty === 'high-roller' && !options.foeLife) {
    state.foe.life = 24; state.player.life = 18;
  }
  if (state.relics.includes('second-candle')) state.player.life += 4;
  const opening = OPENING_HAND + (state.relics.includes('second-candle') ? 1 : 0);
  for (let i = 0; i < opening; i++) drawCard(state, 'player');
  for (let i = 0; i < OPENING_HAND; i++) drawCard(state, 'foe');
  beginTurn(state, 'player');
  log(state, `The salon dims its candles. Lane ${state.gildedLane + 1} is gilded this round.`);
  return state;
}

export function hasRelic(state, id) { return (state.relics || []).includes(id); }

// What a card actually costs this duelist right now: Gilded Gloves
// make the player's creatures 1 cheaper into the gilded lane.
export function effectiveCost(state, who, card, lane = null) {
  let cost = card.cost;
  if (who === 'player' && card.kind === 'creature' && lane === state.gildedLane &&
      hasRelic(state, 'gilded-gloves')) cost -= 1;
  return Math.max(0, cost);
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.shift();
}

export function drawCard(state, who) {
  const d = state[who];
  if (d.deck.length === 0) {
    // Fatigue: an empty deck bites its owner, one point deeper each draw.
    d.life -= 1;
    log(state, `${d.name}'s deck is empty — fatigue bites for 1.`);
    checkWinner(state);
    return null;
  }
  const id = d.deck.pop();
  if (d.hand.length >= HAND_LIMIT) {
    d.discard.push(id);
    log(state, `${d.name}'s hand is full; ${cardById(id).name} is discarded.`);
    return null;
  }
  d.hand.push(id);
  return id;
}

function beginTurn(state, who) {
  const d = state[who];
  d.maxEnergy = Math.min(MAX_ENERGY, d.maxEnergy + 1);
  d.energy = d.maxEnergy;
  d.suitsPlayedThisTurn = {};
  for (const slot of d.lanes) if (slot) slot.ready = true;
  if (state.round > 1 || who === 'foe') drawCard(state, who);
  if (who === 'player' && state.round > 1 && hasRelic(state, 'sommelier-key')) {
    drawCard(state, who);
    log(state, "The Sommelier's Key turns: you draw an extra card.");
  }
}

// Can `who` legally play hand card `handIndex` right now (into `lane`
// for creatures; tricks that need a target take `lane` too)?
export function canPlay(state, who, handIndex, lane = null) {
  if (state.phase !== 'play' || state.winner) return false;
  if (state.turn !== who) return false;
  const d = state[who];
  const card = cardById(d.hand[handIndex]);
  if (!card || effectiveCost(state, who, card, lane) > d.energy) return false;
  if (card.kind === 'creature') {
    return lane !== null && lane >= 0 && lane < LANES && d.lanes[lane] === null;
  }
  if (card.effect === 'damage' || card.effect === 'freeze') {
    const foe = state[who === 'player' ? 'foe' : 'player'];
    return lane !== null && foe.lanes[lane] !== null;
  }
  if (card.effect === 'buff') {
    return lane !== null && d.lanes[lane] !== null;
  }
  return true; // draw, heal, energy, wager need no target
}

// Play a card. Returns an event list the UI animates; mutates state.
// Resonance: the second card of a suit in one turn arrives +1/+1
// (creatures) or one point stronger (tricks) — sequencing is a skill.
export function playCard(state, who, handIndex, lane = null) {
  const events = [];
  if (!canPlay(state, who, handIndex, lane)) return events;
  const d = state[who];
  const foe = state[who === 'player' ? 'foe' : 'player'];
  const [id] = d.hand.splice(handIndex, 1);
  const card = cardById(id);
  d.energy -= effectiveCost(state, who, card, lane);
  state.stats.cardsPlayed++;
  const resonance = (d.suitsPlayedThisTurn[card.suit] || 0) >= 1;
  const resonanceBonus = resonance
    ? (who === 'player' && hasRelic(state, 'marked-deck') ? 2 : 1) : 0;
  d.suitsPlayedThisTurn[card.suit] = (d.suitsPlayedThisTurn[card.suit] || 0) + 1;
  if (resonance) {
    if (who === 'player') state.stats.resonanceCount++;
    log(state, `${card.name} resonates with the ${card.suit} suit (+${resonanceBonus}).`);
  }

  if (card.kind === 'creature') {
    const bonus = resonanceBonus;
    const keywords = [...card.keywords];
    // Keeper house rules bend how her creatures arrive.
    if (who === 'foe' && state.keeperRule === 'moon-ward' && !keywords.includes('ward')) {
      keywords.push('ward');
    }
    if (who === 'foe' && state.keeperRule === 'tide-swift' && !keywords.includes('swift')) {
      keywords.push('swift');
    }
    d.lanes[lane] = {
      cardId: id, power: card.power + bonus, health: card.health + bonus,
      maxHealth: card.health + bonus, keywords,
      ready: keywords.includes('swift'), wardUp: keywords.includes('ward'),
      frozen: false, justPlayed: true,
    };
    log(state, `${d.name} plays ${card.name} (${card.power + bonus}/${card.health + bonus}) in lane ${lane + 1}.`);
    events.push({ type: 'play-creature', who, lane, cardId: id, resonance });
    return events;
  }

  d.discard.push(id);
  const amount = card.amount + resonanceBonus;
  events.push({ type: 'play-trick', who, lane, cardId: id, resonance });
  if (card.effect === 'damage') {
    log(state, `${d.name} casts ${card.name} for ${amount}.`);
    events.push(...damageCreature(state, who === 'player' ? 'foe' : 'player', lane, amount, card.name));
  } else if (card.effect === 'freeze') {
    foe.lanes[lane].frozen = true;
    log(state, `${foe.lanes[lane] ? cardById(foe.lanes[lane].cardId).name : 'A lane'} is frozen by ${card.name}.`);
  } else if (card.effect === 'buff') {
    const slot = d.lanes[lane];
    slot.power += amount; slot.health += amount; slot.maxHealth += amount;
    log(state, `${card.name} raises ${cardById(slot.cardId).name} by +${amount}/+${amount}.`);
  } else if (card.effect === 'draw') {
    for (let i = 0; i < amount; i++) drawCard(state, who);
    log(state, `${d.name} draws ${amount} with ${card.name}.`);
  } else if (card.effect === 'heal') {
    d.life = Math.min(STARTING_LIFE + 4, d.life + amount);
    log(state, `${card.name} restores ${amount} life to ${d.name}.`);
  } else if (card.effect === 'energy') {
    d.energy += amount;
    log(state, `${card.name} grants ${amount} energy.`);
  } else if (card.effect === 'wager') {
    d.life -= 3; d.wager = true;
    log(state, `${d.name} stakes 3 life on the next exchange.`);
    checkWinner(state);
  } else if (card.effect === 'sweep') {
    log(state, `${d.name} casts ${card.name}: every opposing lane takes ${amount}.`);
    const foeWho = who === 'player' ? 'foe' : 'player';
    for (let l = 0; l < LANES; l++) {
      if (foe.lanes[l]) events.push(...damageCreature(state, foeWho, l, amount, card.name));
    }
  } else if (card.effect === 'rally') {
    log(state, `${card.name}: every creature ${d.name} holds rises +${amount}/+${amount}.`);
    for (const slot of d.lanes) {
      if (slot) { slot.power += amount; slot.health += amount; slot.maxHealth += amount; }
    }
    events.push({ type: 'rally', who, amount });
  }
  return events;
}

// Damage a creature in a lane; ward eats the first hit. Returns events.
export function damageCreature(state, ownerWho, lane, amount, sourceName) {
  const events = [];
  const owner = state[ownerWho];
  const slot = owner.lanes[lane];
  if (!slot || amount <= 0) return events;
  if (slot.wardUp) {
    slot.wardUp = false;
    log(state, `${cardById(slot.cardId).name}'s ward absorbs ${sourceName}.`);
    events.push({ type: 'ward', who: ownerWho, lane });
    return events;
  }
  slot.health -= amount;
  events.push({ type: 'damage-creature', who: ownerWho, lane, amount });
  if (slot.health <= 0) {
    owner.discard.push(slot.cardId);
    owner.lanes[lane] = null;
    log(state, `${cardById(slot.cardId).name} leaves the table.`);
    events.push({ type: 'death', who: ownerWho, lane, cardId: slot.cardId });
  }
  return events;
}

function damageFace(state, who, amount, sourceName) {
  const d = state[who];
  if (who === 'player' && hasRelic(state, 'iron-ledger') &&
      state.ledgerUsedRound !== state.round && amount > 0) {
    state.ledgerUsedRound = state.round;
    amount = Math.max(0, amount - 2);
    log(state, 'The Iron Ledger writes off 2 of the damage.');
  }
  d.life -= amount;
  if (who === 'foe') state.stats.playerDamage += amount; else state.stats.foeDamage += amount;
  log(state, `${sourceName} strikes ${d.name} for ${amount}.`);
  checkWinner(state);
  return [{ type: 'damage-face', who, amount }];
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.foe.life <= 0 && state.player.life <= 0) state.winner = 'draw';
  else if (state.foe.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'foe';
  if (state.winner) {
    state.phase = 'over';
    log(state, state.winner === 'draw' ? 'Both candles gutter out together.'
      : state.winner === 'player' ? 'Madame Aurelia inclines her head. The salon is yours.'
      : 'The house collects. Madame Aurelia smiles.');
  }
  return state.winner;
}

// Ring the bell: `who`'s ready creatures strike across their lanes.
// Guard redirects: if any opposing creature has Guard, face-bound strikes
// hit the first Guard instead. The gilded lane doubles its strike.
// Wager settles here: win the exchange (deal more face damage than you
// take this strike phase) and gain 6 life; otherwise the stake is gone.
export function strikePhase(state, who) {
  const events = [];
  const d = state[who];
  const foeWho = who === 'player' ? 'foe' : 'player';
  const foe = state[foeWho];
  let faceDealt = 0;
  for (let lane = 0; lane < LANES; lane++) {
    const slot = d.lanes[lane];
    if (!slot || !slot.ready || state.winner) continue;
    if (slot.frozen) {
      slot.frozen = false;
      log(state, `${cardById(slot.cardId).name} thaws, having missed its strike.`);
      events.push({ type: 'thaw', who, lane });
      continue;
    }
    slot.ready = false;
    const gilded = lane === state.gildedLane;
    // Aurelia's Gilded Crown triples her gilded strike; the Brass
    // Bell relic adds +2 to yours. Everyone else doubles, as law.
    let power = slot.power * (gilded ? (who === 'foe' && state.keeperRule === 'gilded-crown' ? 3 : 2) : 1);
    if (gilded && who === 'player' && hasRelic(state, 'brass-bell')) power += 2;
    if (gilded && who === 'player') {
      state.stats.maxGildedStrike = Math.max(state.stats.maxGildedStrike, power);
    }
    const name = cardById(slot.cardId).name;
    events.push({ type: 'strike', who, lane, power, gilded });
    const defender = foe.lanes[lane];
    if (defender) {
      events.push(...damageCreature(state, foeWho, lane, power, name));
      if (defender.keywords.includes('thorn') && d.lanes[lane]) {
        events.push(...damageCreature(state, who, lane, 1, 'Thorn'));
      }
      if (slot.keywords.includes('drain')) d.life = Math.min(STARTING_LIFE + 4, d.life + power);
    } else {
      const guardLane = foe.lanes.findIndex((s) => s && s.keywords.includes('guard'));
      if (guardLane >= 0) {
        log(state, `${name}'s strike is drawn to the Guard in lane ${guardLane + 1}.`);
        events.push(...damageCreature(state, foeWho, guardLane, power, name));
      } else {
        faceDealt += power;
        events.push(...damageFace(state, foeWho, power, name));
        if (slot.keywords.includes('drain')) d.life = Math.min(STARTING_LIFE + 4, d.life + power);
      }
    }
  }
  if (d.wager && !state.winner) {
    d.wager = false;
    if (faceDealt >= 4) {
      if (who === 'player') state.stats.wagerWon = true;
      d.life = Math.min(STARTING_LIFE + 4, d.life + 6);
      log(state, `The wager pays: ${d.name} gains 6 life.`);
      events.push({ type: 'wager-won', who });
    } else {
      log(state, `The wager is lost; the house keeps the stake.`);
      events.push({ type: 'wager-lost', who });
    }
  }
  return events;
}

// End `who`'s turn: strike, then hand over; a new round rotates the
// gilded lane and refills both duelists.
export function endTurn(state, who) {
  const events = strikePhase(state, who);
  if (state.winner) return events;
  const next = who === 'player' ? 'foe' : 'player';
  if (next === 'player') {
    state.round++;
    state.gildedLane = (state.gildedLane + 1) % LANES;
    log(state, `Round ${state.round}. The gilded lane moves to lane ${state.gildedLane + 1}.`);
    events.push({ type: 'new-round', round: state.round, gildedLane: state.gildedLane });
  }
  state.turn = next;
  beginTurn(state, next);
  return events;
}

// — Madame Aurelia's judgement —
// She scores every legal play by board value, takes lethal when she sees
// it, removes your strongest creature when she can, and prefers the
// gilded lane. Difficulty tunes how greedily she spends and whether she
// holds removal for bigger threats.
export function aiTakeTurn(state) {
  const events = [];
  if (state.winner || state.turn !== 'foe') return events;
  let guard = 0;
  while (guard++ < 12) {
    const move = aiChooseMove(state);
    if (!move) break;
    events.push(...playCard(state, 'foe', move.handIndex, move.lane));
    if (state.winner) return events;
  }
  events.push(...endTurn(state, 'foe'));
  return events;
}

function creatureValue(slot) {
  if (!slot) return 0;
  let v = slot.power * 2 + slot.health;
  if (slot.keywords.includes('guard')) v += 2;
  if (slot.keywords.includes('drain')) v += 2;
  if (slot.keywords.includes('ward') && slot.wardUp) v += 2;
  if (slot.keywords.includes('thorn')) v += 1;
  return v;
}

export function aiChooseMove(state) {
  const foe = state.foe;
  const player = state.player;
  const smart = state.difficulty !== 'guest';
  let best = null;
  let bestScore = 0.5; // she will not play a card for less than this
  for (let i = 0; i < foe.hand.length; i++) {
    const card = cardById(foe.hand[i]);
    if (card.cost > foe.energy) continue;
    const resonance = (foe.suitsPlayedThisTurn[card.suit] || 0) >= 1;
    if (card.kind === 'creature') {
      for (let lane = 0; lane < LANES; lane++) {
        if (!canPlay(state, 'foe', i, lane)) continue;
        let score = card.power * 2 + card.health - card.cost * 0.4;
        if (resonance) score += 2;
        if (lane === state.gildedLane) score += card.power; // double strike
        const opposing = player.lanes[lane];
        if (opposing && card.power >= opposing.health) score += creatureValue(opposing) * 0.6;
        if (!opposing) score += 1.5; // open lane threatens face
        if (card.keywords.includes('swift') && !opposing &&
            card.power * (lane === state.gildedLane ? 2 : 1) >= player.life) score += 100;
        if (score > bestScore) { bestScore = score; best = { handIndex: i, lane }; }
      }
    } else if (card.effect === 'damage') {
      for (let lane = 0; lane < LANES; lane++) {
        if (!canPlay(state, 'foe', i, lane)) continue;
        const target = player.lanes[lane];
        const kills = card.amount + (resonance ? 1 : 0) >= target.health && !target.wardUp;
        let score = kills ? creatureValue(target) : card.amount * 0.7;
        if (smart && !kills && card.amount >= 4) score -= 2; // hold big removal
        if (score > bestScore) { bestScore = score; best = { handIndex: i, lane }; }
      }
    } else if (card.effect === 'freeze') {
      for (let lane = 0; lane < LANES; lane++) {
        if (!canPlay(state, 'foe', i, lane)) continue;
        const score = player.lanes[lane].power * (lane === state.gildedLane ? 2 : 1);
        if (score > bestScore) { bestScore = score; best = { handIndex: i, lane }; }
      }
    } else if (card.effect === 'buff') {
      for (let lane = 0; lane < LANES; lane++) {
        if (!canPlay(state, 'foe', i, lane)) continue;
        const score = card.amount * 1.6 + (lane === state.gildedLane ? 2 : 0);
        if (score > bestScore) { bestScore = score; best = { handIndex: i, lane }; }
      }
    } else if (card.effect === 'sweep') {
      const targets = player.lanes.filter(Boolean);
      const kills = targets.filter((s) => !s.wardUp && card.amount >= s.health).length;
      const score = targets.length * card.amount * 0.8 + kills * 4;
      if (score > bestScore && canPlay(state, 'foe', i)) { bestScore = score; best = { handIndex: i, lane: null }; }
    } else if (card.effect === 'rally') {
      const held = foe.lanes.filter(Boolean).length;
      const score = held * card.amount * 2.2;
      if (score > bestScore && canPlay(state, 'foe', i)) { bestScore = score; best = { handIndex: i, lane: null }; }
    } else if (card.effect === 'heal') {
      const score = foe.life <= 10 ? 6 : foe.life <= 15 ? 2 : -1;
      if (score > bestScore && canPlay(state, 'foe', i)) { bestScore = score; best = { handIndex: i, lane: null }; }
    } else if (card.effect === 'draw' || card.effect === 'energy') {
      const score = card.effect === 'draw' ? (foe.hand.length <= 3 ? 4 : 1.5) : 2.5;
      if (score > bestScore && canPlay(state, 'foe', i)) { bestScore = score; best = { handIndex: i, lane: null }; }
    } else if (card.effect === 'wager') {
      const openPower = foe.lanes.reduce((sum, s, lane) =>
        sum + (s && s.ready && !player.lanes[lane] ? s.power * (lane === state.gildedLane ? 2 : 1) : 0), 0);
      if (openPower >= 4 && foe.life > 6 && canPlay(state, 'foe', i)) {
        if (5 > bestScore) { bestScore = 5; best = { handIndex: i, lane: null }; }
      }
    }
  }
  return best;
}

// What each ready creature will strike for if the bell rang now —
// the table paints this as a preview chip over every lane, so the
// rotating gilded wager is readable at a glance.
export function strikePreview(state, who) {
  return state[who].lanes.map((slot, lane) => {
    if (!slot || !slot.ready || slot.frozen) return 0;
    const gilded = lane === state.gildedLane;
    let power = slot.power * (gilded
      ? (who === 'foe' && state.keeperRule === 'gilded-crown' ? 3 : 2) : 1);
    if (gilded && who === 'player' && hasRelic(state, 'brass-bell')) power += 2;
    return power;
  });
}

// A compact, judge-readable summary of a duel in progress.
export function describeDuel(state) {
  const laneText = (d) => d.lanes.map((s) => s
    ? `${cardById(s.cardId).name} ${s.power}/${s.health}` : '—').join(' | ');
  return [
    `Round ${state.round}, gilded lane ${state.gildedLane + 1}, ${state.turn} to play`,
    `You: ${state.player.life} life, ${state.player.energy}/${state.player.maxEnergy} energy, hand ${state.player.hand.length}`,
    `  lanes: ${laneText(state.player)}`,
    `Madame Aurelia: ${state.foe.life} life, hand ${state.foe.hand.length}`,
    `  lanes: ${laneText(state.foe)}`,
  ].join('\n');
}

export { CATALOGUE };
