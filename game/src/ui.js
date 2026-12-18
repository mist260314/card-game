// GILDED DUEL — painting the table. Pure rendering: given a duel state
// (and which hand card is selected), rebuild the DOM. The controller in
// main.js owns interaction and animation timing; this module only knows
// what a card, a lane and a duelist look like.

import { SUITS, KEYWORDS, cardById } from './cards.js';
import { portraitSvg, cardBackSvg } from './art.js';
import { MAX_ENERGY, strikePreview, effectiveCost } from './engine.js';

const $ = (sel) => document.querySelector(sel);

export function rulesText(card) {
  if (card.kind === 'creature') {
    const kw = card.keywords.map((k) => k[0].toUpperCase() + k.slice(1)).join(' · ');
    return kw || 'Holds its lane.';
  }
  switch (card.effect) {
    case 'damage': return `Deal ${card.amount} to a creature.`;
    case 'freeze': return 'Freeze a creature: it misses its strike.';
    case 'buff':   return `Give a creature +${card.amount}/+${card.amount}.`;
    case 'draw':   return `Draw ${card.amount} cards.`;
    case 'heal':   return `Restore ${card.amount} life.`;
    case 'energy': return `Gain ${card.amount} energy this turn.`;
    case 'wager':  return 'Stake 3 life: strike for 4+ face damage, gain 6.';
    case 'sweep':  return `Deal ${card.amount} to every opposing creature.`;
    case 'rally':  return `Every creature you hold gains +${card.amount}/+${card.amount}.`;
    default: return '';
  }
}

// One card face. `slot` is the in-lane instance when the card is in play
// (current power/health, ward, frozen…); omit it for a hand/catalogue card.
export function cardEl(card, slot = null, extraClass = '') {
  const el = document.createElement('div');
  el.className = `card ${card.rarity} ${extraClass}`;
  if (slot && slot.frozen) el.classList.add('frozen');
  if (slot && !slot.ready && !slot.frozen) el.classList.add('sleepy');
  const suit = SUITS[card.suit];
  const badges = [];
  if (slot) {
    if (slot.wardUp) badges.push('Ward');
    if (slot.frozen) badges.push('Frozen');
    else if (!slot.ready) badges.push(slot.justPlayed ? 'Arriving' : 'Spent');
    for (const k of slot.keywords) {
      if (k !== 'ward') badges.push(k[0].toUpperCase() + k.slice(1));
    }
  }
  const stats = card.kind === 'creature'
    ? `<div class="stats">
         <div class="stat power" title="Power">${slot ? slot.power : card.power}</div>
         <div class="stat health ${slot && slot.health < slot.maxHealth ? 'hurt' : ''}" title="Health">${slot ? slot.health : card.health}</div>
       </div>`
    : '';
  el.dataset.suit = card.suit;
  el.innerHTML = `
    <div class="art">${portraitSvg(card)}</div>
    <div class="shade"></div>
    <div class="cost" title="Energy cost">${card.cost}</div>
    <div class="suit" style="color:${suit.hue}" title="${suit.name}">${suit.glyph}</div>
    <div class="rarity ${card.rarity}" title="${card.rarity}">${card.rarity === 'legend' ? '◆◆◆' : card.rarity === 'rare' ? '◆◆' : '◆'}</div>
    ${badges.length ? `<div class="badge">${badges.map((b) => `<span>${b}</span>`).join('')}</div>` : ''}
    <div class="name">${card.name}</div>
    <div class="rules">${rulesText(card)}</div>
    <div class="flavour">${card.flavour}</div>
    ${stats}`;
  el.title = `${card.name} — ${suit.name} ${card.kind}, cost ${card.cost}. ${rulesText(card)}`;
  return el;
}

export function cardBackEl(extraClass = '') {
  const el = document.createElement('div');
  el.className = `card back ${extraClass}`;
  el.innerHTML = `<div class="art">${cardBackSvg()}</div>`;
  return el;
}

function energyPips(d) {
  let pips = '';
  for (let i = 0; i < MAX_ENERGY; i++) {
    pips += `<div class="pip ${i < d.energy ? 'full' : ''}"></div>`;
  }
  return `<div class="energy">${pips}<span class="lab">${d.energy}/${d.maxEnergy} energy</span></div>`;
}

function duelistBar(who, d, isFoe) {
  const bar = document.createElement('div');
  bar.style.display = 'contents';
  const backs = isFoe
    ? `<div class="hand-backs">${d.hand.map(() => '<div class="card back"><div class="art">' + cardBackSvg() + '</div></div>').join('')}</div>`
    : '';
  bar.innerHTML = `
    <div class="portrait">${isFoe ? '♛' : '♞'}</div>
    <div class="who">
      <div class="nm">${d.name}</div>
      <div class="role">${isFoe ? (d.role || 'Keeper of the Salon') : 'Challenger at the gilded table'}</div>
    </div>
    <div class="life ${d.life <= 6 ? 'low' : ''}"><span class="heart">♥</span>${d.life}</div>
    ${energyPips(d)}
    ${d.wager ? '<div style="color:var(--gold);font-style:italic">wager staked</div>' : ''}
    <div class="spacer"></div>
    ${backs}
    <div class="deck-pile"><div class="card back"><div class="art">${cardBackSvg()}</div></div>${d.deck.length} in deck</div>`;
  return bar;
}

const LANE_NAMES = ['Lane I', 'Lane II', 'Lane III'];

function laneEl(state, who, lane, targetable) {
  const d = state[who];
  const slot = d.lanes[lane];
  const el = document.createElement('div');
  el.className = 'lane' + (lane === state.gildedLane ? ' gilded' : '')
    + (targetable ? ' targetable' : '');
  el.dataset.who = who;
  el.dataset.lane = lane;
  el.innerHTML = `<div class="lane-name">${LANE_NAMES[lane]}${lane === state.gildedLane ? ' ✦ gilded ✦' : ''}</div>`;
  const preview = strikePreview(state, who)[lane];
  if (slot && preview > 0) {
    const chip = document.createElement('div');
    chip.className = 'strike-chip' + (lane === state.gildedLane ? ' gilded' : '');
    chip.textContent = who === 'player' ? `${preview} DMG ▲` : `${preview} DMG ▼`;
    chip.title = `Strikes for ${preview} when the bell rings`;
    el.appendChild(chip);
  }
  if (slot) {
    el.appendChild(cardEl(cardById(slot.cardId), slot));
  } else {
    const mark = document.createElement('div');
    mark.className = 'empty-mark';
    mark.textContent = lane === state.gildedLane ? '✦' : '·';
    el.appendChild(mark);
  }
  return el;
}

// Paint the whole table. `view` = { selected: handIndex|null,
// targets: Set of "who:lane" strings that accept the selected card }.
export function renderTable(state, view = {}) {
  const selected = view.selected ?? null;
  const targets = view.targets || new Set();

  $('#foe-bar').replaceChildren(duelistBar('foe', state.foe, true));
  // The player's own bar rides inside the hand row's right side instead:
  // lanes + hand already say who you are; life and energy live by the bell.
  $('#round-lab').textContent =
    `${state.eveningLabel ? state.eveningLabel + ' · ' : ''}Round ${state.round} · ${state.turn === 'player' ? 'Your move' : state.foe.name + ' moves'}`;

  const foeLanes = $('#foe-lanes');
  foeLanes.replaceChildren(...[0, 1, 2].map((lane) =>
    laneEl(state, 'foe', lane, targets.has(`foe:${lane}`))));
  const playerLanes = $('#player-lanes');
  playerLanes.replaceChildren(...[0, 1, 2].map((lane) =>
    laneEl(state, 'player', lane, targets.has(`player:${lane}`))));

  // hand fan
  const hand = $('#hand');
  const n = state.player.hand.length;
  hand.replaceChildren(...state.player.hand.map((id, i) => {
    const card = cardById(id);
    const affordable = effectiveCost(state, 'player', card, state.gildedLane) <= state.player.energy &&
      state.turn === 'player' && !state.winner;
    const el = cardEl(card, null, affordable ? 'playable' : 'unaffordable');
    if (i === selected) el.classList.add('selected');
    const mid = (n - 1) / 2;
    el.style.transform = `rotate(${(i - mid) * 2.6}deg) translateY(${Math.abs(i - mid) * 4}px)`;
    el.style.zIndex = i;
    el.dataset.handIndex = i;
    const resonance = (state.player.suitsPlayedThisTurn[card.suit] || 0) >= 1;
    if (resonance && affordable) {
      const tag = document.createElement('div');
      tag.className = 'resonance';
      tag.textContent = 'resonance +1';
      el.appendChild(tag);
    }
    return el;
  }));

  // player life/energy chip, pinned into the midbar hint's left via title
  $('#bell').disabled = state.turn !== 'player' || !!state.winner;

  const logEl = $('#log');
  logEl.innerHTML = state.log.map((line) => `<p>${line}</p>`).join('');
  logEl.scrollTop = logEl.scrollHeight;
}

export function renderPlayerChip(state) {
  // A compact "you" readout appended to the hand row, rebuilt each paint.
  let chip = document.querySelector('#player-chip');
  if (!chip) {
    chip = document.createElement('div');
    chip.id = 'player-chip';
    chip.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:flex-end;padding-bottom:14px;min-width:190px';
    document.querySelector('#hand-row').appendChild(chip);
  }
  const d = state.player;
  chip.innerHTML = `
    <div class="life ${d.life <= 6 ? 'low' : ''}" style="font-size:24px"><span class="heart">♥</span>${d.life}
      <span style="font-size:14px;color:#cfc2a0;font-weight:normal">your life</span></div>
    ${energyPips(d)}
    <div style="font-size:12.5px;color:#cfc2a0">${d.deck.length} cards in your deck · ${d.discard.length} discarded</div>`;
}

export function renderLegend() {
  $('#legend').innerHTML = Object.entries(KEYWORDS)
    .map(([k, text]) => `<span title="${text}"><b>${k[0].toUpperCase() + k.slice(1)}</b></span>`)
    .join(' · ') +
    '<div style="margin-top:5px">Hover a keyword for its rule. ' +
    'Gilded lane strikes double · resonance +1 · sweep hits every lane.</div>';
}

// The campaign strip in the rail: evening, keeper rule, relics held.
export function renderCampaignStrip(html) {
  const el = document.querySelector('#campaign-strip');
  if (el) el.innerHTML = html;
}

export function floatNumber(laneElNode, text, color, frozen = false) {
  if (!laneElNode) return;
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.color = color;
  el.style.left = '50%';
  el.style.top = '34%';
  el.style.transform = 'translateX(-50%)';
  if (frozen) { // screenshot staging: hold the number mid-flight
    el.style.animation = 'none';
    el.style.fontSize = '34px';
    el.style.whiteSpace = 'nowrap';
    el.style.zIndex = '40';
  }
  laneElNode.appendChild(el);
  if (!frozen) setTimeout(() => el.remove(), 1200);
}

export function laneNode(who, lane) {
  return document.querySelector(`.lane[data-who="${who}"][data-lane="${lane}"]`);
}
