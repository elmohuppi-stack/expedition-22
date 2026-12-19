import { CHARACTERS } from '../data/characters.js';
import { WEAPON_BONUS } from '../data/items.js';
import { XP_BONUS, hasUpgrade } from '../data/lager.js';

export const MAX_LEVEL = 10;

export function xpForNext(lvl) {
  return 20 + lvl * 25;
}

/** Berechnete Werte einer Figur aus Level und Waffenstufe. */
export function statsOf(state, id) {
  const c = CHARACTERS[id];
  const m = state.members[id];
  const l = m.lvl - 1;
  const wb = 1 + m.weapon * WEAPON_BONUS;
  return {
    maxHp: Math.round(c.base.hp * Math.pow(1.12, l)),
    atk: Math.round(c.base.atk * Math.pow(1.1, l) * wb),
    mag: Math.round(c.base.mag * Math.pow(1.1, l) * wb),
    def: Math.round(c.base.def * Math.pow(1.1, l)),
    spd: Math.round(c.base.spd * Math.pow(1.05, l)),
    crit: c.base.crit,
  };
}

export function hpOf(state, id) {
  const m = state.members[id];
  const max = statsOf(state, id).maxHp;
  return m.hp === null ? max : Math.min(m.hp, max);
}

export function skillsOf(state, id) {
  const lvl = state.members[id].lvl;
  return CHARACTERS[id].skills.filter((s) => s.lvl <= lvl);
}

/** Vergibt Erfahrung, gibt die Anzahl gewonnener Level zurück. Level-Up heilt vollständig. */
export function addXp(state, id, xp) {
  const m = state.members[id];
  let gained = 0;
  if (hasUpgrade(state, 'schlafplaetze')) xp = Math.round(xp * (1 + XP_BONUS));
  m.xp += xp;
  while (m.lvl < MAX_LEVEL && m.xp >= xpForNext(m.lvl)) {
    m.xp -= xpForNext(m.lvl);
    m.lvl++;
    gained++;
  }
  if (gained) m.hp = null;
  return gained;
}

export function joinParty(state, id) {
  if (state.party.includes(id)) return;
  const lvl = Math.max(...state.party.map((p) => state.members[p].lvl));
  state.members[id].lvl = Math.max(state.members[id].lvl, lvl);
  state.members[id].hp = null;
  state.party.push(id);
}

export function healParty(state) {
  for (const id of state.party) state.members[id].hp = null;
}
