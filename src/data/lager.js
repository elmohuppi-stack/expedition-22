/**
 * Lager am Brunnen im Grenzdorf. Dort kann die Gruppe rasten, Vorräte einlagern, die Gruppe
 * umstellen und das Lager ausbauen. Ausbauten gelten dauerhaft und werden im Spielstand unter
 * `camp.upgrades` gespeichert.
 */

/** Ausbauten am Lager. Jeder kostet einmal; danach ist er aktiv. */
export const UPGRADES = [
  {
    id: 'schlafplaetze',
    name: 'Schlafplätze',
    icon: '🛏️',
    desc: 'Die Gruppe erhält 15 % mehr Erfahrung aus Kämpfen.',
    cost: { coins: 40 },
  },
  {
    id: 'werkbank',
    name: 'Werkbank',
    icon: '🔨',
    desc: 'Waffen-Upgrades bei Bernd kosten 20 % weniger Taler.',
    cost: { coins: 30, crystals: 1 },
  },
];

/** Erfahrungsbonus durch die Schlafplätze. */
export const XP_BONUS = 0.15;
/** Rabatt auf die Taler-Kosten der Waffen-Upgrades durch die Werkbank. */
export const SMITH_DISCOUNT = 0.2;

export function hasUpgrade(state, id) {
  return !!state.camp?.upgrades?.includes(id);
}
