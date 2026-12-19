/**
 * Die Gebiete der Welt, in Weltmetern (Norden = -z).
 *
 * Gebiet „dorf“ (z ab 30): Grenzdorf mit Zaun. Gebiet „wald“ (z bis 30): verwunschener Wald
 * mit Ruine, Schrein, See und Boss-Lichtung. Beide sind über eine Lücke im Zaun verbunden.
 * Die gemeinsame Geografie (Wege, Plätze, See ...) gilt für beide, World.js zeichnet je nach
 * Gebiet nur den passenden Teil.
 */

/** Zaun des Dorfes und Grenze zum Wald. */
export const VILLAGE_Z = 30;
/** Halbe Breite der Lücke im Zaun, durch die man in den anderen Teil wechselt. */
const GATE_HALF = 2.5;

const GEO = {
  VILLAGE_Z,
  PATHS: [
    [[0, 58], [0, 37], [0, 30], [2, 18], [-2, 4], [3, -12], [0, -28], [0, -52]],
    [[-2, 4], [-14, -6], [-24, -16], [-30, -20]],
    [[3, -12], [16, -10], [25.5, -8]],
    [[0, -28], [-12, -36], [-19, -43]],
    [[0, 44], [-10, 41]], [[0, 46], [-9, 51]], [[0, 42], [11, 39]], [[0, 45], [10, 48]],
  ],
  PLAZA: { x: 0, z: 44, r: 7 },
  LAKE: { x: -31, z: -44, r: 10, island: 3.2 },
  STONES: { x0: -28.6, x1: -20.4, z: -44, half: 1.0 },
  CLEARING: { x: 0, z: -60, r: 10 },
  RUIN: { x: 30, z: -8, half: 3.5 },
  SHRINE: { x: -32, z: -22 },
};

const GEBIETE = {
  dorf: {
    id: 'dorf',
    name: 'Grenzdorf',
    BOUNDS: { minX: -46, maxX: 46, minZ: VILLAGE_Z, maxZ: 58 },
    /** Übergang nach Norden: Lücke im Zaun, hinter der der Wald beginnt. */
    gate: { to: 'wald', test: (x, z) => Math.abs(x) < GATE_HALF && z < VILLAGE_Z + 0.5, spawn: { x: 0, z: 26 } },
  },
  wald: {
    id: 'wald',
    name: 'Verwunschener Wald',
    BOUNDS: { minX: -46, maxX: 46, minZ: -70, maxZ: VILLAGE_Z },
    /** Übergang zurück ins Dorf: dieselbe Lücke, nur von der anderen Seite. */
    gate: { to: 'dorf', test: (x, z) => Math.abs(x) < GATE_HALF && z > VILLAGE_Z - 0.5, spawn: { x: 0, z: 34 } },
  },
};

/** Vollständige Beschreibung eines Gebiets für World.js. */
export function gebiet(id) {
  return { ...GEO, ...GEBIETE[id] };
}

/** Gebiet eines Spielstands: gespeichert oder, bei älteren Ständen, aus der Position abgeleitet. */
export function gebietOf(state) {
  if (state.area && GEBIETE[state.area]) return state.area;
  return state.pos.z < VILLAGE_Z ? 'wald' : 'dorf';
}
