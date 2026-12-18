// GILDED DUEL — the salon orchestra: every sound is synthesized live
// with WebAudio (no audio files). A soft harp pluck for cards, a struck
// bell for the turn, low strings for damage, a small chord for verdicts.

let ctx = null;
let enabled = true;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function tone(freq, { type = 'sine', dur = 0.35, gain = 0.12, when = 0, slide = 0 } = {}) {
  if (!enabled) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const sfx = {
  draw()    { tone(PENTA[2], { type: 'triangle', dur: 0.18, gain: 0.05 }); },
  play()    { tone(PENTA[0], { type: 'triangle', dur: 0.3, gain: 0.1 });
              tone(PENTA[3], { type: 'triangle', dur: 0.4, gain: 0.08, when: 0.07 }); },
  trick()   { tone(1318.5, { type: 'sine', dur: 0.5, gain: 0.07 });
              tone(1760, { type: 'sine', dur: 0.6, gain: 0.05, when: 0.09 }); },
  select()  { tone(PENTA[4], { type: 'triangle', dur: 0.14, gain: 0.05 }); },
  bell()    { tone(1567.98, { type: 'sine', dur: 1.1, gain: 0.14 });
              tone(2093, { type: 'sine', dur: 0.8, gain: 0.06, when: 0.02 });
              tone(1046.5, { type: 'sine', dur: 1.3, gain: 0.08, when: 0.02 }); },
  strike()  { tone(196, { type: 'sawtooth', dur: 0.22, gain: 0.07, slide: -90 });
              tone(98, { type: 'triangle', dur: 0.3, gain: 0.12, slide: -30 }); },
  hurt()    { tone(146.83, { type: 'triangle', dur: 0.4, gain: 0.13, slide: -50 }); },
  death()   { tone(392, { type: 'triangle', dur: 0.5, gain: 0.09, slide: -220 }); },
  heal()    { [659.25, 783.99, 1046.5].forEach((f, i) =>
              tone(f, { type: 'sine', dur: 0.5, gain: 0.06, when: i * 0.09 })); },
  freeze()  { tone(2349.3, { type: 'sine', dur: 0.7, gain: 0.05, slide: -700 }); },
  wager()   { tone(440, { type: 'square', dur: 0.16, gain: 0.04 });
              tone(659.25, { type: 'square', dur: 0.22, gain: 0.04, when: 0.12 }); },
  victory() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
              tone(f, { type: 'triangle', dur: 0.9, gain: 0.1, when: i * 0.14 })); },
  defeat()  { [392, 349.23, 311.13, 261.63].forEach((f, i) =>
              tone(f, { type: 'triangle', dur: 1.0, gain: 0.1, when: i * 0.2 })); },
};
