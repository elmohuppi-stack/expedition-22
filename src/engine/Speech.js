/**
 * Sprachausgabe für Dialogzeilen.
 *
 * Hauptweg: vorab mit Gemini-TTS erzeugte MP3s unter public/audio/dialog/ (siehe scripts/vertonen.mjs).
 * Fehlt eine Datei, spricht die eingebaute Web Speech API (speechSynthesis) als Notlösung.
 */
import { speechLevel } from './Audio.js';
import { dialogKey } from '../data/dialogKey.js';

// Notlösung: Browser-Stimmen mit Tonhöhe und Tempo pro Sprecher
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
const BASE = import.meta.env.BASE_URL; // './' – relativ zur Seite, wie im Build
let audioEl = null; // laufende MP3; eine Referenz halten, sonst bricht die Wiedergabe ab
let utter = null;   // laufende Browser-Stimme, aus demselben Grund gehalten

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

function speakWithBrowser(speaker, text) {
  if (!synth || speechLevel() === 0) return;
  const profile = PROFILES[speaker] || DEFAULT_PROFILE;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.pitch = profile.pitch;
  u.rate = profile.rate;
  u.volume = speechLevel();
  const voice = pickVoice(speaker, profile);
  if (voice) u.voice = voice;
  utter = u;
  u.onend = u.onerror = () => { if (utter === u) utter = null; };
  synth.speak(u);
}

export const speech = {
  /** Spricht eine Zeile. Vorherige Äußerungen werden abgebrochen. */
  say(speaker, text) {
    if (speechLevel() === 0) return;
    this.stop();
    const a = new Audio(`${BASE}audio/dialog/${dialogKey(speaker, text)}.mp3`);
    a.volume = speechLevel();
    audioEl = a;
    const fallback = () => {
      if (audioEl !== a) return; // inzwischen abgebrochen oder ersetzt
      audioEl = null;
      speakWithBrowser(speaker, text);
    };
    a.onerror = fallback;
    a.play().catch(fallback);
  },

  /** Bricht die laufende Zeile ab – Audiodatei und Browser-Stimme. */
  stop() {
    if (audioEl) {
      audioEl.onerror = null;
      audioEl.pause();
      audioEl = null;
    }
    if (synth && (synth.speaking || synth.pending)) synth.cancel();
    utter = null;
  },
};
