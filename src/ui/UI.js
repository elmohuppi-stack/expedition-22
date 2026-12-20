import { h, bar } from './dom.js';
import { CHARACTERS, ELEMENTS } from '../data/characters.js';
import { ITEMS, SHOP, SMITH_COSTS, WEAPON_BONUS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { statsOf, hpOf, skillsOf, xpForNext, healParty } from '../characters/Party.js';
import { UPGRADES, SMITH_DISCOUNT, hasUpgrade } from '../data/lager.js';
import { sfx } from '../engine/Audio.js';
import { speech } from '../engine/Speech.js';

const CONFIRM = ['Enter', 'Space', 'KeyE'];
const CLOSE = ['Escape', 'Backspace', 'KeyQ'];
/** Spieleübersicht: führt aus dem Spiel zurück zur Sammlung aller Spiele. */
const OVERVIEW_URL = 'https://games.elmarhepp.de/';

/** HUD, Dialoge und Menüs als HTML über dem 3D-Canvas. */
export class UI {
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.active = null;
    this.hud = h('div.hud.hidden', {},
      (this.partyEl = h('div.hud-party')),
      (this.moneyEl = h('div.hud-money')),
      (this.questEl = h('div.hud-quest')),
      h('div.hud-keys', {}, 'W/S vor und zurück · A/D drehen · Umschalt rennen · Leertaste springen · F schlagen · E interagieren · Tab Figur · J Journal · I Gruppe · Esc Maus freigeben & Menü · Klick: Maus fangen'),
    );
    this.promptEl = h('div.prompt.hidden');
    this.toasts = h('div.toasts');
    this.wipeEl = h('div.wipe');
    this.root.append(this.hud, this.promptEl, this.toasts, this.wipeEl);
  }

  get state() {
    return this.game.state;
  }

  update(inp) {
    this.active?.update(inp);
  }

  /* ------------------------------ HUD ------------------------------ */

  showHud(v) {
    this.hud.classList.toggle('hidden', !v);
    if (!v) this.prompt(null);
  }

  refresh() {
    const s = this.state;
    this.partyEl.replaceChildren(...s.party.map((id) => {
      const c = CHARACTERS[id];
      const st = statsOf(s, id);
      const hp = hpOf(s, id);
      return h('div.hud-member' + (s.leader === id ? '.leader' : ''), { style: { '--c': c.color } },
        h('div.hud-name', {}, `${c.emoji} ${c.name}`, h('span.lvl', {}, `Lv ${s.members[id].lvl}`)),
        bar(hp, st.maxHp, 'hp'),
        h('div.hud-hp', {}, `${hp}/${st.maxHp}`));
    }));
    this.moneyEl.replaceChildren(h('span', {}, `🪙 ${s.coins}`), h('span', {}, `💎 ${s.crystals}`), h('span', {}, `🧪 ${s.items.heiltrank || 0}`));
    const open = QUESTS.filter((q) => q.visible(s) && s.quests[q.id] !== 'done');
    const main = open.find((q) => q.main) || open[0];
    this.questEl.replaceChildren(...(main ? [h('div.qt-title', {}, main.main ? '★ ' + main.title : main.title), h('div.qt-desc', {}, main.desc + (main.progress ? ` (${main.progress(s)})` : ''))] : [h('div.qt-title', {}, 'Alle Aufgaben erledigt!')]));
  }

  prompt(text) {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    this.promptEl.classList.toggle('hidden', !text);
    if (text) this.promptEl.textContent = text;
  }

  toast(text, cls = '') {
    const t = h('div.toast' + (cls ? '.' + cls : ''), {}, text);
    this.toasts.append(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  }

  wipe(cover) {
    this.wipeEl.classList.toggle('on', cover);
    return new Promise((r) => setTimeout(r, 380));
  }

  /* ------------------------------ Titel ------------------------------ */

  title({ hasSave, onNew, onContinue }) {
    const easy = h('input', { type: 'checkbox', id: 'easy' });
    const el = h('div.title-screen', {},
      h('div.title-card', {},
        h('div.title-kicker', {}, 'Ein Spielzeug-Abenteuer'),
        h('h1', {}, 'Die vergessene Expedition'),
        h('p.title-sub', {}, 'Vor 22 Jahren verschwand die Expedition, die die Graue Flut aufhalten sollte. Jetzt bist du dran.'),
        h('div.title-buttons', {},
          hasSave ? h('button.btn.primary', { onclick: () => { el.remove(); onContinue(); } }, 'Fortsetzen') : null,
          h('button.btn' + (hasSave ? '' : '.primary'), { onclick: () => { el.remove(); onNew(easy.checked); } }, hasSave ? 'Neues Spiel (überschreibt)' : 'Neues Spiel'),
        ),
        h('div.title-links', {}, h('a', { href: OVERVIEW_URL }, 'Zur Spieleübersicht ↗')),
        h('label.title-easy', {}, easy, ' Entspannter Modus – größere Timing-Fenster, weniger Schaden'),
        h('div.title-controls', {},
          h('div', {}, h('b', {}, 'Erkunden: '), 'W/S laufen · A/D drehen · Klick: Maus fangen · F schlagen · E sprechen · Tab Figur wechseln'),
          h('div', {}, h('b', {}, 'Kämpfen: '), 'Leertaste im goldenen Feld · Ring: Leertaste parieren, Umschalt ausweichen')),
      ),
      h('div.title-foot', {}, 'Prototyp · Three.js · Alle Figuren und Welten sind eigene Entwürfe'),
    );
    this.root.append(el);
  }

  /* ------------------------------ Dialog ------------------------------ */

  dialog(lines) {
    return new Promise((resolve) => {
      let i = 0;
      const who = h('div.dlg-who');
      const text = h('div.dlg-text');
      const next = h('div.dlg-next', {}, 'Weiter ▸ (E / Leertaste)');
      const box = h('div.dialog', { onclick: () => advance() }, who, text, next);
      this.root.append(box);
      const show = () => {
        const [w, t] = lines[i];
        const c = Object.values(CHARACTERS).find((ch) => ch.name === w);
        who.textContent = w === 'System' ? '★' : w;
        who.style.background = c ? c.color : w === 'System' ? '#e8a33d' : '#6b4a2b';
        text.textContent = t;
        sfx.play('tick');
        speech.say(w, t);
      };
      const advance = () => {
        i++;
        if (i >= lines.length) {
          this.active = null;
          speech.stop();
          box.remove();
          resolve();
        } else show();
      };
      show();
      let armed = 0;
      this.active = { update: (inp) => { if (++armed > 8 && inp.wasPressed(...CONFIRM)) advance(); } };
    });
  }

  /* ------------------------------ Panels ------------------------------ */

  panel(title, build, { wide = false, tall = false } = {}) {
    return new Promise((resolve) => {
      const body = h('div.panel-body');
      const close = () => {
        this.active = null;
        el.remove();
        sfx.play('back');
        resolve();
      };
      const el = h('div.panel-wrap', {}, h('div.panel' + (wide ? '.wide' : '') + (tall ? '.tall' : ''), {},
        h('div.panel-head', {}, h('h2', {}, title), h('button.btn.small', { onclick: close }, 'Schließen (Esc)')),
        body));
      const rebuild = () => body.replaceChildren(...build(rebuild));
      rebuild();
      this.root.append(el);
      let armed = 0;
      this.active = { update: (inp) => { if (++armed > 5 && inp.wasPressed(...CLOSE, 'KeyJ', 'KeyI')) close(); } };
    });
  }

  shop() {
    return this.panel('Pias Trankstand', (rebuild) => {
      const s = this.state;
      return [
        h('p.muted', {}, `Du hast 🪙 ${s.coins} Taler.`),
        ...SHOP.map((id) => {
          const it = ITEMS[id];
          const can = s.coins >= it.price;
          return h('div.row', {},
            h('div.row-main', {}, h('b', {}, `${it.icon} ${it.name}`), h('span.muted', {}, ` – ${it.desc} (im Gepäck: ${s.items[id] || 0})`)),
            h('button.btn.small' + (can ? '' : '.disabled'), {
              onclick: () => {
                if (!can) return sfx.play('miss');
                s.coins -= it.price;
                s.items[id] = (s.items[id] || 0) + 1;
                sfx.play('coin');
                this.game.afterChange();
                rebuild();
              },
            }, `Kaufen · ${it.price} 🪙`));
        }),
      ];
    });
  }

  smith() {
    return this.panel('Bernds Schmiede', (rebuild) => {
      const s = this.state;
      return [
        h('p.muted', {}, `Jede Stufe: +${WEAPON_BONUS * 100} % Angriff und Magie. Du hast 🪙 ${s.coins} und 💎 ${s.crystals}.`),
        ...s.party.map((id) => {
          const c = CHARACTERS[id];
          const tier = s.members[id].weapon;
          const cost = SMITH_COSTS[tier];
          const coins = cost && (hasUpgrade(s, 'werkbank') ? Math.round(cost.coins * (1 - SMITH_DISCOUNT)) : cost.coins);
          const can = cost && s.coins >= coins && s.crystals >= cost.crystals;
          return h('div.row', {},
            h('div.row-main', {}, h('b', {}, `${c.emoji} ${c.name}: ${c.weaponNames[tier]}`), h('span.muted', {}, cost ? ` → ${c.weaponNames[tier + 1]}` : ' (Meisterstück!)')),
            cost ? h('button.btn.small' + (can ? '' : '.disabled'), {
              onclick: () => {
                if (!can) return sfx.play('miss');
                s.coins -= coins;
                s.crystals -= cost.crystals;
                s.members[id].weapon++;
                s.stats.upgrades++;
                sfx.play('levelup');
                this.toast(`⚒️ ${c.name} erhält ${c.weaponNames[tier + 1]}!`);
                this.game.afterChange();
                rebuild();
              },
            }, `${coins} 🪙 + ${cost.crystals} 💎`) : null);
        }),
      ];
    });
  }

  /** Lager am Brunnen: rasten, Vorräte einlagern, Anführer wählen, Ausbau. */
  camp() {
    return this.panel('Lager am Brunnen', (rebuild) => {
      const s = this.state;
      const stash = s.camp.stash;
      const changed = () => { this.game.afterChange(); rebuild(); };
      const hurt = s.party.some((id) => hpOf(s, id) < statsOf(s, id).maxHp);
      const stockIds = Object.keys(ITEMS).filter((id) => (s.items[id] || 0) > 0 || (stash[id] || 0) > 0);
      const btn = (on, label, fn) => h('button.btn.small' + (on ? '' : '.disabled'), {
        onclick: () => { if (!on) return sfx.play('miss'); fn(); changed(); },
      }, label);
      return [
        h('p.muted', {}, `Du hast 🪙 ${s.coins} Taler und 💎 ${s.crystals} Kristalle.`),

        h('h3', {}, 'Rasten'),
        h('div.row', {},
          h('div.row-main', {}, h('b', {}, '🔥 Gruppe ausruhen'), h('span.muted', {}, ' – heilt alle Figuren vollständig.')),
          btn(hurt, 'Ausruhen', () => { healParty(s); sfx.play('heal'); this.toast('🔥 Die Gruppe ist wieder bei Kräften.'); })),

        h('h3', {}, 'Gruppe'),
        ...s.party.map((id) => {
          const c = CHARACTERS[id];
          const lead = s.leader === id;
          return h('div.row', {},
            h('div.row-main', {}, h('b', {}, `${c.emoji} ${c.name}`), h('span.muted', {}, lead ? ' – führt gerade' : ` – ${c.role}`)),
            btn(!lead && s.party.length > 1, 'Anführen', () => this.game.explorer.setLeader(id)));
        }),

        h('h3', {}, 'Vorratskiste'),
        h('p.muted', {}, 'Einlagern räumt das Gepäck auf. Die Kiste hat kein Limit.'),
        ...(stockIds.length ? stockIds.map((id) => {
          const it = ITEMS[id];
          const inBag = s.items[id] || 0;
          const inStash = stash[id] || 0;
          return h('div.row', {},
            h('div.row-main', {}, h('b', {}, `${it.icon} ${it.name}`), h('span.muted', {}, ` – im Gepäck ${inBag} · im Lager ${inStash}`)),
            btn(inBag > 0, '1 einlagern', () => { s.items[id]--; stash[id] = inStash + 1; }),
            btn(inStash > 0, '1 entnehmen', () => { stash[id]--; s.items[id] = inBag + 1; }));
        }) : [h('p.muted', {}, 'Im Gepäck gibt es nichts zum Einlagern.')]),

        h('h3', {}, 'Ausbau'),
        ...UPGRADES.map((u) => {
          const done = s.camp.upgrades.includes(u.id);
          const can = !done && s.coins >= u.cost.coins && s.crystals >= (u.cost.crystals || 0);
          const price = [u.cost.coins && `${u.cost.coins} 🪙`, u.cost.crystals && `${u.cost.crystals} 💎`].filter(Boolean).join(' + ');
          return h('div.row', {},
            h('div.row-main', {}, h('b', {}, `${u.icon} ${u.name}`), h('span.muted', {}, ` – ${u.desc}`)),
            done ? h('span.muted', {}, 'Gebaut') : btn(can, `Bauen · ${price}`, () => {
              s.coins -= u.cost.coins;
              s.crystals -= u.cost.crystals || 0;
              s.camp.upgrades.push(u.id);
              sfx.play('levelup');
              this.toast(`${u.icon} ${u.name} sind fertig!`);
            }));
        }),
      ];
    }, { wide: true, tall: true });
  }

  journal() {
    return this.panel('Journal', () => {
      const s = this.state;
      const visible = QUESTS.filter((q) => q.visible(s));
      const open = visible.filter((q) => s.quests[q.id] !== 'done');
      const done = visible.filter((q) => s.quests[q.id] === 'done');
      const row = (q, isDone) => h('div.quest' + (isDone ? '.done' : ''), {},
        h('div.q-title', {}, (isDone ? '✔ ' : q.main ? '★ ' : '• ') + q.title + (q.progress && !isDone ? ` (${q.progress(s)})` : '')),
        h('div.q-desc', {}, q.desc));
      return [
        h('h3', {}, 'Offen'), ...(open.length ? open.map((q) => row(q, false)) : [h('p.muted', {}, 'Nichts mehr offen.')]),
        h('h3', {}, 'Erledigt'), ...(done.length ? done.map((q) => row(q, true)) : [h('p.muted', {}, 'Noch nichts.')]),
        h('p.muted', {}, `Kämpfe: ${s.stats.battles} · Paraden: ${s.stats.parries} · Kisten: ${s.stats.broken}`),
      ];
    });
  }

  partyMenu() {
    return this.panel('Gruppe', (rebuild) => {
      const s = this.state;
      const potions = ['heiltrank', 'grosstrank'].filter((id) => s.items[id] > 0);
      return s.party.map((id) => {
        const c = CHARACTERS[id];
        const m = s.members[id];
        const st = statsOf(s, id);
        const hp = hpOf(s, id);
        return h('div.member-card', { style: { '--c': c.color } },
          h('div.mc-head', {}, h('b', {}, `${c.emoji} ${c.name}`), h('span.muted', {}, ` ${c.role} · Level ${m.lvl} · EP ${m.xp}/${xpForNext(m.lvl)}`)),
          h('div.mc-hp', {}, bar(hp, st.maxHp, 'hp'), h('span', {}, `${hp}/${st.maxHp} LP`)),
          h('div.mc-stats', {}, `Angriff ${st.atk} · Magie ${st.mag} · Verteidigung ${st.def} · Tempo ${st.spd} · Waffe: ${c.weaponNames[m.weapon]}`),
          h('div.mc-skills', {}, h('b', {}, 'Fähigkeiten: '), skillsOf(s, id).map((k) => `${k.name}${k.element ? ' ' + ELEMENTS[k.element].icon : ''} (${k.cost}⚡)`).join(' · ') || '–'),
          h('div.mc-skills.muted', {}, `Nächste: ${c.skills.filter((k) => k.lvl > m.lvl).map((k) => `${k.name} (Lv ${k.lvl})`).join(', ') || 'alle gelernt'}`),
          h('div.mc-skills', {}, h('b', {}, 'In der Welt: '), c.worldSkill),
          h('div.mc-actions', {},
            ...potions.map((pid) => h('button.btn.small' + (hp >= st.maxHp ? '.disabled' : ''), {
              onclick: () => {
                if (hp >= st.maxHp) return;
                s.items[pid]--;
                m.hp = Math.min(st.maxHp, hp + ITEMS[pid].heal);
                if (m.hp >= st.maxHp) m.hp = null;
                sfx.play('heal');
                this.game.afterChange();
                rebuild();
              },
            }, `${ITEMS[pid].icon} ${ITEMS[pid].name} (${s.items[pid]})`))));
      });
    }, { wide: true });
  }

  /** Zeilen für Musik, Geräusche und Gespräche: an/aus und Lautstärke getrennt. */
  audioRows(rebuild) {
    const a = this.state.settings.audio;
    const rows = [
      ['musik', 'Musik', 'Hintergrundmusik, synthetisch'],
      ['geraeusche', 'Geräusche', 'Schläge, Schritte, Sprünge, Truhen'],
      ['gespraeche', 'Gespräche', 'Sprechzeilen der Figuren'],
    ];
    return [
      h('p.muted', {}, 'Alle Einstellungen gelten sofort und werden mit dem Spielstand gespeichert.'),
      ...rows.map(([key, label, hint]) => {
        const p = a[key];
        const pct = h('span.muted', { style: { minWidth: '3em', textAlign: 'right' } }, `${Math.round(p.lautstaerke * 100)} %`);
        return h('div.row', {},
          h('div.row-main', {}, h('b', {}, label), h('span.muted', {}, ` – ${hint}`)),
          h('button.btn', { 'aria-pressed': String(p.an), onclick: () => { p.an = !p.an; this.game.applyAudio(); rebuild(); } }, p.an ? 'An' : 'Aus'),
          h('input', {
            type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(p.lautstaerke * 100)),
            'aria-label': `${label}-Lautstärke`,
            oninput: (e) => { p.lautstaerke = Number(e.target.value) / 100; pct.textContent = `${e.target.value} %`; this.game.applyAudio(false); },
            onchange: () => this.game.applyAudio(true),
          }),
          pct);
      }),
    ];
  }

  pause() {
    // Aktiver Reiter bleibt beim Neuaufbau des Panels erhalten; jedes Öffnen beginnt beim Menü.
    let tab = 'menu';
    const TABS = [['menu', 'Menü'], ['ton', 'Ton'], ['tasten', 'Tastatur & Maus'], ['gamepad', 'Gamepad']];
    const section = (title, items) => [h('h3', {}, title), h('ul.controls', {}, items.map((t) => h('li', {}, t)))];

    return this.panel('Pause', (rebuild) => [
      h('div.tabs', { role: 'tablist' }, TABS.map(([id, label]) =>
        h('button.tab' + (tab === id ? '.on' : ''), { role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; rebuild(); } }, label))),

      tab === 'menu' ? h('div.tab-body', {},
        h('p', {}, 'Der Spielstand wird automatisch gespeichert.'),
        h('div.menu-grid', {},
          h('button.btn', { onclick: () => { this.game.save(true); rebuild(); } }, 'Jetzt speichern'),
          h('button.btn', { onclick: () => { const m = sfx.toggleMute(); if (m) speech.stop(); this.toast(m ? 'Ton aus' : 'Ton an'); } }, 'Ton an/aus (M)'),
          h('button.btn', { onclick: () => { this.state.settings.easy = !this.state.settings.easy; this.game.save(); rebuild(); } }, `Entspannter Modus: ${this.state.settings.easy ? 'an' : 'aus'}`),
        ),
        h('a.btn.overview', { href: OVERVIEW_URL, onclick: () => this.game.save() }, 'Zur Spieleübersicht ↗'),
      ) : null,

      tab === 'ton' ? h('div.tab-body', {}, ...this.audioRows(rebuild)) : null,

      tab === 'tasten' ? h('div.tab-body', {},
        ...section('Erkunden', [
          'W/S vor und zurück · A/D drehen (W+A/D für schräg)',
          'Umschalt rennen · Leertaste springen',
          'F schlagen (Kisten, Überraschungsangriff) · E sprechen / benutzen',
          'Tab Figur an der Spitze wechseln (Ritter: Mauern · Magierin: Barrieren · Waldläuferin: Spuren)',
          'J Journal · I Gruppe',
        ]),
        ...section('Kamera & Maus', [
          'Klick ins Spiel: Maus fangen, Mausbewegung dreht die Umgebung um die Figur',
          'ESC: Maus freigeben und Menü öffnen',
          'Ohne gefangene Maus: Maus ziehen oder ←→ drehen die Kamera; rechte Maustaste ziehen bzw. Trackpad seitlich wischen dreht die Umgebung',
          'Mausrad: Zoom',
        ]),
        ...section('Kampf', [
          'Menü mit Maus, 1–9 oder Pfeilen + Enter',
          'Leertaste im goldenen Feld: Bonusschaden',
          'Verteidigung: Leertaste = Parieren (eng, Gegenangriff) · Umschalt = Ausweichen (leichter)',
        ]),
      ) : null,

      tab === 'gamepad' ? h('div.tab-body', {},
        ...section('Gamepad', [
          'Linker Stick laufen · rechter Stick Kamera',
          'A bestätigen / sprechen · X springen / parieren · B zurück · Y schlagen',
          'RT rennen / ausweichen · LB Gruppe · RB Figur wechseln',
          'Select Journal · Start Pause',
        ]),
      ) : null,
    ].filter(Boolean), { tall: true });
  }

  ending() {
    return this.panel('Kapitel 1 abgeschlossen', () => [
      h('p', {}, 'Der Wald hat seine Farben zurück. Moosbart sitzt friedlich auf seiner Lichtung und schnitzt Holzfiguren.'),
      h('p', {}, 'Doch in seiner Höhle lag ein Tagebuch der 22. Expedition: „Wir folgen dem Grau nach Osten, zur versunkenen Stadt.“'),
      h('p.muted', {}, 'Ende des Prototyps. Du kannst weiter erkunden, Truhen suchen und Waffen verbessern.'),
    ]);
  }
}
