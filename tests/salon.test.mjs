// Salon Book rules: achievements, record keeping, collection summary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KEEPERS, ACHIEVEMENTS, loadBook, recordDuel,
  earnedAchievements, collectionSummary,
} from '../game/src/salon.js';
import { CATALOGUE } from '../game/src/cards.js';

test('three keepers frame the house', () => {
  assert.equal(KEEPERS.length, 3);
  assert.equal(KEEPERS[0].name, 'Madame Perigee');
  assert.equal(KEEPERS[2].name, 'Madame Aurelia');
  for (const k of KEEPERS) assert.ok(k.creed.length > 10 && k.life >= 18);
});

test('collection summary counts suits and legends', () => {
  const sum = collectionSummary(CATALOGUE);
  assert.equal(sum.total, 36);
  assert.equal(sum.bySuit.moon + sum.bySuit.tide + sum.bySuit.ember, 36);
  assert.equal(sum.legends, 4);
});

test('achievements unlock by their stated rules', () => {
  const got = earnedAchievements({
    won: true, difficulty: 'high-roller', lifeLeft: 1,
    maxGildedStrike: 12, resonanceCount: 3, wagerWon: true, rangBell: true,
  });
  assert.deepEqual(new Set(got), new Set([
    'first-bell', 'gilded-knife', 'resonant', 'wager-won',
    'salon-yours', 'high-roller', 'last-candle',
  ]));
  const none = earnedAchievements({
    won: false, difficulty: 'guest', lifeLeft: 0,
    maxGildedStrike: 4, resonanceCount: 1, wagerWon: false, rangBell: false,
  });
  assert.deepEqual(none, []);
});

test('recordDuel tracks wins, losses and unlocks once', () => {
  let book = loadBook(null);
  const win = { won: true, difficulty: 'regular', lifeLeft: 16,
    maxGildedStrike: 6, resonanceCount: 0, wagerWon: false, rangBell: true };
  book = recordDuel(book, win);
  book = recordDuel(book, win);
  book = recordDuel(book, { ...win, won: false, lifeLeft: 0 });
  assert.equal(book.wins, 2);
  assert.equal(book.losses, 1);
  assert.equal(book.bestLife, 16);
  assert.equal(book.unlocked.filter((id) => id === 'salon-yours').length, 1);
  assert.ok(book.unlocked.includes('untouched'));
  assert.equal(ACHIEVEMENTS.length, 8);
});
