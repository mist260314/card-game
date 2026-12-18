// GILDED DUEL — engine and catalogue tests (node --test tests/).
// The salon's rules, checked the way a sceptical guest would: seeded
// duels replay exactly, the gilded lane doubles, resonance rewards
// sequencing, wards eat one hit, guards draw strikes, wagers settle,
// and Madame Aurelia can finish a duel against a random guest without
// the table ever breaking its own rules.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGUE, SUITS, cardById, buildDeck, deckStats } from '../game/src/cards.js';
import {
  makeRng, newDuel, canPlay, playCard, endTurn, aiTakeTurn, aiChooseMove,
  strikePhase, describeDuel, LANES, HAND_LIMIT, MAX_ENERGY,
} from '../game/src/engine.js';
import { portraitSvg, cardBackSvg } from '../game/src/art.js';

function byName(name) { return CATALOGUE.find((c) => c.name === name); }
function giveHand(state, who, names) {
  state[who].hand = names.map((n) => byName(n).id);
}
function place(state, who, lane, name, overrides = {}) {
  const card = byName(name);
  state[who].lanes[lane] = {
    cardId: card.id, power: card.power, health: card.health,
    maxHealth: card.health, keywords: [...card.keywords], ready: true,
    wardUp: card.keywords.includes('ward'), frozen: false, justPlayed: false,
    ...overrides,
  };
}

test('catalogue: 36 original cards, twelve per suit', () => {
  const stats = deckStats();
  assert.equal(stats.size, 36);
  assert.deepEqual(Object.keys(stats.bySuit).sort(), ['ember', 'moon', 'tide']);
  for (const suit of Object.keys(SUITS)) assert.equal(stats.bySuit[suit], 12);
  assert.ok(stats.byKind.creature >= 20 && stats.byKind.trick >= 12);
  assert.equal(stats.byRarity.legend, 4);
  const names = new Set(CATALOGUE.map((c) => c.name));
  assert.equal(names.size, CATALOGUE.length, 'every card name is unique');
  for (const card of CATALOGUE) {
    assert.ok(card.cost >= 1 && card.cost <= 7, card.name);
    assert.ok(card.flavour.length > 8, card.name);
    if (card.kind === 'creature') assert.ok(card.power >= 1 && card.health >= 1);
  }
});

test('deck: full catalogue, shuffled deterministically by seed', () => {
  const a = buildDeck(makeRng(42));
  const b = buildDeck(makeRng(42));
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, CATALOGUE.length);
  assert.notDeepEqual(a, buildDeck(makeRng(43)));
});

test('portraits: every card paints a distinct, stable SVG', () => {
  const seen = new Set();
  for (const card of CATALOGUE) {
    const svg = portraitSvg(card);
    assert.ok(svg.startsWith('<svg') && svg.includes('</svg>'), card.name);
    assert.equal(svg, portraitSvg(card), 'same seed, same portrait');
    seen.add(svg);
  }
  assert.equal(seen.size, CATALOGUE.length);
  assert.ok(cardBackSvg().includes('>G<'));
});

test('new duel: opening hands, energy and a gilded lane', () => {
  const s = newDuel(7);
  assert.equal(s.player.hand.length, 4);
  assert.equal(s.foe.hand.length, 4);
  assert.equal(s.player.life, 20);
  assert.equal(s.player.energy, 1);
  assert.ok(s.gildedLane >= 0 && s.gildedLane < LANES);
  assert.match(describeDuel(s), /Round 1/);
});

test('difficulty changes the terms of the duel', () => {
  assert.equal(newDuel(7, { difficulty: 'guest' }).foe.life, 16);
  const hard = newDuel(7, { difficulty: 'high-roller' });
  assert.equal(hard.foe.life, 24);
  assert.equal(hard.player.life, 18);
});

test('playing a creature: cost paid, lane filled, summoning sickness', () => {
  const s = newDuel(7);
  s.player.energy = 5;
  giveHand(s, 'player', ['Ash Duelist']);
  assert.ok(canPlay(s, 'player', 0, 1));
  assert.ok(!canPlay(s, 'player', 0, null));
  playCard(s, 'player', 0, 1);
  assert.equal(s.player.energy, 3);
  assert.equal(s.player.lanes[1].power, 3);
  assert.equal(s.player.lanes[1].ready, false, 'not swift, so it waits');
  assert.ok(!canPlay(s, 'player', 0, 1), 'hand is empty now');
});

test('swift creatures strike the turn they arrive', () => {
  const s = newDuel(7);
  s.player.energy = 5;
  s.gildedLane = 2;
  giveHand(s, 'player', ['Brine Page']);
  playCard(s, 'player', 0, 0);
  assert.equal(s.player.lanes[0].ready, true);
  endTurn(s, 'player');
  assert.equal(s.foe.life, 18, '2 power reached her face');
});

test('the gilded lane doubles its strike', () => {
  const s = newDuel(7);
  s.gildedLane = 1;
  place(s, 'player', 1, 'Ash Duelist'); // 3 power
  strikePhase(s, 'player');
  assert.equal(s.foe.life, 20 - 6);
});

test('resonance: second card of a suit arrives +1/+1', () => {
  const s = newDuel(7);
  s.player.energy = 8;
  giveHand(s, 'player', ['Cinder Footman', 'Ash Duelist']);
  playCard(s, 'player', 0, 0);
  playCard(s, 'player', 0, 1);
  assert.equal(s.player.lanes[0].power, 2, 'first ember card, no bonus');
  assert.equal(s.player.lanes[1].power, 4, 'second ember card resonates');
  assert.equal(s.player.lanes[1].health, 3);
});

test('ward absorbs the first damage, then breaks', () => {
  const s = newDuel(7);
  s.player.energy = 8;
  place(s, 'foe', 0, 'Pale Usher'); // 1/2 with ward
  giveHand(s, 'player', ['Spark of Scandal', 'Spark of Scandal']);
  playCard(s, 'player', 0, 0);
  assert.equal(s.foe.lanes[0].health, 2, 'ward ate the spark');
  assert.equal(s.foe.lanes[0].wardUp, false);
  playCard(s, 'player', 0, 0);
  assert.equal(s.foe.lanes[0], null, 'second spark (resonant, 3) removes it');
});

test('guard draws face-bound strikes to itself', () => {
  const s = newDuel(7);
  s.gildedLane = 2;
  place(s, 'player', 0, 'Ash Duelist');       // open lane, would hit face
  place(s, 'foe', 1, 'Oyster Banker');        // guard in another lane
  strikePhase(s, 'player');
  assert.equal(s.foe.life, 20, 'her face is untouched');
  assert.equal(s.foe.lanes[1].health, 1, 'the guard took 3');
});

test('thorn bites back and drain restores life', () => {
  const s = newDuel(7);
  s.gildedLane = 2;
  s.player.life = 10;
  place(s, 'player', 0, 'Moth Confessor');    // 2/2 drain
  place(s, 'foe', 0, 'Furnace Widow');        // 3/4 thorn
  strikePhase(s, 'player');
  assert.equal(s.foe.lanes[0].health, 2);
  assert.equal(s.player.life, 12, 'drained 2 back');
  assert.equal(s.player.lanes[0].health, 1, 'thorn dealt 1 back');
});

test('freeze makes a creature miss its strike, then thaws', () => {
  const s = newDuel(7);
  s.player.energy = 8;
  place(s, 'foe', 0, 'Ash Duelist');
  giveHand(s, 'player', ['Candle Snuffed']);
  playCard(s, 'player', 0, 0);
  assert.equal(s.foe.lanes[0].frozen, true);
  strikePhase(s, 'foe');
  assert.equal(s.player.life, 20, 'frozen duelist never struck');
  assert.equal(s.foe.lanes[0].frozen, false, 'thawed after missing');
});

test('wager: stake 3, strike for 4+ face damage, gain 6', () => {
  const s = newDuel(7);
  s.player.energy = 8;
  s.gildedLane = 0;
  place(s, 'player', 0, 'Ash Duelist'); // gilded: strikes for 6
  giveHand(s, 'player', ['The House Wagers']);
  playCard(s, 'player', 0, null);
  assert.equal(s.player.life, 17);
  endTurn(s, 'player');
  assert.equal(s.foe.life, 14);
  assert.equal(s.player.life, 23, 'stake returned with winnings');
});

test('wager lost when the exchange falls short', () => {
  const s = newDuel(7);
  s.player.energy = 8;
  s.gildedLane = 2;
  place(s, 'player', 0, 'Cinder Footman'); // strikes for 2 only
  giveHand(s, 'player', ['The House Wagers']);
  playCard(s, 'player', 0, null);
  endTurn(s, 'player');
  assert.equal(s.player.life, 17, 'the house keeps the stake');
});

test('tricks: draw, heal, energy and buff do what they say', () => {
  const s = newDuel(7);
  s.player.energy = 8;
  s.player.life = 9;
  place(s, 'player', 0, 'Cinder Footman');
  giveHand(s, 'player', ['Hushed Confession', 'Silver Reprieve', 'Second Tide', 'Pearl Dividend']);
  playCard(s, 'player', 0, null);
  assert.equal(s.player.hand.length, 5, 'drew 2, played 1 of 4');
  const idx = (name) => s.player.hand.findIndex((id) => cardById(id).name === name);
  playCard(s, 'player', idx('Silver Reprieve'), null);
  assert.equal(s.player.life, 15, 'heals 5, +1 for moon resonance');
  const before = s.player.energy;
  playCard(s, 'player', idx('Second Tide'), null);
  assert.equal(s.player.energy, before - 1 + 2);
  playCard(s, 'player', idx('Pearl Dividend'), 0);
  assert.equal(s.player.lanes[0].power, 5, '2 + 2 dividend + 1 tide resonance');
});

test('turn flow: rounds advance, gilded lane rotates, energy grows', () => {
  const s = newDuel(7);
  const firstGilded = s.gildedLane;
  endTurn(s, 'player');
  assert.equal(s.turn, 'foe');
  endTurn(s, 'foe');
  assert.equal(s.turn, 'player');
  assert.equal(s.round, 2);
  assert.equal(s.gildedLane, (firstGilded + 1) % LANES);
  assert.equal(s.player.maxEnergy, 2);
  assert.ok(s.player.maxEnergy <= MAX_ENERGY);
});

test('hand limit burns the excess draw', () => {
  const s = newDuel(7);
  s.player.energy = 8;
  giveHand(s, 'player', Array(HAND_LIMIT).fill('Cinder Footman'));
  s.player.hand[0] = byName('Hushed Confession').id;
  playCard(s, 'player', 0, null); // draw 2 into a 6-card hand
  assert.equal(s.player.hand.length, HAND_LIMIT);
});

test('lethal ends the duel and locks the table', () => {
  const s = newDuel(7);
  s.foe.life = 3;
  s.gildedLane = 2;
  place(s, 'player', 0, 'Ash Duelist');
  endTurn(s, 'player');
  assert.equal(s.winner, 'player');
  assert.equal(s.phase, 'over');
  assert.ok(!canPlay(s, 'foe', 0, 0));
});

test('Madame Aurelia plays a legal, complete turn', () => {
  const s = newDuel(11);
  endTurn(s, 'player');
  const handBefore = s.foe.hand.length;
  const events = aiTakeTurn(s);
  assert.ok(events.length > 0);
  assert.equal(s.turn, 'player', 'she hands the table back');
  assert.ok(s.foe.hand.length <= handBefore + 1);
});

test('AI takes lethal with a swift creature in the gilded lane', () => {
  const s = newDuel(11);
  endTurn(s, 'player');
  s.player.life = 4;
  s.gildedLane = 0;
  s.foe.energy = 8;
  s.foe.lanes = [null, null, null];
  s.player.lanes = [null, null, null];
  giveHand(s, 'foe', ['Brine Page']); // swift 2, gilded strikes for 4
  const move = aiChooseMove(s);
  assert.deepEqual(move, { handIndex: 0, lane: 0 });
});

test('full simulated duels always reach a verdict', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = newDuel(seed * 131);
    const rng = makeRng(seed * 17);
    let turns = 0;
    while (!s.winner && turns++ < 300) {
      // the guest plays randomly but legally
      let guard = 0;
      while (guard++ < 10) {
        const options = [];
        s.player.hand.forEach((id, i) => {
          for (let lane = 0; lane < LANES; lane++) {
            if (canPlay(s, 'player', i, lane)) options.push([i, lane]);
          }
          if (canPlay(s, 'player', i, null)) options.push([i, null]);
        });
        if (!options.length || rng() < 0.35) break;
        const [i, lane] = options[Math.floor(rng() * options.length)];
        playCard(s, 'player', i, lane);
        if (s.winner) break;
      }
      if (s.winner) break;
      endTurn(s, 'player');
      if (!s.winner) aiTakeTurn(s);
      assert.ok(s.player.hand.length <= HAND_LIMIT);
      assert.ok(s.foe.hand.length <= HAND_LIMIT);
      assert.ok(s.player.energy >= 0 && s.foe.energy >= 0);
    }
    assert.ok(s.winner, `seed ${seed} reached a verdict in ${turns} turns`);
  }
});

test('Madame Aurelia beats a purely random guest more often than not', () => {
  let foeWins = 0;
  const games = 60;
  for (let seed = 1; seed <= games; seed++) {
    const s = newDuel(seed * 977);
    const rng = makeRng(seed * 31);
    let turns = 0;
    while (!s.winner && turns++ < 300) {
      let guard = 0;
      while (guard++ < 10) {
        const options = [];
        s.player.hand.forEach((id, i) => {
          for (let lane = 0; lane < LANES; lane++) {
            if (canPlay(s, 'player', i, lane)) options.push([i, lane]);
          }
          if (canPlay(s, 'player', i, null)) options.push([i, null]);
        });
        if (!options.length || rng() < 0.4) break;
        const [i, lane] = options[Math.floor(rng() * options.length)];
        playCard(s, 'player', i, lane);
        if (s.winner) break;
      }
      if (s.winner) break;
      endTurn(s, 'player');
      if (!s.winner) aiTakeTurn(s);
    }
    if (s.winner === 'foe') foeWins++;
  }
  assert.ok(foeWins > games / 2, `Madame Aurelia won ${foeWins}/${games}`);
});
