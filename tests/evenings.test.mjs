// The Three Evenings campaign: keeper rules, draft, relics, run flow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGUE, buildDeck } from '../game/src/cards.js';
import {
  makeRng, newDuel, playCard, strikePhase, strikePreview, effectiveCost,
} from '../game/src/engine.js';
import {
  EVENINGS, RELICS, newRun, draftOffer, relicOffer,
  takeDraft, takeRelic, advanceRun, currentEvening,
} from '../game/src/evenings.js';

function byName(name) { return CATALOGUE.find((c) => c.name === name); }

test('three evenings escalate: life, rules, keepers', () => {
  assert.equal(EVENINGS.length, 3);
  assert.deepEqual(EVENINGS.map((e) => e.keeper),
    ['Madame Perigee', 'Admiral Undertow', 'Madame Aurelia']);
  assert.ok(EVENINGS[2].foeLife > EVENINGS[1].foeLife);
  assert.equal(new Set(EVENINGS.map((e) => e.rule)).size, 3);
  assert.equal(RELICS.length, 6);
});

test('draft and relic offers are three distinct, deterministic choices', () => {
  const run = newRun(7);
  assert.deepEqual(draftOffer(run), draftOffer(run));
  assert.equal(new Set(draftOffer(run)).size, 3);
  assert.equal(new Set(relicOffer(run)).size, 3);
  const after = takeRelic(takeDraft(run, draftOffer(run)[0]), relicOffer(run)[0]);
  assert.ok(!draftOffer(after).includes(after.drafted[0]));
  assert.ok(!relicOffer(after).includes(after.relics[0]));
});

test('a run advances evening by evening to champion', () => {
  let run = newRun(11);
  run = advanceRun(run);
  assert.equal(currentEvening(run).numeral, 'II');
  run = advanceRun(run);
  assert.equal(currentEvening(run).numeral, 'III');
  run = advanceRun(run);
  assert.ok(run.over && run.champion && run.wins === 3);
});

test('drafted cards join the deck; keeper decks lean into their suit', () => {
  const phoenix = byName('Phoenix Usher').id;
  const mine = buildDeck(makeRng(5), { extras: [phoenix] });
  assert.equal(mine.filter((id) => id === phoenix).length, 2);
  const hers = buildDeck(makeRng(5), { suitBias: 'moon' });
  const moon = hers.filter((id) => CATALOGUE.find((c) => c.id === id).suit === 'moon');
  assert.ok(moon.length > 12, 'moon keeper deck is moon-heavy');
});

test('keeper rules bend arrivals and the gilded lane', () => {
  const moon = newDuel(3, { keeperRule: 'moon-ward', foeName: 'Madame Perigee', foeLife: 18 });
  moon.turn = 'foe'; moon.foe.energy = 8;
  moon.foe.hand = [byName('Cinder Footman').id];
  playCard(moon, 'foe', 0, 0);
  assert.ok(moon.foe.lanes[0].wardUp, 'moon-ward grants ward on arrival');

  const tide = newDuel(3, { keeperRule: 'tide-swift' });
  tide.turn = 'foe'; tide.foe.energy = 8;
  tide.foe.hand = [byName('Cinder Footman').id];
  playCard(tide, 'foe', 0, 0);
  assert.ok(tide.foe.lanes[0].ready, 'tide-swift strikes at once');

  const crown = newDuel(3, { keeperRule: 'gilded-crown' });
  crown.gildedLane = 0;
  const card = byName('Ash Duelist');
  crown.foe.lanes[0] = { cardId: card.id, power: 3, health: 2, maxHealth: 2,
    keywords: [], ready: true, wardUp: false, frozen: false, justPlayed: false };
  assert.equal(strikePreview(crown, 'foe')[0], 9, 'gilded crown triples');
  strikePhase(crown, 'foe');
  assert.equal(crown.player.life, 11);
});

test('relics: brass bell, marked deck, gloves, second candle', () => {
  const bell = newDuel(9, { relics: ['brass-bell', 'second-candle'] });
  assert.equal(bell.player.life, 24);
  assert.equal(bell.player.hand.length, 5);
  bell.gildedLane = 1;
  const card = byName('Gilded Pyromancer');
  bell.player.lanes[1] = { cardId: card.id, power: 5, health: 3, maxHealth: 4,
    keywords: ['swift'], ready: true, wardUp: false, frozen: false, justPlayed: false };
  assert.equal(strikePreview(bell, 'player')[1], 12, '5 doubled + 2 bell');

  const gloves = newDuel(9, { relics: ['gilded-gloves'] });
  gloves.gildedLane = 2;
  assert.equal(effectiveCost(gloves, 'player', card, 2), card.cost - 1);
  assert.equal(effectiveCost(gloves, 'player', card, 0), card.cost);
});

test('sweep strikes every lane; rally raises every creature held', () => {
  const s = newDuel(13);
  s.player.energy = 8;
  for (let lane = 0; lane < 3; lane++) {
    const c = byName('Brine Page');
    s.foe.lanes[lane] = { cardId: c.id, power: 2, health: 3, maxHealth: 3,
      keywords: ['swift'], ready: true, wardUp: false, frozen: false, justPlayed: false };
    const mine = byName('Oyster Banker');
    s.player.lanes[lane] = { cardId: mine.id, power: 1, health: 4, maxHealth: 4,
      keywords: ['guard'], ready: true, wardUp: false, frozen: false, justPlayed: false };
  }
  s.player.hand = [byName('Returning Wave').id, byName('Encore of Ashes').id];
  playCard(s, 'player', 0, null);
  assert.ok(s.foe.lanes.every((slot) => slot && slot.health === 1));
  playCard(s, 'player', 0, null);
  assert.ok(s.player.lanes.every((slot) => slot.power === 2 && slot.health === 5));
});

test('full campaign duels finish under keeper rules and relics', () => {
  for (const ev of EVENINGS) {
    const s = newDuel(21, {
      foeName: ev.keeper, foeLife: ev.foeLife, keeperRule: ev.rule,
      suitBias: ev.suitBias, relics: ['brass-bell', 'iron-ledger'],
    });
    let guard = 0;
    while (!s.winner && guard++ < 300) {
      // both sides play greedily through the public engine surface
      const who = s.turn;
      let played = true;
      while (played && !s.winner) {
        played = false;
        for (let i = 0; i < s[who].hand.length && !played; i++) {
          for (let lane = 0; lane < 3; lane++) {
            const before = s[who].hand.length;
            playCard(s, who, i, lane);
            if (s[who].hand.length < before) { played = true; break; }
          }
          if (!played) {
            const before = s[who].hand.length;
            playCard(s, who, i, null);
            if (s[who].hand.length < before) played = true;
          }
        }
      }
      if (!s.winner) {
        strikePhase(s, who);
        if (!s.winner) {
          s.turn = who === 'player' ? 'foe' : 'player';
          if (s.turn === 'player') { s.round++; s.gildedLane = (s.gildedLane + 1) % 3; }
          const d = s[s.turn];
          d.maxEnergy = Math.min(8, d.maxEnergy + 1);
          d.energy = d.maxEnergy;
          d.suitsPlayedThisTurn = {};
          for (const slot of d.lanes) if (slot) slot.ready = true;
          if (d.deck.length) d.hand.push(d.deck.pop()); else d.life -= 1;
        }
      }
    }
    assert.ok(s.winner, `${ev.keeper} duel reaches a verdict`);
  }
});
