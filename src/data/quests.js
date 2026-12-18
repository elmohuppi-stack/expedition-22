/**
 * Quests. `visible` entscheidet, ab wann sie im Journal stehen, `done` prüft den Spielstand.
 * Belohnungen werden genau einmal vergeben (siehe Game.checkQuests).
 */
export const QUESTS = [
  {
    id: 'aufbruch', title: 'Aufbruch', main: true,
    desc: 'Sprich mit Bürgermeisterin Hilde am Dorfplatz.',
    visible: () => true,
    done: (s) => s.flags.talkedHilde,
    reward: { coins: 20 },
  },
  {
    id: 'kisten', title: 'Kisten-Chaos',
    desc: 'Zerschlage 8 Kisten oder Fässer (F).',
    visible: () => true,
    progress: (s) => `${Math.min(s.stats.broken, 8)}/8`,
    done: (s) => s.stats.broken >= 8,
    reward: { coins: 25 },
  },
  {
    id: 'magierin', title: 'Die Magierin', main: true,
    desc: 'Im runden Turm im Osten des Dorfes wohnt die Magierin Mira. Frag sie, ob sie mitkommt.',
    visible: (s) => s.flags.talkedHilde,
    done: (s) => s.party.includes('mira'),
    reward: { items: { heiltrank: 2 } },
  },
  {
    id: 'pilzplage', title: 'Pilzplage',
    desc: 'Besiege 5 Pilzlinge im Wald.',
    visible: (s) => s.flags.talkedHilde,
    progress: (s) => `${Math.min(s.stats.kills.pilzling || 0, 5)}/5`,
    done: (s) => (s.stats.kills.pilzling || 0) >= 5,
    reward: { coins: 30, items: { energietrank: 1 } },
  },
  {
    id: 'waldlaeuferin', title: 'Verschollen im Wald', main: true,
    desc: 'Östlich des Waldwegs soll jemand von Pilzlingen umzingelt sein. Hilf!',
    visible: (s) => s.flags.talkedHilde,
    done: (s) => s.party.includes('wren'),
    reward: { coins: 20 },
  },
  {
    id: 'kristalle', title: 'Kristallsucher',
    desc: 'Finde 5 Farbkristalle. Sie leuchten – manche sind gut versteckt.',
    visible: (s) => s.flags.talkedHilde,
    progress: (s) => `${Math.min(s.stats.crystalsFound, 5)}/5`,
    done: (s) => s.stats.crystalsFound >= 5,
    reward: { coins: 40 },
  },
  {
    id: 'ruine', title: 'Die Ruine',
    desc: 'Im Osten des Waldes liegt eine Ruine. Eine rissige Mauer versperrt den Weg – ein Ritter könnte sie aufbrechen.',
    visible: (s) => s.flags.talkedHilde,
    done: (s) => s.flags.chest_ruine,
    reward: { coins: 15 },
  },
  {
    id: 'schrein', title: 'Magische Barriere',
    desc: 'Im Westen schimmert ein Schrein hinter einer Barriere. Nur Magie kann sie lösen.',
    visible: (s) => s.flags.talkedHilde,
    done: (s) => s.flags.chest_schrein,
    reward: { coins: 15 },
  },
  {
    id: 'schmied', title: 'Schmiedekunst',
    desc: 'Lass bei Schmied Bernd eine Waffe verbessern (Taler + Kristalle).',
    visible: (s) => s.flags.talkedHilde,
    done: (s) => s.stats.upgrades >= 1,
    reward: { items: { grosstrank: 1 } },
  },
  {
    id: 'moosbart', title: 'Der Waldtroll', main: true,
    desc: 'Die Graue Flut kommt von der Lichtung im Norden. Besiege Moosbart, den Waldtroll.',
    visible: (s) => s.flags.talkedHilde,
    done: (s) => s.flags.bossDefeated,
    reward: { coins: 100 },
  },
];
