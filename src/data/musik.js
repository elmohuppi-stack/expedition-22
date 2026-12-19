/**
 * Musikthemen, synthetisch erzeugt (siehe src/engine/Music.js). Jedes Thema ist ein 16-Schritte-Takt
 * aus Sechzehntelnoten. Die Einträge sind MIDI-Tonhöhen (69 = A4) oder null für Pause.
 *
 * bass/lead: Tonfolge; bassWave/leadWave: Klangform; *Vol: Lautstärke; *Len: Notenlänge in Schritten.
 */
export const THEMES = {
  /** Grenzdorf: freundlich, C-Dur. */
  dorf: {
    bpm: 92,
    bass: [48, null, 55, null, 52, null, 55, null, 48, null, 55, null, 50, null, 55, null],
    bassWave: 'triangle', bassVol: 0.1, bassLen: 1.6,
    lead: [72, null, 76, null, 79, null, 76, null, 74, null, 76, null, 72, null, null, null],
    leadWave: 'sine', leadVol: 0.07, leadLen: 1.5,
  },
  /** Verwunschener Wald: langsam, a-Moll, ruhig und geheimnisvoll. */
  wald: {
    bpm: 70,
    bass: [45, null, null, null, 41, null, null, null, 43, null, null, null, 40, null, null, null],
    bassWave: 'sine', bassVol: 0.12, bassLen: 3,
    lead: [null, null, 72, null, null, 71, null, null, 69, null, null, null, 67, null, null, null],
    leadWave: 'sine', leadVol: 0.07, leadLen: 2.2,
  },
  /** Normaler Kampf: schnell, treibend. */
  kampf: {
    bpm: 136,
    bass: [45, null, 45, 45, null, 57, 45, null, 43, null, 43, 43, null, 55, 43, null],
    bassWave: 'sawtooth', bassVol: 0.05, bassLen: 0.8,
    lead: [69, null, 72, null, 76, null, 72, null, 67, null, 71, null, 74, null, 71, null],
    leadWave: 'square', leadVol: 0.04, leadLen: 0.8,
  },
  /** Bosskampf: dunkel, mit Reibungstönen. */
  boss: {
    bpm: 112,
    bass: [38, 38, null, 38, null, 39, 38, null, 36, 36, null, null, 35, null, 36, null],
    bassWave: 'sawtooth', bassVol: 0.07, bassLen: 1.0,
    lead: [62, null, null, 68, null, 62, null, null, 65, null, null, null, 62, null, 68, null],
    leadWave: 'square', leadVol: 0.04, leadLen: 1.2,
  },
};

/** Welches Erkundungsthema zu einem Gebiet gehört. */
export function themeForArea(id) {
  return id === 'dorf' ? 'dorf' : 'wald';
}
