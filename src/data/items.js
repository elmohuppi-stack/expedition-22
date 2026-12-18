export const ITEMS = {
  heiltrank: { id: 'heiltrank', name: 'Heiltrank', icon: '🧪', price: 20, desc: 'Heilt 60 LP.', heal: 60, target: 'ally' },
  grosstrank: { id: 'grosstrank', name: 'Großer Heiltrank', icon: '⚗️', price: 45, desc: 'Heilt 150 LP.', heal: 150, target: 'ally' },
  energietrank: { id: 'energietrank', name: 'Energietrank', icon: '⚡', price: 30, desc: '+3 Energie (nur im Kampf).', energy: 3, target: 'ally', combatOnly: true },
  phoenix: { id: 'phoenix', name: 'Phönixfeder', icon: '🪶', price: 60, desc: 'Belebt eine besiegte Figur mit 50 % LP.', revive: 0.5, target: 'dead' },
};

export const SHOP = ['heiltrank', 'grosstrank', 'energietrank', 'phoenix'];

/** Kosten für Waffenstufe 1, 2, 3. Jede Stufe: +15 % Angriff und Magie. */
export const SMITH_COSTS = [
  { coins: 25, crystals: 1 },
  { coins: 50, crystals: 2 },
  { coins: 90, crystals: 3 },
];
export const WEAPON_BONUS = 0.15;
