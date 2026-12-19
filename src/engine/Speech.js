/**
 * Sprachausgabe für Dialogzeilen über die eingebaute Web Speech API (speechSynthesis).
 * Keine Audiodateien, keine Schlüssel: Die Stimmen kommen vom System bzw. Browser.
 *
 * Jeder Sprecher bekommt einen Stimmwunsch sowie Tonhöhe und Tempo, damit sich die Figuren
 * auch dann unterscheiden, wenn das System nur wenige deutsche Stimmen hat. Ist der
 * Wunsch nicht verfügbar, wird eine deutsche Stimme über den Namen des Sprechers gewählt.
 */
import { isMuted } from './Audio.js';

const PROFILES = {
  Konrad:    { voice: 'Markus',  pitch: 0.85, rate: 1.0 },
  Hilde:     { voice: 'Petra',   pitch: 1.1,  rate: 1.0 },
  Mira:      { voice: 'Helena',  pitch: 1.25, rate: 1.05 },
  Wren:      { voice: 'Anna',    pitch: 1.15, rate: 1.1 },
  Pia:       { voice: 'Sandy',   pitch: 1.35, rate: 1.1 },
  Bernd:     { voice: 'Martin',  pitch: 0.7,  rate: 0.95 },
  'Opa Fritz': { voice: 'Yannick', pitch: 0.95, rate: 0.9 },
  Moosbart:  { voice: 'Martin',  pitch: 0.55, rate: 0.8 },
  System:    { voice: null,      pitch: 1.0,  rate: 1.0 },
};
const DEFAULT_PROFILE = { voice: null, pitch: 1.0, rate: 1.0 };

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let current = null; // Utterance-Referenz, sonst räumt der Browser sie zu früh ab

// Spaß-Stimmen des Systems (macOS) – für Dialoge ungeeignet
const NOVELTY = /grandma|grandpa|grumpy|bad news|good news|bubbles|boing|albert|bells|cellos|organ|trinoids|zarvox|superstar|wobble|jester|whisper|hysterical|princess|deranged|pipe/i;

function germanVoices() {
  if (!synth) return [];
  return synth.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith('de') && !NOVELTY.test(v.name));
}

function pickVoice(speaker, profile) {
  const voices = germanVoices();
  if (!voices.length) return null;
  if (profile.voice) {
    const wanted = voices.find((v) => v.name.toLowerCase().includes(profile.voice.toLowerCase()));
    if (wanted) return wanted;
  }
  // Fallback: deterministisch aus dem Namen, damit jeder Sprecher möglichst eine eigene Stimme hat
  let hash = 0;
  for (const ch of speaker) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return voices[hash % voices.length];
}

export const speech = {
  /** Spricht eine Zeile. Vorherige Äußerungen werden abgebrochen. */
  say(speaker, text) {
    if (!synth || isMuted()) return;
    this.stop();
    const profile = PROFILES[speaker] || DEFAULT_PROFILE;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    u.pitch = profile.pitch;
    u.rate = profile.rate;
    u.volume = 1;
    const voice = pickVoice(speaker, profile);
    if (voice) u.voice = voice;
    current = u;
    u.onend = u.onerror = () => { if (current === u) current = null; };
    synth.speak(u);
  },

  /** Bricht die laufende Zeile ab. */
  stop() {
    if (!synth) return;
    if (synth.speaking || synth.pending) synth.cancel();
    current = null;
  },
};
