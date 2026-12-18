import { pick } from '../engine/util.js';

/**
 * Entscheidet, was ein Gegner in seinem Zug tut.
 * Rückgabe: { type: 'attack', attack, targets } | { type: 'charge' }
 */
export function chooseEnemyAction(enemy, party) {
  const alive = party.filter((p) => p.alive);
  const sp = enemy.data.special;
  if (sp) {
    enemy.turnCount = (enemy.turnCount || 0) + 1;
    if (enemy.charging) {
      enemy.charging = false;
      return { type: 'attack', attack: { ...sp, melee: true, special: true }, targets: alive };
    }
    if (enemy.turnCount % sp.every === 0) return { type: 'charge' };
  }

  // Flächenangriffe seltener wählen
  const pool = enemy.data.attacks.flatMap((a) => (a.target === 'all' ? [a] : [a, a]));
  const attack = pick(pool);
  if (attack.target === 'all') return { type: 'attack', attack, targets: alive };

  let target;
  if (Math.random() < 0.35) target = alive.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b));
  else target = pick(alive);
  return { type: 'attack', attack, targets: [target] };
}
