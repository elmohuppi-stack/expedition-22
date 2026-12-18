/**
 * Gegnertypen. Jeder Angriff hat eine Liste von `hits`: Zeit in Sekunden bis zum Einschlag
 * des jeweiligen Treffers (ab Ende des vorherigen). Daraus entsteht der Rhythmus, den man parieren muss.
 */
export const ENEMIES = {
  pilzling: {
    id: 'pilzling', name: 'Pilzling', model: 'pilzling',
    hp: 42, atk: 10, def: 2, spd: 7, shields: 2,
    weak: ['feuer', 'schwert'], resist: [],
    xp: 12, coins: [4, 8], drop: { kristall: 0.1, heiltrank: 0.15 },
    attacks: [
      { name: 'Sporenkopfnuss', hits: [0.95], power: 1.0, melee: true },
      { name: 'Hüpfattacke', hits: [0.7, 0.55], power: 0.6, melee: true },
    ],
  },
  kaefer: {
    id: 'kaefer', name: 'Stachelkäfer', model: 'kaefer',
    hp: 56, atk: 11, def: 7, spd: 9, shields: 3,
    weak: ['pfeil', 'blitz'], resist: ['schwert'],
    xp: 16, coins: [5, 10], drop: { kristall: 0.12 },
    attacks: [
      { name: 'Hornstoß', hits: [0.8], power: 1.15, melee: true },
      { name: 'Doppelzwick', hits: [0.75, 0.32], power: 0.7, melee: true },
    ],
  },
  irrlicht: {
    id: 'irrlicht', name: 'Irrlicht', model: 'irrlicht',
    hp: 46, atk: 13, def: 3, spd: 13, shields: 2,
    weak: ['eis', 'schwert'], resist: ['pfeil'],
    xp: 20, coins: [6, 12], drop: { energietrank: 0.15 },
    attacks: [
      { name: 'Flackerstrahl', hits: [1.15], power: 1.2, melee: false },
      { name: 'Irrtanz', hits: [0.55, 0.55, 0.95], power: 0.5, melee: false },
    ],
  },
  moosgolem: {
    id: 'moosgolem', name: 'Moosgolem', model: 'moosgolem',
    hp: 115, atk: 15, def: 10, spd: 4, shields: 4,
    weak: ['feuer', 'blitz'], resist: ['schwert', 'pfeil'],
    xp: 40, coins: [12, 20], drop: { kristall: 0.35, grosstrank: 0.2 },
    attacks: [
      { name: 'Felsfaust', hits: [1.3], power: 1.4, melee: true },
      { name: 'Moosstampfer', hits: [1.05], power: 0.8, target: 'all', melee: true },
    ],
  },
  staubwolf: {
    id: 'staubwolf', name: 'Staubwolf', model: 'staubwolf',
    hp: 72, atk: 15, def: 5, spd: 15, shields: 3,
    weak: ['feuer', 'pfeil'], resist: ['eis'],
    xp: 28, coins: [8, 14], drop: { heiltrank: 0.25 },
    attacks: [
      { name: 'Biss', hits: [0.62], power: 1.0, melee: true },
      { name: 'Rudelhatz', hits: [0.65, 0.3, 0.3], power: 0.6, melee: true },
    ],
  },
  moosbart: {
    id: 'moosbart', name: 'Moosbart der Waldtroll', model: 'moosbart', boss: true,
    hp: 560, atk: 18, def: 8, spd: 6, shields: 6,
    weak: ['feuer', 'pfeil'], resist: ['eis'],
    xp: 150, coins: [120, 120], drop: { kristall: 1 },
    attacks: [
      { name: 'Keulenschwung', hits: [1.0], power: 1.3, melee: true },
      { name: 'Dreifachstampf', hits: [0.9, 0.45, 0.8], power: 0.75, melee: true },
      { name: 'Mooswurf', hits: [1.1], power: 0.9, target: 'all', melee: false },
    ],
    /** Spezialregel: lädt alle 3 Züge einen Erdbebenstampf auf. Nur Brechen unterbricht ihn. */
    special: { every: 3, name: 'Erdbebenstampf', hits: [1.4], power: 2.1, target: 'all' },
  },
};

/** Begegnungen in der Welt: Position, Gegnergruppe, Patrouillenradius. */
export const ENCOUNTERS = [
  { id: 'e1', x: -6, z: 20, enemies: ['pilzling', 'pilzling'] },
  { id: 'e2', x: 10, z: 8, enemies: ['pilzling', 'kaefer'] },
  { id: 'e3', x: -16, z: 2, enemies: ['kaefer', 'kaefer'] },
  { id: 'wren', x: 15, z: -18, enemies: ['pilzling', 'pilzling', 'pilzling'], static: true, rescue: 'wren' },
  { id: 'e5', x: -26, z: -12, enemies: ['irrlicht', 'irrlicht'] },
  { id: 'e6', x: 22, z: -24, enemies: ['moosgolem'] },
  { id: 'e7', x: -8, z: -36, enemies: ['staubwolf', 'staubwolf'] },
  { id: 'e8', x: 14, z: -40, enemies: ['staubwolf', 'irrlicht', 'pilzling'] },
  { id: 'e9', x: 30, z: -44, enemies: ['moosgolem', 'kaefer'] },
  { id: 'boss', x: 0, z: -60, enemies: ['moosbart'], static: true, boss: true },
];
