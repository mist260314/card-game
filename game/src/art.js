// GILDED DUEL — procedural card portraits.
// No image files: each card's portrait is an SVG constellation painted
// from its art seed — a seeded star field, a suit motif (crescent, wave
// or flame), and a silhouetted salon figure whose posture is chosen by
// seed. The same seed always paints the same portrait, in the browser
// and in tests, so the catalogue is stable across duels.

import { SUITS } from './cards.js';
import { makeRng } from './engine.js';

const FIGURE_PATHS = [
  // the usher, bowing with a tray
  'M50 88 L46 58 Q44 44 52 38 L66 44 L64 50 L54 46 L56 62 L60 88 Z M38 44 L70 44 L68 48 L40 48 Z',
  // the duelist, en garde
  'M44 88 L50 60 L38 48 L42 44 L52 54 L58 40 L84 30 L86 34 L62 46 L58 62 L66 88 Z',
  // the dancer, mid-turn
  'M50 88 Q40 70 48 56 Q56 44 50 34 Q60 40 58 54 Q66 68 58 88 Z M34 62 Q48 52 66 62 L64 67 Q48 58 36 67 Z',
  // the banker, seated behind a strongbox
  'M36 88 L38 66 L62 66 L64 88 Z M42 66 Q40 48 50 44 Q60 48 58 66 Z M44 76 L56 76 L56 82 L44 82 Z',
  // the widow, veiled, holding a lantern
  'M42 88 Q40 58 50 40 Q60 58 58 88 Z M64 58 L72 58 L72 72 L64 72 Z M66 58 Q68 52 70 58',
  // the admiral, coat-tails and a spyglass
  'M42 88 L46 56 L40 88 Z M58 88 L54 56 L62 88 Z M46 56 Q46 42 52 40 L78 34 L80 40 L56 46 L54 56 Z',
  // the confessor moth, wings spread
  'M50 60 Q26 34 16 44 Q24 66 46 66 Z M50 60 Q74 34 84 44 Q76 66 54 66 Z M47 52 Q50 44 53 52 L52 84 L48 84 Z',
  // the croupier, dealing from a fan of cards
  'M44 88 L46 58 Q46 44 54 42 L60 58 L58 88 Z M58 48 L78 36 L82 42 L64 56 Z M60 44 L82 44 L82 50 L62 50 Z',
];

function starField(rng, count, hue) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = (rng() * 100).toFixed(1);
    const y = (rng() * 62).toFixed(1);
    const r = (0.5 + rng() * 1.3).toFixed(2);
    const o = (0.35 + rng() * 0.65).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${hue}" opacity="${o}"/>`;
  }
  return out;
}

function constellation(rng, hue) {
  const points = [];
  let x = 14 + rng() * 18;
  let y = 16 + rng() * 14;
  for (let i = 0; i < 6; i++) {
    points.push([x, y]);
    x += 9 + rng() * 9;
    y += (rng() - 0.5) * 18;
    y = Math.max(8, Math.min(44, y));
  }
  const line = points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
  const dots = points.map(([px, py]) =>
    `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="1.7" fill="#fff7e0"/>`).join('');
  return `<polyline points="${line}" fill="none" stroke="${hue}" stroke-width="0.7" opacity="0.75"/>${dots}`;
}

function suitMotif(suit, rng, hue) {
  if (suit === 'moon') {
    const cx = 74 + rng() * 10;
    return `<path d="M${cx} 8 a11 11 0 1 0 7 19 a8.6 8.6 0 1 1 -7 -19 Z" fill="${hue}" opacity="0.92"/>`;
  }
  if (suit === 'tide') {
    let waves = '';
    for (let row = 0; row < 3; row++) {
      const y = 78 + row * 6;
      waves += `<path d="M4 ${y} Q16 ${y - 6} 28 ${y} T52 ${y} T76 ${y} T100 ${y}" fill="none" stroke="${hue}" stroke-width="1.6" opacity="${0.85 - row * 0.22}"/>`;
    }
    return waves;
  }
  // ember: a crown of flames behind the figure
  let flames = '';
  for (let i = 0; i < 5; i++) {
    const x = 26 + i * 12;
    const h = 20 + rng() * 16;
    flames += `<path d="M${x} 88 Q${x - 5} ${88 - h * 0.6} ${x + 2} ${88 - h} Q${x + 8} ${88 - h * 0.55} ${x + 6} 88 Z" fill="${hue}" opacity="${0.35 + i * 0.1}"/>`;
  }
  return flames;
}

// One portrait as a self-contained SVG string (viewBox 0 0 100 100).
export function portraitSvg(card) {
  const rng = makeRng(card.art * 7919 + 13);
  const suit = SUITS[card.suit];
  const figure = FIGURE_PATHS[Math.floor(rng() * FIGURE_PATHS.length)];
  const horizon = 70 + rng() * 8;
  return [
    `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`,
    `<defs><linearGradient id="sky${card.art}" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${suit.deep}"/><stop offset="0.62" stop-color="#141126"/>`,
    `<stop offset="1" stop-color="#0a0818"/></linearGradient>`,
    `<radialGradient id="glow${card.art}" cx="0.5" cy="0.78" r="0.55">`,
    `<stop offset="0" stop-color="${suit.hue}" stop-opacity="0.5"/>`,
    `<stop offset="1" stop-color="${suit.hue}" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="100" height="100" fill="url(#sky${card.art})"/>`,
    // the salon arch every portrait is framed by, and a candle halo
    `<path d="M10 100 L10 34 Q10 8 50 6 Q90 8 90 34 L90 100" fill="none" stroke="${suit.hue}" stroke-width="1.1" opacity="0.5"/>`,
    `<path d="M15 100 L15 36 Q15 13 50 11 Q85 13 85 36 L85 100" fill="none" stroke="#e8c877" stroke-width="0.6" opacity="0.45"/>`,
    `<circle cx="50" cy="52" r="27" fill="url(#glow${card.art})"/>`,
    `<circle cx="50" cy="52" r="24" fill="none" stroke="${suit.hue}" stroke-width="0.7" opacity="0.55"/>`,
    starField(rng, 44, '#ffeec4'),
    constellation(rng, suit.hue),
    suitMotif(card.suit, rng, suit.hue),
    `<ellipse cx="50" cy="${horizon + 16}" rx="52" ry="17" fill="url(#glow${card.art})"/>`,
    `<path d="M0 ${horizon + 8} Q50 ${horizon - 4} 100 ${horizon + 8} L100 100 L0 100 Z" fill="#0d0a20" opacity="0.88"/>`,
    `<path d="${figure}" fill="#070512" stroke="${suit.hue}" stroke-width="1.1" stroke-opacity="0.85"/>`,
    // twin candles flanking the figure, flames lit
    `<g opacity="0.95"><rect x="12" y="76" width="3" height="14" fill="#e8dcc0"/><ellipse cx="13.5" cy="72" rx="2.4" ry="4" fill="#ffcf7a"/>` +
    `<rect x="85" y="76" width="3" height="14" fill="#e8dcc0"/><ellipse cx="86.5" cy="72" rx="2.4" ry="4" fill="#ffcf7a"/></g>`,
    `</svg>`,
  ].join('');
}

// The card-back: a gilded salon monogram over diamond lattice.
export function cardBackSvg() {
  let lattice = '';
  for (let i = -4; i < 9; i++) {
    lattice += `<path d="M${i * 16} 0 L${i * 16 + 60} 100" stroke="#c9a44c" stroke-width="0.8" opacity="0.35"/>`;
    lattice += `<path d="M${i * 16 + 60} 0 L${i * 16} 100" stroke="#c9a44c" stroke-width="0.8" opacity="0.35"/>`;
  }
  return [
    '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">',
    '<rect width="100" height="100" fill="#1b1440"/>', lattice,
    '<circle cx="50" cy="50" r="21" fill="#120d30" stroke="#e8c877" stroke-width="1.6"/>',
    '<circle cx="50" cy="50" r="16.5" fill="none" stroke="#c9a44c" stroke-width="0.8"/>',
    '<text x="50" y="59" text-anchor="middle" font-family="Georgia,serif" font-size="24" fill="#e8c877">G</text>',
    '</svg>',
  ].join('');
}
