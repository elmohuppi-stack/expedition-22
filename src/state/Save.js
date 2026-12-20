import { AUDIO_DEFAULTS } from '../data/audio.js';

const KEY = 'vergessene-expedition.save.v1';

export const START_POS = { x: 0, z: 52 };

export function newState() {
  return {
    version: 1,
    party: ['konrad'],
    leader: 'konrad',
    members: {
      konrad: { lvl: 1, xp: 0, hp: null, weapon: 0 },
      mira: { lvl: 1, xp: 0, hp: null, weapon: 0 },
      wren: { lvl: 1, xp: 0, hp: null, weapon: 0 },
    },
    coins: 15,
    crystals: 0,
    items: { heiltrank: 3 },
    flags: {},
    quests: {},
    stats: { broken: 0, crystalsFound: 0, upgrades: 0, kills: {}, battles: 0, parries: 0 },
    bestiary: {},
    removed: {},
    area: 'dorf',
    camp: { stash: {}, upgrades: [] },
    pos: { ...START_POS },
    settings: { easy: false, audio: structuredClone(AUDIO_DEFAULTS) },
    playTime: 0,
  };
}

export function hasSave() {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export function saveGame(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    // Fehlende Felder aus neueren Versionen ergänzen.
    const base = newState();
    return { ...base, ...data, stats: { ...base.stats, ...data.stats }, settings: { ...base.settings, ...data.settings } };
  } catch {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* egal */ }
}
