/** Synthetische Soundeffekte über die Web Audio API – keine Audiodateien nötig. */
let ctx = null;
let master = null;
/** Eigener Ausgang für die Musik, damit „Ton aus“ auch die Musik stummschaltet. */
let musicOut = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    musicOut = ctx.createGain();
    musicOut.gain.value = muted ? 0 : 1;
    musicOut.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** AudioContext für die Musik (oder null ohne Web Audio). */
export function audioContext() {
  return ensure();
}

/** Eingang für Musik-Stimmen; wird von „Ton aus“ stummgeschaltet. */
export function musicOutput() {
  ensure();
  return musicOut;
}

function tone({ freq = 440, to = null, dur = 0.12, type = 'square', vol = 0.15, delay = 0 }) {
  const c = ensure();
  if (!c || muted) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.15, vol = 0.2, freq = 1200, delay = 0, q = 1 }) {
  const c = ensure();
  if (!c || muted) return;
  const t0 = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

const SOUNDS = {
  select: () => tone({ freq: 660, dur: 0.06, vol: 0.08 }),
  back: () => tone({ freq: 440, to: 330, dur: 0.08, vol: 0.08 }),
  step: () => noise({ dur: 0.04, vol: 0.05, freq: 600 }),
  jump: () => tone({ freq: 300, to: 600, dur: 0.15, type: 'sine', vol: 0.12 }),
  hit: () => { noise({ dur: 0.12, vol: 0.35, freq: 900 }); tone({ freq: 180, to: 90, dur: 0.12, vol: 0.12 }); },
  crit: () => { noise({ dur: 0.18, vol: 0.4, freq: 1500 }); tone({ freq: 880, to: 1320, dur: 0.15, vol: 0.1 }); },
  perfect: () => { tone({ freq: 988, dur: 0.08, vol: 0.12 }); tone({ freq: 1319, dur: 0.14, vol: 0.12, delay: 0.06 }); },
  miss: () => tone({ freq: 220, to: 160, dur: 0.15, type: 'triangle', vol: 0.12 }),
  parry: () => { tone({ freq: 1568, dur: 0.18, type: 'triangle', vol: 0.18 }); noise({ dur: 0.08, vol: 0.3, freq: 4000, q: 4 }); },
  block: () => { noise({ dur: 0.1, vol: 0.3, freq: 2400, q: 2 }); tone({ freq: 520, dur: 0.1, type: 'triangle', vol: 0.1 }); },
  dodge: () => noise({ dur: 0.18, vol: 0.18, freq: 3000, q: 0.5 }),
  hurt: () => { tone({ freq: 200, to: 80, dur: 0.2, type: 'sawtooth', vol: 0.12 }); noise({ dur: 0.1, vol: 0.2, freq: 500 }); },
  tick: () => tone({ freq: 1200, dur: 0.03, vol: 0.05 }),
  whoosh: () => noise({ dur: 0.25, vol: 0.12, freq: 700, q: 0.7 }),
  coin: () => { tone({ freq: 1318, dur: 0.06, vol: 0.08 }); tone({ freq: 1760, dur: 0.1, vol: 0.08, delay: 0.05 }); },
  crate: () => { noise({ dur: 0.2, vol: 0.35, freq: 500 }); tone({ freq: 140, to: 70, dur: 0.15, vol: 0.12 }); },
  crystal: () => [0, 0.07, 0.14].forEach((d, i) => tone({ freq: [1047, 1319, 1568][i], dur: 0.2, type: 'sine', vol: 0.1, delay: d })),
  chest: () => [0, 0.1, 0.2, 0.3].forEach((d, i) => tone({ freq: [523, 659, 784, 1047][i], dur: 0.18, type: 'triangle', vol: 0.12, delay: d })),
  magic: () => tone({ freq: 400, to: 1600, dur: 0.35, type: 'sine', vol: 0.12 }),
  fire: () => { noise({ dur: 0.35, vol: 0.3, freq: 400 }); tone({ freq: 120, to: 60, dur: 0.3, type: 'sawtooth', vol: 0.08 }); },
  ice: () => [0, 0.05, 0.1].forEach((d) => tone({ freq: 2000 + Math.random() * 1000, dur: 0.08, type: 'sine', vol: 0.08, delay: d })),
  thunder: () => { noise({ dur: 0.4, vol: 0.4, freq: 300, q: 0.5 }); tone({ freq: 60, dur: 0.3, type: 'sawtooth', vol: 0.1 }); },
  heal: () => [0, 0.08, 0.16].forEach((d, i) => tone({ freq: [784, 988, 1175][i], dur: 0.25, type: 'sine', vol: 0.09, delay: d })),
  shield: () => { tone({ freq: 300, to: 900, dur: 0.12, type: 'triangle', vol: 0.15 }); noise({ dur: 0.15, vol: 0.3, freq: 3000, q: 3 }); },
  break: () => { noise({ dur: 0.4, vol: 0.45, freq: 2500, q: 0.6 }); tone({ freq: 1200, to: 200, dur: 0.4, type: 'square', vol: 0.1 }); },
  levelup: () => [0, 0.1, 0.2, 0.3, 0.45].forEach((d, i) => tone({ freq: [523, 659, 784, 1047, 1319][i], dur: 0.2, type: 'square', vol: 0.08, delay: d })),
  encounter: () => [0, 0.08, 0.16].forEach((d, i) => tone({ freq: [330, 294, 440][i], dur: 0.12, type: 'square', vol: 0.1, delay: d })),
  victory: () => [0, 0.12, 0.24, 0.36, 0.6].forEach((d, i) => tone({ freq: [523, 523, 523, 659, 784][i], dur: i === 4 ? 0.5 : 0.1, type: 'square', vol: 0.09, delay: d })),
  defeat: () => [0, 0.25, 0.5].forEach((d, i) => tone({ freq: [392, 330, 262][i], dur: 0.3, type: 'triangle', vol: 0.12, delay: d })),
  charge: () => tone({ freq: 80, to: 220, dur: 0.8, type: 'sawtooth', vol: 0.1 }),
  door: () => { noise({ dur: 0.5, vol: 0.4, freq: 250 }); tone({ freq: 90, to: 50, dur: 0.4, type: 'sawtooth', vol: 0.12 }); },
};

export function isMuted() {
  return muted;
}

export const sfx = {
  play(name) {
    try { SOUNDS[name]?.(); } catch { /* Audio ist optional */ }
  },
  unlock() { ensure(); },
  toggleMute() {
    muted = !muted;
    if (ctx && musicOut) musicOut.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
    return muted;
  },
};
