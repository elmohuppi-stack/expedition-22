export const ELEMENTS = {
  schwert: { icon: '⚔️', name: 'Schwert' },
  pfeil: { icon: '🏹', name: 'Pfeil' },
  feuer: { icon: '🔥', name: 'Feuer' },
  eis: { icon: '❄️', name: 'Eis' },
  blitz: { icon: '⚡', name: 'Blitz' },
};

export const MAX_ENERGY = 9;

/**
 * Spielbare Figuren. `look` beschreibt die Spielzeugfigur, `skills` werden mit dem Level freigeschaltet.
 * kind: attack | guard | heal | mark
 * target: enemy | all | ally | party
 */
export const CHARACTERS = {
  konrad: {
    id: 'konrad',
    name: 'Konrad',
    role: 'Ritter',
    color: '#4a7bd0',
    emoji: '🛡️',
    base: { hp: 125, atk: 14, mag: 4, def: 9, spd: 8, crit: 0.05 },
    basic: { name: 'Schwertschlag', element: 'schwert', stat: 'atk', power: 1.0, melee: true },
    weaponNames: ['Holzschwert', 'Eisenschwert', 'Stahlklinge', 'Sonnenklinge'],
    worldSkill: 'Bricht rissige Mauern auf',
    look: { hair: 0x6b4226, hairStyle: 'bowl', shirt: 0x3f6fc4, pants: 0x3a3f4a, hat: 'helmet', weapon: 'sword', offhand: 'shield', accent: 0xe8c547 },
    skills: [
      { id: 'kraftschlag', name: 'Kraftschlag', lvl: 1, cost: 2, kind: 'attack', target: 'enemy', element: 'schwert', stat: 'atk', power: 2.0, melee: true, speed: 1.35, desc: 'Wuchtiger Hieb. Der Timing-Zeiger ist schneller.' },
      { id: 'schildwall', name: 'Schildwall', lvl: 1, cost: 2, kind: 'guard', target: 'party', desc: 'Die Gruppe nimmt bis zu Konrads nächstem Zug 40 % weniger Schaden.' },
      { id: 'schildstoss', name: 'Schildstoß', lvl: 3, cost: 3, kind: 'attack', target: 'enemy', element: 'schwert', stat: 'atk', power: 1.2, melee: true, shieldDmg: 2, desc: 'Bricht 2 Schilde – egal, welche Schwäche der Gegner hat.' },
      { id: 'wirbelklinge', name: 'Wirbelklinge', lvl: 5, cost: 4, kind: 'attack', target: 'all', element: 'schwert', stat: 'atk', power: 1.3, melee: true, desc: 'Trifft alle Gegner.' },
    ],
  },
  mira: {
    id: 'mira',
    name: 'Mira',
    role: 'Magierin',
    color: '#9b59d0',
    emoji: '🔮',
    base: { hp: 85, atk: 6, mag: 15, def: 5, spd: 10, crit: 0.05 },
    basic: { name: 'Funkenstab', element: 'blitz', stat: 'mag', power: 0.8, melee: false },
    weaponNames: ['Weidenstab', 'Kristallstab', 'Sternenstab', 'Regenbogenstab'],
    worldSkill: 'Öffnet magische Barrieren',
    look: { hair: 0xe07b39, hairStyle: 'long', shirt: 0x8e4fc7, pants: 0x5b2f86, hat: 'wizard', hatColor: 0x6a35a8, weapon: 'staff', accent: 0xf2d16b },
    skills: [
      { id: 'feuerball', name: 'Feuerball', lvl: 1, cost: 2, kind: 'attack', target: 'enemy', element: 'feuer', stat: 'mag', power: 2.0, desc: 'Feuerschaden auf ein Ziel.' },
      { id: 'eissplitter', name: 'Eissplitter', lvl: 1, cost: 2, kind: 'attack', target: 'enemy', element: 'eis', stat: 'mag', power: 1.9, desc: 'Eisschaden auf ein Ziel.' },
      { id: 'heilkreis', name: 'Heilkreis', lvl: 2, cost: 3, kind: 'heal', target: 'party', stat: 'mag', power: 1.5, desc: 'Heilt die ganze Gruppe.' },
      { id: 'kettenblitz', name: 'Kettenblitz', lvl: 4, cost: 4, kind: 'attack', target: 'all', element: 'blitz', stat: 'mag', power: 1.3, desc: 'Blitzschaden auf alle Gegner.' },
    ],
  },
  wren: {
    id: 'wren',
    name: 'Wren',
    role: 'Waldläuferin',
    color: '#3f9a5a',
    emoji: '🏹',
    base: { hp: 95, atk: 13, mag: 6, def: 6, spd: 14, crit: 0.18 },
    basic: { name: 'Pfeilschuss', element: 'pfeil', stat: 'atk', power: 1.0, melee: false },
    weaponNames: ['Kurzbogen', 'Eschenbogen', 'Falkenbogen', 'Windbogen'],
    worldSkill: 'Entdeckt versteckte Pfade',
    look: { hair: 0xf0d36b, hairStyle: 'pony', shirt: 0x3f8f4f, pants: 0x6b4b2a, hat: 'hood', hatColor: 0x2f6f3c, weapon: 'bow', accent: 0xb5873a },
    skills: [
      { id: 'praezision', name: 'Präzisionsschuss', lvl: 1, cost: 2, kind: 'attack', target: 'enemy', element: 'pfeil', stat: 'atk', power: 1.7, crit: true, desc: 'Garantiert kritischer Treffer.' },
      { id: 'markieren', name: 'Schwachstelle markieren', lvl: 1, cost: 1, kind: 'mark', target: 'enemy', element: 'pfeil', stat: 'atk', power: 0.5, shieldDmg: 1, desc: 'Zeigt alle Schwächen, bricht 1 Schild, Ziel nimmt 3 Runden +30 % Schaden.' },
      { id: 'pfeilhagel', name: 'Pfeilhagel', lvl: 3, cost: 3, kind: 'attack', target: 'all', element: 'pfeil', stat: 'atk', power: 1.0, desc: 'Pfeile auf alle Gegner.' },
      { id: 'kraeuterpfeil', name: 'Kräuterpfeil', lvl: 4, cost: 2, kind: 'heal', target: 'ally', stat: 'atk', power: 2.2, desc: 'Heilt eine Figur.' },
    ],
  },
};

/** Gruppen-Kombos: kosten bei beiden Figuren Energie. */
export const COMBOS = [
  { id: 'feuerfessel', name: 'Feuerfessel', members: ['konrad', 'mira'], cost: 3, target: 'enemy', elements: ['schwert', 'feuer'], power: 3.0, stun: true, desc: 'Konrad hält fest, Mira zündet. Betäubt das Ziel.' },
  { id: 'schwachstelle', name: 'Schwachstellen-Stoß', members: ['wren', 'konrad'], cost: 3, target: 'enemy', elements: ['pfeil', 'schwert'], power: 3.2, shieldDmg: 2, crit: true, desc: 'Wren markiert, Konrad trifft. Garantiert kritisch, bricht 2 Schilde.' },
  { id: 'frosthagel', name: 'Frosthagel', members: ['mira', 'wren'], cost: 3, target: 'all', elements: ['eis', 'pfeil'], power: 1.7, desc: 'Gefrorene Pfeile auf alle Gegner.' },
];
