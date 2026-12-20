/**
 * Standard-Einstellungen für Ton. Musik ist standardmäßig aus; Geräusche und Gespräche sind an.
 * Lautstärke von 0 bis 1. Die Werte liegen im Spielstand unter settings.audio.
 */
export const AUDIO_DEFAULTS = {
  musik: { an: false, lautstaerke: 0.5 },
  geraeusche: { an: true, lautstaerke: 1 },
  gespraeche: { an: true, lautstaerke: 1 },
};
