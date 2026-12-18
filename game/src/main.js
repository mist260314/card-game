// GILDED DUEL — the controller. Owns the duel state, translates clicks
// into engine calls, animates the events the engine returns (lunges,
// floating damage, the bell), and stages the four screenshot scenes the
// salon is judged by (?shot=title|table|win|loss&seed=N).

import { CATALOGUE, cardById } from './cards.js';
import {
  newDuel, canPlay, playCard, endTurn, aiTakeTurn, LANES,
} from './engine.js';
import {
  cardEl, renderTable, renderPlayerChip, renderLegend, floatNumber, laneNode,
} from './ui.js';
import { sfx, setSoundEnabled, soundEnabled } from './sound.js';
import {
  KEEPERS, ACHIEVEMENTS, loadBook, saveBook, recordDuel, collectionSummary,
} from './salon.js';

const $ = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let state = null;
let selected = null;      // hand index of the chosen card
let busy = false;         // animation / Madame Aurelia is moving
let difficulty = 'regular';

function paint(hintText) {
  const targets = new Set();
  if (selected !== null && state && !busy) {
    for (let lane = 0; lane < LANES; lane++) {
      if (canPlay(state, 'player', selected, lane)) {
        const card = cardById(state.player.hand[selected]);
        const who = card.kind === 'creature' || card.effect === 'buff' ? 'player' : 'foe';
        targets.add(`${who}:${lane}`);
      }
    }
  }
  renderTable(state, { selected, targets });
  renderPlayerChip(state);
  if (hintText !== undefined) $('#hint').textContent = hintText;
}

function defaultHint() {
  if (!state || state.winner) return '';
  if (state.turn !== 'player') return 'Madame Aurelia considers her hand…';
  if (selected !== null) {
    const card = cardById(state.player.hand[selected]);
    if (card.kind === 'creature') return `Choose a lane for ${card.name}.`;
    if (card.effect === 'damage' || card.effect === 'freeze') return `Choose her creature for ${card.name}.`;
    if (card.effect === 'buff') return `Choose your creature for ${card.name}.`;
    return `Click ${card.name} again to play it.`;
  }
  const playable = state.player.hand.some((id) => cardById(id).cost <= state.player.energy);
  return playable
    ? 'Click a card, then a glowing lane. Ring the bell to strike.'
    : 'Nothing more to play — ring the bell and strike.';
}

// Animate a batch of engine events over the pre-event board, then paint.
async function animate(events, who) {
  for (const ev of events) {
    if (ev.type === 'strike') {
      const node = laneNode(ev.who, ev.lane);
      const cardNode = node && node.querySelector('.card');
      if (cardNode) {
        cardNode.classList.add(ev.who === 'player' ? 'lunge-up' : 'lunge-down');
        sfx.strike();
        await sleep(430);
        cardNode.classList.remove('lunge-up', 'lunge-down');
      }
    } else if (ev.type === 'damage-creature' || ev.type === 'damage-face') {
      const node = ev.type === 'damage-face'
        ? laneNode(ev.who, state.gildedLane)
        : laneNode(ev.who, ev.lane);
      floatNumber(node, `−${ev.amount}`, ev.who === 'foe' ? '#ffd98a' : '#ff9a8a');
      if (ev.type === 'damage-creature') {
        const cardNode = node && node.querySelector('.card');
        if (cardNode) cardNode.classList.add('hit');
      } else sfx.hurt();
      await sleep(300);
    } else if (ev.type === 'death') {
      sfx.death();
      await sleep(220);
    } else if (ev.type === 'ward') {
      floatNumber(laneNode(ev.who, ev.lane), 'ward', '#c9b8ff');
      await sleep(260);
    } else if (ev.type === 'wager-won') {
      sfx.heal();
    }
  }
  paint(defaultHint());
}

async function afterAction(events, who) {
  await animate(events, who);
  if (state.winner) { showEnd(); return; }
  if (state.turn === 'foe' && !busy) {
    busy = true;
    paint('Madame Aurelia considers her hand…');
    await sleep(650);
    const aiEvents = aiTakeTurn(state);
    const plays = aiEvents.filter((e) => e.type.startsWith('play'));
    if (plays.length) { sfx.play(); paint('Madame Aurelia plays.'); await sleep(750); }
    await animate(aiEvents.filter((e) => !e.type.startsWith('play')), 'foe');
    busy = false;
    selected = null;
    paint(defaultHint());
    if (state.winner) showEnd();
  }
}

async function onHandClick(index) {
  if (busy || !state || state.turn !== 'player' || state.winner) return;
  const card = cardById(state.player.hand[index]);
  if (card.cost > state.player.energy) return;
  if (selected === index) {
    // second click plays targetless tricks
    if (canPlay(state, 'player', index, null) && card.kind === 'trick' &&
        !['damage', 'freeze', 'buff'].includes(card.effect)) {
      selected = null;
      const events = playCard(state, 'player', index, null);
      sfx.trick();
      paint(defaultHint());
      await afterAction(events, 'player');
    } else {
      selected = null;
      paint(defaultHint());
    }
    return;
  }
  selected = index;
  sfx.select();
  paint(defaultHint());
}

async function onLaneClick(who, lane) {
  if (busy || selected === null || !state || state.turn !== 'player') return;
  if (!canPlay(state, 'player', selected, lane)) return;
  const card = cardById(state.player.hand[selected]);
  const index = selected;
  selected = null;
  const events = playCard(state, 'player', index, lane);
  if (card.kind === 'creature') sfx.play(); else sfx.trick();
  paint(defaultHint());
  await afterAction(events, 'player');
}

async function onBell() {
  if (busy || !state || state.turn !== 'player' || state.winner) return;
  busy = true;
  selected = null;
  sfx.bell();
  const events = endTurn(state, 'player');
  await animate(events, 'player');
  busy = false;
  if (state.winner) { showEnd(); return; }
  await afterAction([], 'player'); // hands over to Madame Aurelia
}

function showEnd() {
  const won = state.winner === 'player';
  const end = $('#end');
  end.classList.remove('hidden');
  end.classList.toggle('loss', !won);
  $('#end-title').textContent = state.winner === 'draw' ? 'A DRAWN SALON' : won ? 'VICTORY' : 'DEFEAT';
  $('#end-verdict').textContent = won
    ? 'Madame Aurelia inclines her head. “The salon is yours — this evening.”'
    : state.winner === 'draw'
      ? 'Both candles gutter out together. The house calls it even.'
      : 'The house collects. “Do come again,” she says, already shuffling.';
  const stats = [
    [state.round, 'Rounds'],
    [state.stats.playerDamage, 'Damage dealt'],
    [state.stats.cardsPlayed, 'Cards played'],
    [`${Math.max(0, state.player.life)} ♥`, 'Life remaining'],
  ];
  $('#end-stats').innerHTML = stats
    .map(([v, k]) => `<div class="st"><div class="v">${v}</div><div class="k">${k}</div></div>`)
    .join('');
  if (!new URLSearchParams(location.search).get('shot')) {
    const book = recordDuel(loadBook(window.localStorage), {
      won, difficulty, lifeLeft: Math.max(0, state.player.life),
      maxGildedStrike: state.stats.maxGildedStrike || 0,
      resonanceCount: state.stats.resonanceCount || 0,
      wagerWon: !!state.stats.wagerWon, rangBell: true,
    });
    saveBook(window.localStorage, book);
  }
  if (won) { sfx.victory(); confetti(); } else sfx.defeat();
}

function confetti() {
  const colors = ['#e8c877', '#c9b8ff', '#7fe3d0', '#ffb36b', '#fff3cf'];
  for (let i = 0; i < 90; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    el.style.left = `${Math.random() * 100}vw`;
    el.style.background = colors[i % colors.length];
    el.style.animationDuration = `${2.4 + Math.random() * 2.2}s`;
    el.style.animationDelay = `${Math.random() * 0.9}s`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 6000);
  }
}

function startDuel(seed) {
  state = newDuel(seed, { difficulty });
  selected = null;
  busy = false;
  $('#title').classList.add('hidden');
  $('#end').classList.add('hidden');
  $('#table').classList.remove('hidden');
  paint(defaultHint());
  sfx.draw();
}

function toTitle() {
  state = null;
  $('#table').classList.add('hidden');
  $('#end').classList.add('hidden');
  $('#title').classList.remove('hidden');
}

// — The Salon Book: keepers, the full 27-card collection, achievements —
function renderBook() {
  $('#keepers').replaceChildren(...KEEPERS.map((k) => {
    const el = document.createElement('div');
    el.className = 'keeper';
    el.innerHTML = `<div class="glyph">${k.glyph}</div><div class="kn">${k.name}</div>` +
      `<div class="kt">${k.title} · ${k.life} life</div>` +
      `<p class="kc">“${k.creed}”</p><div class="ks">${k.style}</div>`;
    return el;
  }));
  $('#gallery').replaceChildren(...CATALOGUE.map((card) => cardEl(card)));
  const book = loadBook(window.localStorage);
  const sum = collectionSummary(CATALOGUE);
  $('#book-stats').innerHTML =
    `<div><div class="v">${sum.total}</div><div class="k">Cards in the house</div></div>` +
    `<div><div class="v">${sum.legends}</div><div class="k">Legends</div></div>` +
    `<div><div class="v">${book.wins}–${book.losses}</div><div class="k">Your record</div></div>` +
    `<div><div class="v">${book.unlocked.length}/${ACHIEVEMENTS.length}</div><div class="k">Achievements</div></div>`;
  $('#achievements').replaceChildren(...ACHIEVEMENTS.map((a) => {
    const el = document.createElement('span');
    el.textContent = `${book.unlocked.includes(a.id) ? '✦' : '·'} ${a.name}`;
    el.title = a.how;
    if (book.unlocked.includes(a.id)) el.className = 'got';
    return el;
  }));
}
function openBook() { renderBook(); $('#book').classList.remove('hidden'); sfx.select(); }
function closeBook() { $('#book').classList.add('hidden'); }

// — Screenshot staging: deterministic, rich mid-duel scenes —
function byName(name) { return CATALOGUE.find((c) => c.name === name).id; }
function slot(name, power, health, keywords, ready = true) {
  const card = cardById(byName(name));
  return {
    cardId: card.id, power, health, maxHealth: card.health,
    keywords: keywords || [...card.keywords], ready,
    wardUp: card.keywords.includes('ward'), frozen: false, justPlayed: false,
  };
}
function stageTable(seed) {
  startDuel(seed);
  state.round = 5;
  state.gildedLane = 1;
  state.player.life = 14;
  state.foe.life = 11;
  state.player.maxEnergy = 6; state.player.energy = 5;
  state.foe.maxEnergy = 5; state.foe.energy = 2;
  state.foe.lanes = [
    slot('Velvet Astronomer', 2, 4),
    slot('Furnace Widow', 3, 4),
    slot('Brine Page', 2, 1),
  ];
  state.player.lanes = [
    slot('Moth Confessor', 3, 2),
    slot('Gilded Pyromancer', 5, 3),
    slot('Oyster Banker', 1, 4),
  ];
  state.player.hand = [
    byName('Current Dancer'), byName('Champagne Sabre'), byName('Madame Perigee'),
    byName('Spark of Scandal'), byName('Admiral Undertow'),
  ];
  state.foe.hand = [byName('Ash Duelist'), byName('Hushed Confession'),
    byName('Cinder Footman'), byName('Velvet Astronomer'), byName('Brine Page')];
  state.player.suitsPlayedThisTurn = { ember: 1 };
  state.log = [
    'Round 5. The gilded lane moves to lane 2.',
    'Madame Aurelia plays Furnace Widow (3/4) in lane 2.',
    'Gilded Pyromancer resonates with the ember suit (+1).',
    'Your move — lane 2 is gilded: its strike counts double.',
  ];
  selected = 1; // Champagne Sabre chosen, her creatures glow
  paint('Choose her creature for Champagne Sabre — or ring the bell and strike.');
  // Frozen mid-action numbers so the still frame tells the story:
  // the gilded Pyromancer just struck for double, resonance paid out.
  const foeLane = laneNode('foe', 1);
  if (foeLane) floatNumber(foeLane, '−10', 'var(--danger)', true);
  const myLane = laneNode('player', 1);
  if (myLane) floatNumber(myLane, 'GILDED ×2', 'var(--gold)', true);
}
function stageEnd(seed, won) {
  stageTable(seed);
  selected = null;
  state.round = 8;
  state.foe.life = won ? 0 : 9;
  state.player.life = won ? 7 : 0;
  state.winner = won ? 'player' : 'foe';
  state.phase = 'over';
  state.stats = { playerDamage: won ? 23 : 12, foeDamage: won ? 13 : 21, cardsPlayed: 31 };
  paint('');
  showEnd();
}

function titleFan() {
  const fan = $('#title-fan');
  const picks = ['Madame Perigee', 'Admiral Undertow', 'The Last Sommelier',
                 'Moth Confessor', 'Gilded Pyromancer'];
  fan.replaceChildren(...picks.map((name, i) => {
    const el = cardEl(cardById(byName(name)), null, 'mini');
    el.style.transform = `rotate(${(i - 2) * 7}deg) translateY(${Math.abs(i - 2) * 9}px)`;
    el.style.width = '124px';
    el.style.height = '174px';
    return el;
  }));
}

function boot() {
  renderLegend();
  titleFan();
  document.querySelectorAll('#difficulty .btn[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.diff;
      document.querySelectorAll('#difficulty .btn[data-diff]')
        .forEach((b) => b.classList.toggle('selected', b === btn));
      sfx.select();
    });
  });
  $('#start-btn').addEventListener('click', () =>
    startDuel(Math.floor(Math.random() * 1e9)));
  $('#book-btn').addEventListener('click', openBook);
  $('#book-close').addEventListener('click', closeBook);
  $('#book').addEventListener('click', (e) => { if (e.target.id === 'book') closeBook(); });
  $('#bell').addEventListener('click', onBell);
  $('#hand').addEventListener('click', (e) => {
    const node = e.target.closest('.card');
    if (node) onHandClick(Number(node.dataset.handIndex));
  });
  for (const id of ['#foe-lanes', '#player-lanes']) {
    $(id).addEventListener('click', (e) => {
      const node = e.target.closest('.lane');
      if (node) onLaneClick(node.dataset.who, Number(node.dataset.lane));
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); onBell(); }
    if (e.key >= '1' && e.key <= '7') onHandClick(Number(e.key) - 1);
    if (e.key === 'Escape') { selected = null; if (state) paint(defaultHint()); }
  });
  $('#rematch-btn').addEventListener('click', () =>
    startDuel(Math.floor(Math.random() * 1e9)));
  $('#lobby-btn').addEventListener('click', toTitle);
  $('#quit-btn').addEventListener('click', toTitle);
  $('#sound-btn').addEventListener('click', (e) => {
    setSoundEnabled(!soundEnabled());
    e.target.textContent = `Sound: ${soundEnabled() ? 'On' : 'Off'}`;
  });

  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 7);
  if (shot === 'table') stageTable(seed);
  else if (shot === 'win') stageEnd(seed, true);
  else if (shot === 'loss') stageEnd(seed, false);
  // shot=title (or none): the title screen is already up
}

boot();
