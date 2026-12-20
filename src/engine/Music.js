/**
 * Hintergrundmusik, synthetisch über die Web Audio API. Ein Thema ist ein 16-Schritte-Takt aus
 * src/data/musik.js. Der Planer legt Noten im Voraus auf die Audio-Uhr, damit der Takt gleichmäßig
 * läuft. Beim Themenwechsel blendet das alte Thema aus und das neue ein.
 */
import { THEMES } from '../data/musik.js';
import { audioContext, audioPrefs, musicOutput } from './Audio.js';

const TICK_MS = 25;
const LOOKAHEAD_S = 0.15;
const FADE_S = 0.8;

let current = null;
/** Thema, das gerade gewünscht ist. Bei „Musik aus“ merkt es sich der Planer nur. */
let wanted = null;

function hz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function note(c, dest, t, midi, dur, wave, vol) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = wave;
  osc.frequency.value = hz(midi);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Legt alle Noten bis kurz vor die Hörzeit des Takts. */
function schedule(track) {
  const c = audioContext();
  if (!c) return;
  const th = track.theme;
  const step = 60 / th.bpm / 4;
  while (track.next < c.currentTime + LOOKAHEAD_S) {
    const i = track.step % th.bass.length;
    if (th.bass[i] != null) note(c, track.gain, track.next, th.bass[i], step * th.bassLen, th.bassWave, th.bassVol);
    if (th.lead[i] != null) note(c, track.gain, track.next, th.lead[i], step * th.leadLen, th.leadWave, th.leadVol);
    track.next += step;
    track.step++;
  }
}

function fadeOut(track) {
  const c = audioContext();
  clearInterval(track.timer);
  if (!c) return;
  const now = c.currentTime;
  track.gain.gain.cancelScheduledValues(now);
  track.gain.gain.setValueAtTime(track.gain.gain.value, now);
  track.gain.gain.linearRampToValueAtTime(0, now + FADE_S);
  setTimeout(() => track.gain.disconnect(), (FADE_S + 0.1) * 1000);
}

export const music = {
  /** Wünscht das Thema `id`. Ist Musik aus, startet nichts; beim Einschalten läuft es dann an. */
  play(id) {
    wanted = id;
    if (!audioPrefs.musik.an) return;
    this.start(id);
  },

  /** Nach einer Änderung der Musik-Einstellung: an → gewünschtes Thema starten, aus → ausblenden. */
  sync() {
    if (!audioPrefs.musik.an) {
      if (current) { fadeOut(current); current = null; }
      return;
    }
    if (wanted && current?.id !== wanted) this.start(wanted);
  },

  /** Startet das Thema `id` und blendet das laufende aus. */
  start(id) {
    if (current?.id === id) return;
    const c = audioContext();
    if (!c || !THEMES[id]) return;
    if (current) fadeOut(current);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.linearRampToValueAtTime(1, c.currentTime + FADE_S);
    gain.connect(musicOutput());
    const track = { id, theme: THEMES[id], gain, step: 0, next: c.currentTime + 0.1, timer: null };
    track.timer = setInterval(() => schedule(track), TICK_MS);
    schedule(track);
    current = track;
  },
};
