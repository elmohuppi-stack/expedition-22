/**
 * Die Gebiete der Welt. Die Daten liegen als JSON in src/data/gebiete/:
 *   geo.json   gemeinsame Geografie (Wege, Plätze, See ...), gilt für alle Gebiete
 *   dorf.json  Gebiet „dorf“ (z ab 30): Grenzdorf mit Zaun
 *   wald.json  Gebiet „wald“ (z bis 30): verwunschener Wald mit Ruine, Schrein, See, Boss-Lichtung
 * Koordinaten in Weltmetern (Norden = -z). Beide Gebiete sind über eine Lücke im Zaun verbunden.
 *
 * Gebiete sind absichtlich getrennte Szenen. Hinter dem Zaun zeigt jedes Gebiet eine reine
 * Vorschau des Nachbarn (Boden, Weg, Bäume, Häuser; ohne Kollision), damit der Weg sichtbar
 * weiterläuft. Der Wechsel passiert erst ein Stück hinter der Zaunlinie.
 *
 * Ein Gebiet-Eintrag hat: BOUNDS (begehbar), GROUND (Boden inkl. Vorschau) und gate
 * (Übergang). Ein Tor gilt für |x| < halfWidth und, je nach Richtung, z < zBelow oder z > zAbove.
 * Bei einem Wechsel wird die Figur bei gate.spawn im Zielgebiet abgesetzt.
 */

import geo from './gebiete/geo.json';
import dorf from './gebiete/dorf.json';
import wald from './gebiete/wald.json';

/** Ob (x, z) durch das Tor des Gebiets geht. */
function inGate(g, x, z) {
  if (Math.abs(x) >= g.halfWidth) return false;
  if (g.zBelow !== undefined && !(z < g.zBelow)) return false;
  if (g.zAbove !== undefined && !(z > g.zAbove)) return false;
  return true;
}

/** Alle Gebiete nach ID. Die Tor-Prüfung wird aus den Daten abgeleitet. */
const GEBIETE = Object.fromEntries(
  [dorf, wald].map((g) => [g.id, { ...g, gate: { ...g.gate, test: (x, z) => inGate(g.gate, x, z) } }]),
);

/** Vollständige Beschreibung eines Gebiets für World.js. */
export function gebiet(id) {
  return { ...geo, ...GEBIETE[id] };
}

/** Gebiet eines Spielstands: gespeichert oder, bei älteren Ständen, aus der Position abgeleitet. */
export function gebietOf(state) {
  if (state.area && GEBIETE[state.area]) return state.area;
  return state.pos.z < geo.VILLAGE_Z ? 'wald' : 'dorf';
}
