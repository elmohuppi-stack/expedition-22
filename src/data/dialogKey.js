/**
 * Schlüssel einer Dialogzeile. Skript (scripts/vertonen.mjs) und Spiel (engine/Speech.js) rechnen
 * ihn gleich, damit jede Zeile ihre Audiodatei unter public/audio/dialog/<schlüssel>.mp3 findet.
 * Reine Funktion ohne Browser-APIs, daher auch in Node nutzbar.
 */
export function dialogKey(speaker, text) {
  const s = `${speaker}\n${text}`;
  let h = 0x811c9dc5; // FNV-1a, 32 Bit
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
