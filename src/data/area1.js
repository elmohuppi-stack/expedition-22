/**
 * Gebiet 1: Grenzdorf (Süden) und verwunschener Wald (Norden).
 * Reine Geografie in Weltmetern, Norden = -z. World.js baut daraus die Welt,
 * damit neue Gebiete später als gleichartige Datendateien entstehen können.
 */
export const BOUNDS = { minX: -46, maxX: 46, minZ: -70, maxZ: 58 };
export const VILLAGE_Z = 30;

/** Wege als Polylinien aus Punkten [x, z]. */
export const PATHS = [
  [[0, 58], [0, 37], [0, 30], [2, 18], [-2, 4], [3, -12], [0, -28], [0, -52]],
  [[-2, 4], [-14, -6], [-24, -16], [-30, -20]],
  [[3, -12], [16, -10], [25.5, -8]],
  [[0, -28], [-12, -36], [-19, -43]],
  [[0, 44], [-10, 41]], [[0, 46], [-9, 51]], [[0, 42], [11, 39]], [[0, 45], [10, 48]],
];
export const PLAZA = { x: 0, z: 44, r: 7 };
export const LAKE = { x: -31, z: -44, r: 10, island: 3.2 };
export const STONES = { x0: -28.6, x1: -20.4, z: -44, half: 1.0 };
export const CLEARING = { x: 0, z: -60, r: 10 };
export const RUIN = { x: 30, z: -8, half: 3.5 };
export const SHRINE = { x: -32, z: -22 };

/** Das ganze Gebiet als ein Objekt: World.js bekommt es beim Aufbau übergeben. */
export default { BOUNDS, VILLAGE_Z, PATHS, PLAZA, LAKE, STONES, CLEARING, RUIN, SHRINE };
