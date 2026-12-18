import { h } from '../ui/dom.js';
import { sfx } from '../engine/Audio.js';

const ATTACK_KEYS = ['Space', 'Enter', 'KeyJ', 'Mouse0'];
const PARRY_KEYS = ['Space', 'KeyJ'];
const DODGE_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyK'];

/**
 * Timing-Mechaniken:
 *  - attackBar: Zeiger läuft über eine Leiste, Druck im goldenen Feld = perfekt.
 *  - defend: Ring schrumpft auf die Zielfigur zu. Leertaste = Parieren, Umschalt = Ausweichen.
 * Alle Zeiten werden mit performance.now() und den Ereignis-Zeitstempeln gemessen,
 * nicht mit Bildwiederholungen – damit ist das Timing unabhängig von der Framerate.
 */
export class Timing {
  constructor(game, layer) {
    this.game = game;
    this.layer = layer;
    this.active = null;
  }

  get easy() {
    return this.game.state.settings.easy;
  }

  attackBar({ speed = 1 } = {}) {
    const dur = (1150 / speed) * (this.easy ? 1.25 : 1);
    const center = 0.58 + Math.random() * 0.22;
    const good = this.easy ? 0.26 : 0.2;
    const perfect = this.easy ? 0.09 : 0.065;
    const zoneGood = h('div.tb-good', { style: { left: (center - good / 2) * 100 + '%', width: good * 100 + '%' } });
    const zonePerf = h('div.tb-perfect', { style: { left: (center - perfect / 2) * 100 + '%', width: perfect * 100 + '%' } });
    const pointer = h('div.tb-pointer');
    const hint = h('div.tb-hint', {}, 'LEERTASTE / Klick im goldenen Feld!');
    const root = h('div.timing-bar', {}, h('div.tb-track', {}, zoneGood, zonePerf, pointer), hint);
    this.layer.append(root);

    return new Promise((resolve) => {
      const start = performance.now();
      this.active = {
        update: () => {
          const now = performance.now();
          const p = (now - start) / dur;
          pointer.style.left = Math.min(1, p) * 100 + '%';
          const pressT = this.game.input.pressedAt(...ATTACK_KEYS);
          let res = null;
          if (pressT !== null) {
            const pp = (pressT - start) / dur;
            if (Math.abs(pp - center) <= perfect / 2) res = 'perfekt';
            else if (Math.abs(pp - center) <= good / 2) res = 'gut';
            else res = 'daneben';
            pointer.style.left = Math.min(1, Math.max(0, pp)) * 100 + '%';
          } else if (p >= 1.05) {
            res = 'daneben';
          }
          if (res) {
            this.active = null;
            root.classList.add('done', res);
            hint.textContent = { perfekt: 'PERFEKT!', gut: 'Gut!', daneben: 'Daneben …' }[res];
            sfx.play(res === 'perfekt' ? 'perfect' : res === 'gut' ? 'select' : 'miss');
            setTimeout(() => root.remove(), 450);
            resolve(res);
          }
        },
      };
    });
  }

  /**
   * @param {() => {x:number,y:number}} getPos Bildschirmposition des Ziels
   * @param {number} windup Sekunden bis zum Einschlag
   * @returns {Promise<'parry'|'block'|'dodge'|'hit'>}
   */
  defend(getPos, windup) {
    const e = this.easy ? 1.6 : 1;
    const W = { parry: 110 * e, block: 230 * e, dodge: 190 * e };
    const windupMs = windup * 1000 * (this.easy ? 1.15 : 1);
    const ring = h('div.def-ring');
    const target = h('div.def-target');
    const label = h('div.def-label', {}, '');
    const root = h('div.defend', {}, target, ring, label);
    this.layer.append(root);
    sfx.play('tick');

    return new Promise((resolve) => {
      const start = performance.now();
      const impact = start + windupMs;
      let pending = null; // gewähltes Ergebnis, wird erst beim Einschlag aufgelöst
      let whooshed = false;
      let missLabel = null;
      const finish = (res) => {
        this.active = null;
        const txt = { parry: 'PERFEKTE PARADE!', block: 'Geblockt', dodge: 'Ausgewichen!', hit: missLabel || 'Treffer' }[res];
        label.textContent = txt;
        root.classList.add('done', res);
        setTimeout(() => root.remove(), 600);
        resolve(res);
      };
      this.active = {
        update: () => {
          const now = performance.now();
          const pos = getPos();
          root.style.left = pos.x + 'px';
          root.style.top = pos.y + 'px';
          const k = Math.min(1, (now - start) / windupMs);
          ring.style.transform = `translate(-50%,-50%) scale(${1 + 2.6 * (1 - k)})`;
          ring.style.opacity = String(0.35 + 0.65 * k);
          if (!whooshed && impact - now < 220) { whooshed = true; sfx.play('whoosh'); }

          if (!pending) {
            const pT = this.game.input.pressedAt(...PARRY_KEYS);
            const dT = this.game.input.pressedAt(...DODGE_KEYS);
            if (pT !== null || dT !== null) {
              const parry = pT !== null && (dT === null || pT <= dT);
              const d = (parry ? pT : dT) - impact;
              if (parry) pending = Math.abs(d) <= W.parry ? 'parry' : Math.abs(d) <= W.block ? 'block' : 'early';
              else pending = Math.abs(d) <= W.dodge ? 'dodge' : 'early';
              if (pending !== 'early') {
                root.classList.add('locked');
              } else {
                missLabel = d < 0 ? 'Zu früh!' : 'Zu spät!';
                label.textContent = missLabel;
                root.classList.add('locked', 'bad');
              }
            }
          }
          // Auflösen: frühestens beim Einschlag
          if (now >= impact) {
            if (pending && pending !== 'early') return finish(pending);
            if (pending === 'early') return finish('hit');
            if (now >= impact + W.block) return finish('hit');
          }
        },
      };
    });
  }

  update() {
    this.active?.update();
  }
}
