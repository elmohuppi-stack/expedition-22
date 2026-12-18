import * as THREE from 'three';
import { makeFigure, makeEnemyModel, animateModel, mesh } from '../characters/Figure.js';
import { CHARACTERS, COMBOS, ELEMENTS, MAX_ENERGY } from '../data/characters.js';
import { ENEMIES } from '../data/enemies.js';
import { ITEMS } from '../data/items.js';
import { statsOf, hpOf, skillsOf, addXp } from '../characters/Party.js';
import { Timing } from './Timing.js';
import { chooseEnemyAction } from './EnemyAI.js';
import { h, bar } from '../ui/dom.js';
import { sfx } from '../engine/Audio.js';
import { rand, randInt, easeOut } from '../engine/util.js';
import * as P from '../world/Props.js';

const EL_COLOR = { schwert: 0xffffff, pfeil: 0xd9a066, feuer: 0xff7a1a, eis: 0x8fe8ff, blitz: 0xffe14a };
const EL_SOUND = { feuer: 'fire', eis: 'ice', blitz: 'thunder' };
const CONFIRM_KEYS = ['Enter', 'Space', 'KeyE'];
const BACK_KEYS = ['Escape', 'Backspace', 'KeyQ'];

/**
 * Rundenbasierter Kampf auf einer eigenen Diorama-Bühne.
 * Ablauf: Runde → Reihenfolge nach Tempo → Spieler wählt Aktion (Menü) / Gegner greift an (Parieren).
 */
export class Combat {
  constructor(game) {
    this.game = game;
    this.tweens = game.tweens;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
    this.camBase = new THREE.Vector3(0.2, 8.2, 14);
    this.camLook = new THREE.Vector3(0.7, 0.2, -0.6);
    this.t = 0;
    this.input = null; // aktiver Eingabezustand (Menü, Zielwahl, Bestätigung)
    this.buildArena();
  }

  get state() {
    return this.game.state;
  }

  /* ------------------------------ Bühne ------------------------------ */

  buildArena() {
    const s = this.scene;
    this.sky = new THREE.Color(0xbfe3ff);
    s.background = this.sky.clone();
    s.fog = new THREE.Fog(this.sky.clone(), 20, 48);
    s.add(new THREE.HemisphereLight(0xeaf6ff, 0x6b8f4e, 1.3));
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
    sun.position.set(6, 14, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
    sun.shadow.normalBias = 0.03;
    s.add(sun);

    this.stageMat = new THREE.MeshStandardMaterial({ color: 0x5fae52, roughness: 0.45 });
    const stage = mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.6, 56), this.stageMat, 0, -0.3, 0);
    s.add(stage);
    s.add(mesh(new THREE.CylinderGeometry(9.0, 9.2, 0.6, 56), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 }), 0, -0.75, 0));
    const pts = [];
    for (let x = -8; x <= 8; x += 1.2) for (let z = -8; z <= 8; z += 1.2) if (Math.hypot(x, z) < 7.9) pts.push([x, z]);
    const studs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), this.stageMat, pts.length);
    const m = new THREE.Matrix4();
    pts.forEach(([x, z], i) => studs.setMatrixAt(i, m.makeTranslation(x, 0.06, z)));
    studs.receiveShadow = true;
    s.add(studs);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0xd9c7a8, roughness: 0.9 }));
    table.rotation.x = -Math.PI / 2;
    table.position.y = -1.05;
    s.add(table);

    const M = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, ...e });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      if (Math.sin(a) > 0.35) continue; // Vorderseite frei lassen
      const r = 11 + (i % 3) * 1.6;
      const tr = P.tree(M, i % 3 === 0 ? 'round' : 'fir', 1.1 + (i % 4) * 0.15);
      tr.position.set(Math.cos(a) * r, -1, Math.sin(a) * r);
      s.add(tr);
    }
    [[-6, -6.4], [6.5, -5.8], [-7.2, 2.5]].forEach(([x, z], i) => {
      const mu = P.bigMushroom(M, 0.7 + i * 0.15, i === 1 ? 0x9b59d0 : 0xd8343b);
      mu.position.set(x, 0, z);
      s.add(mu);
    });
  }

  /* ------------------------------ Start ------------------------------ */

  async start(enc, { ambush = false } = {}) {
    this.enc = enc;
    this.ambush = ambush;
    this.round = 0;
    this.guardOwner = null;
    this.turnOrder = [];
    this.current = null;
    this.models = [];

    const gray = this.game.world.gray * (enc.boss ? 1 : 0.5);
    this.scene.background.copy(this.sky).lerp(new THREE.Color(0xa9adb5), gray);
    this.scene.fog.color.copy(this.scene.background);
    this.stageMat.color.set(0x5fae52).lerp(new THREE.Color(0x8b9188), gray * 0.8);

    this.layer = h('div.combat-layer');
    this.game.ui.root.append(this.layer);
    this.timing = new Timing(this.game, this.layer);

    const ids = this.state.party;
    this.party = ids.map((id, i) => this.makePartyMember(id, i, ids.length));
    const counts = {};
    this.enemies = enc.enemies.map((eid, i) => this.makeEnemy(eid, i, enc.enemies.length, counts));
    for (const e of this.enemies) if (counts[e.id] > 1) e.name += ' ' + String.fromCharCode(64 + e.idx);

    if (ambush) {
      for (const e of this.enemies) e.shields = Math.max(1, e.shields - 1);
      for (const p of this.party) p.energy += 1;
    }

    this.buildHud();
    this.camera.position.copy(this.camBase).add(new THREE.Vector3(0, 4, 8));
    this.tweens.to(this.camera.position, { x: this.camBase.x, y: this.camBase.y, z: this.camBase.z }, 0.9, easeOut);
    sfx.play('encounter');
    await this.banner(enc.boss ? 'BOSSKAMPF: ' + this.enemies[0].name : ambush ? 'Überraschungsangriff! Gegner verlieren ein Schild.' : 'Kampf!', enc.boss ? 'danger' : '', 1.4);

    const result = await this.loop();
    await this.finish(result);
    return result;
  }

  makePartyMember(id, i, n) {
    const c = CHARACTERS[id];
    const st = statsOf(this.state, id);
    const fig = makeFigure(c.look);
    const z = (i - (n - 1) / 2) * 2.3;
    const home = new THREE.Vector3(-3.6 - Math.abs(z) * 0.2, 0, z);
    fig.root.position.copy(home);
    fig.root.rotation.y = Math.PI / 2;
    this.scene.add(fig.root);
    this.models.push(fig.root);
    const hp = hpOf(this.state, id);
    return { side: 'party', id, name: c.name, data: c, model: fig, home, maxHp: st.maxHp, hp, atk: st.atk, mag: st.mag, def: st.def, spd: st.spd, crit: st.crit, energy: 2, alive: hp > 0, defending: false, guard: false, phase: i };
  }

  makeEnemy(eid, i, n, counts) {
    const d = ENEMIES[eid];
    counts[eid] = (counts[eid] || 0) + 1;
    const model = makeEnemyModel(d.model);
    const z = d.boss ? 0 : (i - (n - 1) / 2) * 2.6;
    const home = new THREE.Vector3(d.boss ? 4.4 : 2.8 + i * 1.5 - (n - 1) * 0.3, 0, z);
    model.root.position.copy(home);
    model.root.rotation.y = -Math.PI / 2;
    this.scene.add(model.root);
    this.models.push(model.root);
    if (!this.state.bestiary[eid]) this.state.bestiary[eid] = { weak: [], resist: [] };
    return {
      side: 'enemy', id: eid, idx: counts[eid], data: d, name: d.name, model, home,
      maxHp: d.hp, hp: d.hp, atk: d.atk, mag: d.atk, def: d.def, spd: d.spd, crit: 0.05,
      shields: d.shields, maxShields: d.shields, broken: false, stunned: false, mark: 0, alive: true,
      phase: i * 1.7 + 3,
    };
  }

  /* ------------------------------ Rundenablauf ------------------------------ */

  checkEnd() {
    if (this.enemies.every((e) => !e.alive)) return 'victory';
    if (this.party.every((p) => !p.alive)) return 'defeat';
    return null;
  }

  async loop() {
    for (;;) {
      this.round++;
      const all = [...this.party, ...this.enemies].filter((c) => c.alive);
      all.forEach((c) => (c.roll = c.spd + Math.random() * 4));
      all.sort((a, b) => b.roll - a.roll);
      if (this.round === 1 && this.ambush) all.sort((a, b) => (a.side === b.side ? 0 : a.side === 'party' ? -1 : 1));
      this.turnOrder = all;

      for (const actor of all) {
        if (!actor.alive) continue;
        const end = this.checkEnd();
        if (end) return end;
        this.current = actor;
        this.refresh();
        if (actor.side === 'party') {
          actor.defending = false;
          if (this.guardOwner === actor) {
            this.guardOwner = null;
            this.party.forEach((p) => (p.guard = false));
          }
          const r = await this.playerTurn(actor);
          if (r === 'flee') return 'flee';
        } else {
          await this.enemyTurn(actor);
        }
        this.current = null;
        this.refresh();
        const end2 = this.checkEnd();
        if (end2) return end2;
      }
    }
  }

  /* ------------------------------ Spielerzug ------------------------------ */

  async playerTurn(a) {
    for (;;) {
      const choice = await this.mainMenu(a);
      const enemiesAlive = this.enemies.filter((e) => e.alive);
      const partyAlive = this.party.filter((p) => p.alive);

      if (choice.type === 'attack') {
        const t = await this.pickTarget('enemy');
        if (!t) continue;
        await this.doAttack(a, [t], { ...a.data.basic, basic: true });
        return;
      }
      if (choice.type === 'skill') {
        const sk = choice.skill;
        let targets;
        if (sk.target === 'enemy') {
          const t = await this.pickTarget('enemy');
          if (!t) continue;
          targets = [t];
        } else if (sk.target === 'all') targets = enemiesAlive;
        else if (sk.target === 'ally') {
          const t = await this.pickTarget('ally');
          if (!t) continue;
          targets = [t];
        } else targets = partyAlive;
        a.energy -= sk.cost;
        await this.doSkill(a, sk, targets);
        return;
      }
      if (choice.type === 'combo') {
        const { combo, partner } = choice;
        let targets = enemiesAlive;
        if (combo.target === 'enemy') {
          const t = await this.pickTarget('enemy');
          if (!t) continue;
          targets = [t];
        }
        a.energy -= combo.cost;
        partner.energy -= combo.cost;
        await this.doCombo(a, partner, combo, targets);
        return;
      }
      if (choice.type === 'item') {
        const it = choice.item;
        const t = await this.pickTarget(it.target === 'dead' ? 'dead' : 'ally');
        if (!t) continue;
        await this.useItem(a, it, t);
        return;
      }
      if (choice.type === 'defend') {
        a.defending = true;
        a.energy = Math.min(MAX_ENERGY, a.energy + 2);
        this.popup(a, 'Verteidigung', 'info');
        sfx.play('shield');
        await this.tweens.wait(0.5);
        return;
      }
      if (choice.type === 'flee') {
        if (Math.random() < 0.7) {
          await this.banner('Die Gruppe flieht!', '', 0.9);
          return 'flee';
        }
        await this.banner('Flucht misslungen!', 'danger', 0.9);
        return;
      }
    }
  }

  combosFor(a) {
    return COMBOS.filter((c) => c.members.includes(a.id))
      .map((c) => {
        const pid = c.members.find((m) => m !== a.id);
        const partner = this.party.find((p) => p.id === pid);
        return { combo: c, partner };
      })
      .filter((x) => x.partner);
  }

  async mainMenu(a) {
    for (;;) {
      const combos = this.combosFor(a);
      const items = Object.entries(this.state.items).filter(([, n]) => n > 0);
      const top = await this.menu(`${a.name} ist am Zug`, [
        { label: '⚔️ Angriff', hint: `${a.data.basic.name} ${ELEMENTS[a.data.basic.element].icon} · +1 Energie`, value: 'attack' },
        { label: '✨ Fähigkeiten', hint: 'kosten Energie', value: 'skills' },
        combos.length ? { label: '🤝 Kombo', hint: 'zwei Figuren gemeinsam', value: 'combo' } : null,
        { label: '🎒 Gegenstand', hint: items.length ? '' : 'leer', value: 'item', disabled: !items.length },
        { label: '🛡️ Verteidigen', hint: 'halber Schaden · +2 Energie', value: 'defend' },
        { label: '🏃 Fliehen', hint: this.enc.boss ? 'nicht möglich' : '70 %', value: 'flee', disabled: !!this.enc.boss },
      ].filter(Boolean), { back: false });

      if (['attack', 'defend', 'flee'].includes(top)) return { type: top };
      if (top === 'skills') {
        const sk = await this.menu('Fähigkeiten', skillsOf(this.state, a.id).map((s) => ({
          label: `${s.name}${s.element ? ' ' + ELEMENTS[s.element].icon : ''}`,
          cost: s.cost,
          desc: s.desc,
          value: s,
          disabled: a.energy < s.cost,
        })));
        if (sk) return { type: 'skill', skill: sk };
      }
      if (top === 'combo') {
        const c = await this.menu('Kombos', combos.map(({ combo, partner }) => ({
          label: `${combo.name} ${combo.elements.map((e) => ELEMENTS[e].icon).join('')}`,
          cost: combo.cost,
          hint: `mit ${partner.name}`,
          desc: combo.desc + ` Kostet bei ${a.name} und ${partner.name} je ${combo.cost} Energie.`,
          value: { combo, partner },
          disabled: !partner.alive || a.energy < combo.cost || partner.energy < combo.cost,
        })));
        if (c) return { type: 'combo', ...c };
      }
      if (top === 'item') {
        const it = await this.menu('Gegenstände', items.map(([id, n]) => ({
          label: `${ITEMS[id].icon} ${ITEMS[id].name} ×${n}`,
          desc: ITEMS[id].desc,
          value: ITEMS[id],
          disabled: ITEMS[id].target === 'dead' && !this.party.some((p) => !p.alive),
        })));
        if (it) return { type: 'item', item: it };
      }
    }
  }

  /* ------------------------------ Aktionen ------------------------------ */

  async doSkill(a, sk, targets) {
    if (sk.kind === 'attack' || sk.kind === 'mark') {
      await this.doAttack(a, targets, sk);
      if (sk.kind === 'mark') {
        for (const t of targets) {
          if (!t.alive) continue;
          t.mark = 3;
          const b = this.state.bestiary[t.id];
          b.weak = [...t.data.weak];
          b.resist = [...t.data.resist];
          this.popup(t, 'Markiert! Schwächen enthüllt', 'info');
        }
        this.refresh();
        await this.tweens.wait(0.5);
      }
      return;
    }
    await this.banner(sk.name, '', 0.8);
    if (sk.kind === 'guard') {
      this.guardOwner = a;
      sfx.play('shield');
      for (const p of targets) {
        p.guard = true;
        this.popup(p, 'Schildwall', 'info');
        this.bubble(p.model.root.position, 0x7fb6ff);
      }
    } else if (sk.kind === 'heal') {
      sfx.play('heal');
      await this.hop(a);
      for (const p of targets) {
        const amount = Math.round(a[sk.stat] * sk.power + 18);
        p.hp = Math.min(p.maxHp, p.hp + amount);
        this.popup(p, '+' + amount, 'heal');
        this.bubble(p.model.root.position, 0x8dff9a);
      }
    }
    this.refresh();
    await this.tweens.wait(0.6);
  }

  async doAttack(a, targets, sk) {
    const elements = sk.elements || [sk.element];
    const melee = !!sk.melee;
    const single = targets.length === 1 && sk.target !== 'all';
    if (!sk.basic) this.banner(sk.name, '', 1.0);
    a.model.lockArms = true;

    if (melee) {
      const dest = single ? targets[0].model.root.position.clone().add(new THREE.Vector3(-1.4 * (targets[0].data.boss ? 1.8 : 1), 0, 0)) : new THREE.Vector3(0.6, 0, 0);
      await this.moveTo(a, dest, 0.35);
    }
    // Ausholen
    this.tweens.to(a.model.armR.rotation, { x: -2.6 }, 0.2);
    const q = await this.timing.attackBar({ speed: sk.speed || 1 });
    // Zuschlagen / Zaubern
    this.tweens.to(a.model.armR.rotation, { x: 0.4 }, 0.12).then(() => this.tweens.to(a.model.armR.rotation, { x: 0 }, 0.25));
    if (!melee) {
      const from = a.model.root.position.clone().add(new THREE.Vector3(0.5, 1.3, 0));
      await Promise.all(targets.map((t) => this.projectile(from, t.model.root.position.clone().add(new THREE.Vector3(0, (t.model.height || 1.5) * 0.55, 0)), elements[0])));
    } else {
      await this.tweens.wait(0.1);
    }
    if (EL_SOUND[elements[0]]) sfx.play(EL_SOUND[elements[0]]);
    await this.hitTargets(a, targets, { ...sk, elements }, q);
    if (q === 'perfekt' || sk.basic) a.energy = Math.min(MAX_ENERGY, a.energy + (sk.basic ? 1 : 0) + (q === 'perfekt' ? 1 : 0));
    if (melee) await this.moveTo(a, a.home, 0.35);
    a.model.lockArms = false;
    this.refresh();
  }

  async doCombo(a, partner, combo, targets) {
    await this.banner(`Kombo: ${combo.name}!`, 'combo', 0.9);
    await Promise.all([this.hop(a), this.hop(partner)]);
    const q = await this.timing.attackBar({ speed: 1.15 });
    const stat = (c) => Math.max(c.atk, c.mag);
    const virtual = { side: 'party', atk: (stat(a) + stat(partner)) / 2 * 1.1, crit: 0.1 };
    const centre = new THREE.Vector3(0.6, 1.4, 0);
    await Promise.all(targets.map((t) => this.projectile(a.model.root.position.clone().add(new THREE.Vector3(0.5, 1.3, 0)), t.model.root.position.clone().add(new THREE.Vector3(0, 1, 0)), combo.elements[0])));
    await Promise.all(targets.map((t) => this.projectile(partner.model.root.position.clone().add(new THREE.Vector3(0.5, 1.3, 0)), t.model.root.position.clone().add(new THREE.Vector3(0, 1, 0)), combo.elements[1])));
    this.bubble(centre, EL_COLOR[combo.elements[0]]);
    combo.elements.forEach((e) => EL_SOUND[e] && sfx.play(EL_SOUND[e]));
    await this.hitTargets(virtual, targets, { stat: 'atk', power: combo.power, elements: combo.elements, crit: combo.crit, shieldDmg: combo.shieldDmg, stun: combo.stun }, q);
    this.refresh();
  }

  async useItem(a, it, t) {
    this.state.items[it.id]--;
    await this.banner(`${a.name} benutzt ${it.name}`, '', 0.7);
    sfx.play('heal');
    if (it.heal) {
      t.hp = Math.min(t.maxHp, t.hp + it.heal);
      this.popup(t, '+' + it.heal, 'heal');
    }
    if (it.energy) {
      t.energy = Math.min(MAX_ENERGY, t.energy + it.energy);
      this.popup(t, `+${it.energy} Energie`, 'info');
    }
    if (it.revive) {
      t.alive = true;
      t.hp = Math.round(t.maxHp * it.revive);
      this.tweens.to(t.model.body.rotation, { x: 0 }, 0.4);
      this.popup(t, 'Wiederbelebt!', 'heal');
    }
    this.bubble(t.model.root.position, 0x8dff9a);
    this.refresh();
    await this.tweens.wait(0.5);
  }

  calcDamage(a, t, { stat = 'atk', power = 1, elements = [], crit = false, mult = 1 }) {
    let dmg = a[stat] * power * mult * rand(0.92, 1.08) - t.def * 0.5;
    dmg = Math.max(1, dmg);
    const weak = elements.some((e) => t.data.weak?.includes(e));
    const resisted = !weak && elements.length > 0 && elements.every((e) => t.data.resist?.includes(e));
    if (weak) dmg *= 1.3;
    if (resisted) dmg *= 0.5;
    if (t.broken) dmg *= 1.5;
    if (t.mark > 0) dmg *= 1.3;
    const isCrit = crit || Math.random() < (a.crit || 0);
    if (isCrit) dmg *= 1.5;
    return { dmg: Math.round(dmg), weak, resisted, crit: isCrit };
  }

  async hitTargets(a, targets, sk, q) {
    const mult = q === 'perfekt' ? 1.5 : q === 'gut' ? 1 : 0.6;
    for (const t of targets) {
      if (!t.alive) continue;
      const r = this.calcDamage(a, t, { stat: sk.stat, power: sk.power, elements: sk.elements, crit: sk.crit, mult });
      t.hp = Math.max(0, t.hp - r.dmg);
      this.popup(t, String(r.dmg), r.crit ? 'crit' : 'dmg');
      if (r.weak) this.popup(t, 'SCHWÄCHE!', 'weak', 0.25);
      if (r.resisted) this.popup(t, 'resistent', 'info', 0.25);
      sfx.play(r.crit ? 'crit' : 'hit');
      this.knockback(t);
      this.bubble(t.model.root.position.clone().add(new THREE.Vector3(0, 1, 0)), EL_COLOR[sk.elements[0]] ?? 0xffffff, 0.6);

      const b = this.state.bestiary[t.id];
      if (b) {
        for (const e of sk.elements) {
          if (t.data.weak.includes(e) && !b.weak.includes(e)) b.weak.push(e);
          if (t.data.resist.includes(e) && !b.resist.includes(e)) b.resist.push(e);
        }
      }
      if (t.side === 'enemy' && !t.broken && t.hp > 0) {
        const loss = (sk.shieldDmg || 0) + (r.weak ? 1 : 0);
        if (loss > 0) {
          t.shields = Math.max(0, t.shields - loss);
          sfx.play('shield');
          if (t.shields === 0) this.breakEnemy(t);
        }
      }
      if (sk.stun && t.hp > 0) {
        t.stunned = true;
        this.popup(t, 'Betäubt!', 'info', 0.4);
      }
      if (t.hp <= 0) this.kill(t);
    }
    this.refresh();
    await this.tweens.wait(0.45);
  }

  breakEnemy(t) {
    t.broken = true;
    t.stunned = true;
    if (t.charging) {
      t.charging = false;
      this.tweens.to(t.model.root.scale, { x: 1, y: 1, z: 1 }, 0.3);
      this.popup(t, 'Aufladung unterbrochen!', 'weak', 0.5);
    }
    sfx.play('break');
    this.popup(t, 'GEBROCHEN!', 'break', 0.15);
    this.tweens.to(t.model.root.rotation, { z: -0.25 }, 0.2);
  }

  kill(t) {
    t.alive = false;
    t.hp = 0;
    if (t.side === 'enemy') {
      if (t.label) t.label.remove();
      this.tweens.wait(0.25).then(() => {
        this.burstBricks(t.model.root.position);
        return this.tweens.to(t.model.root.scale, { x: 0.01, y: 0.01, z: 0.01 }, 0.35);
      }).then(() => (t.model.root.visible = false));
    } else {
      this.popup(t, 'K.O.', 'dmg', 0.3);
      this.tweens.to(t.model.body.rotation, { x: -Math.PI / 2 }, 0.4);
    }
  }

  /* ------------------------------ Gegnerzug ------------------------------ */

  async enemyTurn(e) {
    if (e.stunned) {
      e.stunned = false;
      this.popup(e, 'setzt aus', 'info');
      await this.tweens.wait(0.8);
      if (e.broken) {
        e.broken = false;
        e.shields = e.maxShields;
        this.tweens.to(e.model.root.rotation, { z: 0 }, 0.2);
        this.popup(e, 'Schilde erneuert', 'info');
        sfx.play('shield');
      }
      if (e.mark > 0) e.mark--;
      this.refresh();
      await this.tweens.wait(0.4);
      return;
    }
    if (e.data.boss && !e.enraged && e.hp < e.maxHp * 0.5) {
      e.enraged = true;
      e.shields = e.maxShields;
      e.spd += 4;
      sfx.play('charge');
      await this.banner(`${e.name} wird wütend! Seine Schilde wachsen nach.`, 'danger', 1.6);
      this.refresh();
    }
    const act = chooseEnemyAction(e, this.party);
    if (act.type === 'charge') {
      e.charging = true;
      sfx.play('charge');
      this.tweens.to(e.model.root.scale, { x: 1.12, y: 1.12, z: 1.12 }, 0.6);
      await this.banner(`${e.name} holt tief Luft … Brich seine Schilde, bevor er zustampft!`, 'danger', 2.0);
    } else {
      if (act.attack.special) this.tweens.to(e.model.root.scale, { x: 1, y: 1, z: 1 }, 0.2);
      await this.enemyAttack(e, act.attack, act.targets);
    }
    if (e.mark > 0) e.mark--;
    this.refresh();
  }

  async enemyAttack(e, atk, targets) {
    const single = atk.target !== 'all';
    const t0 = targets[0];
    await this.banner(`${e.name}: ${atk.name}${single ? ' → ' + t0.name : ' → alle'}`, atk.special ? 'danger' : 'enemy', 0.7);
    const reach = e.data.boss ? 2.6 : 1.4;
    if (atk.melee) await this.moveTo(e, single ? t0.home.clone().add(new THREE.Vector3(reach, 0, 0)) : new THREE.Vector3(e.data.boss ? 1.2 : 0.2, 0, 0), 0.4);

    const centre = new THREE.Vector3(-3.7, 0, 0);
    const posFn = () => this.screenPos(single ? t0.model.root.position : centre, 1.0);
    const easyScale = this.state.settings.easy ? 1.15 : 1;
    let allParried = true;
    for (const windup of atk.hits) {
      const p = this.timing.defend(posFn, windup);
      this.tweens.wait(Math.max(0, windup * easyScale - 0.16)).then(() => {
        if (atk.melee) this.lunge(e);
        else this.projectile(e.model.root.position.clone().add(new THREE.Vector3(-0.5, 1.2, 0)), (single ? t0.model.root.position : centre).clone().add(new THREE.Vector3(0, 1, 0)), 'blitz', 0.16);
      });
      const res = await p;
      for (const t of targets) if (t.alive) this.applyEnemyHit(e, t, atk, res);
      if (res !== 'parry') allParried = false;
      this.refresh();
      if (this.party.every((pp) => !pp.alive)) break;
      await this.tweens.wait(0.12);
    }
    const counterer = single ? (t0.alive ? t0 : null) : this.party.find((pp) => pp.alive);
    if (allParried && counterer && e.alive) {
      await this.tweens.wait(0.2);
      await this.counter(counterer, e);
    }
    if (e.alive) await this.moveTo(e, e.home, 0.4);
  }

  applyEnemyHit(e, t, atk, res) {
    const mult = { parry: 0, dodge: 0, block: 0.5, hit: 1 }[res];
    if (mult === 0) {
      if (res === 'parry') {
        sfx.play('parry');
        this.popup(t, 'PARADE!', 'good');
        t.energy = Math.min(MAX_ENERGY, t.energy + 1);
        this.state.stats.parries++;
        this.bubble(t.model.root.position.clone().add(new THREE.Vector3(0.3, 1, 0)), 0xffe14a, 0.5);
      } else {
        sfx.play('dodge');
        this.popup(t, 'Ausgewichen', 'good');
        const z = t.model.root.position.z;
        this.tweens.to(t.model.root.position, { z: z + 0.6 }, 0.1).then(() => this.tweens.to(t.model.root.position, { z }, 0.25));
      }
      return;
    }
    let dmg = e.atk * atk.power * rand(0.9, 1.1) - t.def * 0.5;
    dmg = Math.max(1, dmg);
    if (this.state.settings.easy) dmg *= 0.75;
    if (t.defending) dmg *= 0.5;
    if (t.guard) dmg *= 0.6;
    dmg = Math.max(1, Math.round(dmg * mult));
    t.hp = Math.max(0, t.hp - dmg);
    sfx.play(res === 'block' ? 'block' : 'hurt');
    this.popup(t, String(dmg), res === 'block' ? 'blocked' : 'hurt');
    this.knockback(t);
    if (t.hp <= 0) this.kill(t);
  }

  async counter(p, e) {
    this.popup(p, 'KONTER!', 'good');
    const basic = p.data.basic;
    p.model.lockArms = true;
    if (basic.melee) await this.moveTo(p, e.model.root.position.clone().add(new THREE.Vector3(-1.4 * (e.data.boss ? 1.8 : 1), 0, 0)), 0.25);
    this.tweens.to(p.model.armR.rotation, { x: -2.4 }, 0.1).then(() => this.tweens.to(p.model.armR.rotation, { x: 0 }, 0.2));
    if (!basic.melee) await this.projectile(p.model.root.position.clone().add(new THREE.Vector3(0.5, 1.3, 0)), e.model.root.position.clone().add(new THREE.Vector3(0, 1, 0)), basic.element);
    await this.hitTargets(p, [e], { ...basic, elements: [basic.element], power: 1.3 }, 'gut');
    if (basic.melee) await this.moveTo(p, p.home, 0.3);
    p.model.lockArms = false;
  }

  /* ------------------------------ Ende ------------------------------ */

  async finish(result) {
    this.clearInput();
    const s = this.state;
    for (const p of this.party) s.members[p.id].hp = p.alive ? p.hp : 1;
    s.stats.battles++;

    if (result === 'victory') {
      sfx.play('victory');
      const xp = this.enemies.reduce((n, e) => n + e.data.xp, 0);
      const coins = this.enemies.reduce((n, e) => n + randInt(...e.data.coins), 0);
      s.coins += coins;
      const lines = [`⭐ ${xp} Erfahrung`, `🪙 ${coins} Taler`];
      for (const e of this.enemies) {
        s.stats.kills[e.id] = (s.stats.kills[e.id] || 0) + 1;
        for (const [item, chance] of Object.entries(e.data.drop || {})) {
          if (Math.random() >= chance) continue;
          if (item === 'kristall') {
            s.crystals++;
            s.stats.crystalsFound++;
            lines.push('💎 Farbkristall');
          } else {
            s.items[item] = (s.items[item] || 0) + 1;
            lines.push(`${ITEMS[item].icon} ${ITEMS[item].name}`);
          }
        }
      }
      for (const id of s.party) {
        const before = s.members[id].lvl;
        const g = addXp(s, id, xp);
        if (g) {
          const after = s.members[id].lvl;
          lines.push(`🎉 ${CHARACTERS[id].name} erreicht Level ${after}!`);
          CHARACTERS[id].skills.filter((k) => k.lvl > before && k.lvl <= after).forEach((k) => lines.push(`✨ Neue Fähigkeit: ${k.name}`));
          sfx.play('levelup');
        }
      }
      await this.panel('Sieg!', lines);
    } else if (result === 'defeat') {
      sfx.play('defeat');
      await this.panel('Die Expedition muss sich zurückziehen …', ['Die Gruppe erwacht im Lager am Dorfrand.', 'Tipp: Parieren mit LEERTASTE, wenn der Ring den Kreis berührt.']);
    }
    this.layer.remove();
    for (const m of this.models) this.scene.remove(m);
    this.models = [];
  }

  /* ------------------------------ Darstellung ------------------------------ */

  buildHud() {
    this.hud = {
      order: h('div.cb-order'),
      party: h('div.cb-party'),
      menu: h('div.cb-menu'),
      banner: h('div.cb-banner'),
      help: h('div.cb-help', {}, 'Angriff: LEERTASTE im goldenen Feld · Verteidigung: LEERTASTE = Parieren, UMSCHALT = Ausweichen'),
    };
    this.layer.append(this.hud.order, this.hud.party, this.hud.menu, this.hud.banner, this.hud.help);
    for (const e of this.enemies) {
      e.label = h('div.cb-enemy');
      this.layer.append(e.label);
    }
    this.refresh();
  }

  refresh() {
    if (!this.hud) return;
    this.hud.order.replaceChildren(
      h('span.cb-order-title', {}, `Runde ${this.round}`),
      ...this.turnOrder.filter((c) => c.alive).map((c) => h('span.cb-order-item' + (c === this.current ? '.current' : '') + (c.side === 'enemy' ? '.enemy' : ''), {}, c.name)),
    );
    this.hud.party.replaceChildren(...this.party.map((p) => {
      const pips = h('div.pips', {}, ...Array.from({ length: MAX_ENERGY }, (_, i) => h('span.pip' + (i < p.energy ? '.on' : ''))));
      const status = [p.defending && '🛡️', p.guard && '🧱', !p.alive && '💤'].filter(Boolean).join(' ');
      return h('div.cb-member' + (p === this.current ? '.current' : '') + (!p.alive ? '.ko' : ''), { style: { '--c': p.data.color } },
        h('div.cb-name', {}, `${p.data.emoji} ${p.name}`, h('span.cb-status', {}, status)),
        h('div.cb-hp', {}, bar(p.hp, p.maxHp, 'hp'), h('span', {}, `${p.hp}/${p.maxHp}`)),
        pips);
    }));
    for (const e of this.enemies) {
      if (!e.alive || !e.label) continue;
      const b = this.state.bestiary[e.id];
      const weak = e.data.weak.map((el) => (b.weak.includes(el) ? h('span.weak', {}, ELEMENTS[el].icon) : h('span.unknown', {}, '?')));
      const res = b.resist.map((el) => h('span.resist', { title: 'resistent' }, ELEMENTS[el].icon));
      const shields = e.broken ? h('span.broken', {}, 'GEBROCHEN') : h('span.shields', {}, ...Array.from({ length: e.shields }, () => h('span.shield', {}, '🛡')));
      const flags = [e.charging && h('span.flag.danger', {}, 'LÄDT AUF!'), e.mark > 0 && h('span.flag', {}, `markiert ${e.mark}`), e.stunned && !e.broken && h('span.flag', {}, 'betäubt')].filter(Boolean);
      e.label.replaceChildren(
        h('div.cb-ename', {}, e.name),
        bar(e.hp, e.maxHp, 'ehp'),
        h('div.cb-erow', {}, shields, ...flags),
        h('div.cb-erow', {}, h('span.lbl', {}, 'Schwäche'), ...weak, res.length ? h('span.lbl', {}, ' ½') : null, ...res),
      );
    }
  }

  screenPos(v3, yOff = 0) {
    const v = v3.clone();
    v.y += yOff;
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  banner(text, cls = '', dur = 1.2) {
    const b = this.hud.banner;
    b.className = 'cb-banner show ' + cls;
    b.textContent = text;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('show'), dur * 1000 + 400);
    return this.tweens.wait(dur * 0.6);
  }

  popup(c, text, cls = 'dmg', delay = 0) {
    const show = () => {
      const p = this.screenPos(c.model.root.position, (c.model.height || 1.8) + 0.2);
      const el = h('div.popup.' + cls, { style: { left: p.x + rand(-20, 20) + 'px', top: p.y + 'px' } }, text);
      this.layer.append(el);
      setTimeout(() => el.remove(), 1300);
    };
    if (delay) setTimeout(show, delay * 1000);
    else show();
  }

  async moveTo(c, dest, dur) {
    const from = c.model.root.position.clone();
    c.moving = true;
    await this.tweens.run(dur, (k) => {
      c.model.root.position.lerpVectors(from, dest, k);
      c.model.root.position.y = Math.sin(k * Math.PI) * 0.4;
    });
    c.moving = false;
  }

  async hop(c) {
    c.hopping = true;
    await this.tweens.run(0.35, (k) => (c.model.root.position.y = Math.sin(k * Math.PI) * 0.8));
    c.hopping = false;
  }

  lunge(e) {
    const x = e.model.root.position.x;
    this.tweens.to(e.model.root.position, { x: x - 0.7 }, 0.12).then(() => this.tweens.to(e.model.root.position, { x }, 0.25));
  }

  knockback(t) {
    const r = t.model.root;
    const dir = t.side === 'enemy' ? 1 : -1;
    const x = r.position.x;
    this.tweens.to(r.position, { x: x + dir * 0.35 }, 0.08).then(() => this.tweens.to(r.position, { x }, 0.25));
    const sy = r.scale.y;
    this.tweens.run(0.25, (k) => (r.scale.y = sy * (1 - Math.sin(k * Math.PI) * 0.15)));
  }

  async projectile(from, to, element = 'blitz', dur = 0.32) {
    const color = EL_COLOR[element] ?? 0xffffff;
    const geo = element === 'pfeil' ? new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6) : new THREE.SphereGeometry(0.2, 12, 10);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
    if (element === 'pfeil') m.rotation.z = Math.PI / 2;
    this.scene.add(m);
    await this.tweens.run(dur, (k) => {
      m.position.lerpVectors(from, to, k);
      m.position.y += Math.sin(k * Math.PI) * (element === 'pfeil' ? 0.3 : 0.7);
    }, (k) => k);
    this.scene.remove(m);
    geo.dispose();
    this.bubble(to, color, 0.5);
  }

  bubble(pos, color, size = 1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5 * size, 16, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false }));
    m.position.copy(pos);
    if (m.position.y < 0.5) m.position.y += 1;
    this.scene.add(m);
    this.tweens.run(0.35, (k) => {
      m.scale.setScalar(1 + k * 1.5);
      m.material.opacity = 0.6 * (1 - k);
    }).then(() => {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    });
  }

  burstBricks(pos) {
    const colors = [0xd8343b, 0xffd23f, 0x3f6fc4, 0x4caf50, 0xffffff];
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), new THREE.MeshStandardMaterial({ color: colors[i % colors.length] }));
      b.position.copy(pos).add(new THREE.Vector3(0, 0.8, 0));
      const v = new THREE.Vector3(rand(-3, 3), rand(3, 6), rand(-3, 3));
      this.scene.add(b);
      this.tweens.run(0.9, (k) => {
        b.position.x = pos.x + v.x * k * 0.9;
        b.position.z = pos.z + v.z * k * 0.9;
        b.position.y = Math.max(0.06, 0.8 + v.y * k - 9 * k * k);
        b.rotation.x = k * 8;
      }, (k) => k).then(() => this.scene.remove(b));
    }
  }

  /* ------------------------------ Menü / Zielwahl ------------------------------ */

  /** Zeigt ein Menü. Gibt den gewählten Wert oder null (zurück) zurück. */
  menu(title, entries, { back = true } = {}) {
    return new Promise((resolve) => {
      let sel = entries.findIndex((e) => !e.disabled);
      const desc = h('div.cb-desc');
      const buttons = entries.map((e, i) => h('button.cb-btn' + (e.disabled ? '.disabled' : ''), {
        onclick: () => !e.disabled && done(e.value),
        onmouseenter: () => { sel = i; draw(); },
      }, h('span.k', {}, String(i + 1)), h('span.l', {}, e.label), e.cost !== undefined ? h('span.cost', {}, `${e.cost} ⚡`) : null, e.hint ? h('span.hint', {}, e.hint) : null));
      const backBtn = back ? h('button.cb-btn.back', { onclick: () => done(null) }, '← Zurück (Esc)') : null;
      const draw = () => {
        buttons.forEach((b, i) => b.classList.toggle('sel', i === sel));
        desc.textContent = entries[sel]?.desc || '';
      };
      const done = (v) => {
        this.input = null;
        sfx.play(v === null ? 'back' : 'select');
        this.hud.menu.replaceChildren();
        resolve(v);
      };
      this.hud.menu.replaceChildren(...[h('div.cb-title', {}, title), ...buttons, backBtn, desc].filter(Boolean));
      draw();
      this.input = {
        update: (inp) => {
          const n = entries.length;
          if (sel < 0) {
            if (back && inp.wasPressed(...BACK_KEYS)) return done(null);
            return;
          }
          if (inp.wasPressed('ArrowDown', 'KeyS')) { do sel = (sel + 1) % n; while (entries[sel].disabled); draw(); sfx.play('tick'); }
          if (inp.wasPressed('ArrowUp', 'KeyW')) { do sel = (sel - 1 + n) % n; while (entries[sel].disabled); draw(); sfx.play('tick'); }
          for (let i = 0; i < Math.min(9, n); i++) if (inp.wasPressed('Digit' + (i + 1)) && !entries[i].disabled) return done(entries[i].value);
          if (inp.wasPressed(...CONFIRM_KEYS) && sel >= 0 && !entries[sel].disabled) return done(entries[sel].value);
          if (back && inp.wasPressed(...BACK_KEYS)) return done(null);
        },
      };
    });
  }

  /** Zielwahl per Klick oder Pfeiltasten. kind: enemy | ally | dead */
  pickTarget(kind) {
    const list = kind === 'enemy' ? this.enemies.filter((e) => e.alive) : kind === 'ally' ? this.party.filter((p) => p.alive) : this.party.filter((p) => !p.alive);
    if (!list.length) return Promise.resolve(null);
    return new Promise((resolve) => {
      let sel = 0;
      const markers = list.map((c, i) => {
        const m = h('div.target-marker', { onclick: () => done(c), onmouseenter: () => { sel = i; draw(); } }, '▲');
        this.layer.append(m);
        return m;
      });
      this.hud.menu.replaceChildren(h('div.cb-title', {}, 'Ziel wählen'), h('div.cb-desc', {}, '←/→ wählen · Enter bestätigen · Klick auf ▲ · Esc zurück'), h('button.cb-btn.back', { onclick: () => done(null) }, '← Zurück (Esc)'));
      const draw = () => {
        markers.forEach((m, i) => m.classList.toggle('sel', i === sel));
        list.forEach((c, i) => c.label?.classList.toggle('targeted', i === sel));
      };
      const done = (v) => {
        this.input = null;
        markers.forEach((m) => m.remove());
        list.forEach((c) => c.label?.classList.remove('targeted'));
        this.hud.menu.replaceChildren();
        sfx.play(v ? 'select' : 'back');
        resolve(v);
      };
      draw();
      this.input = {
        update: (inp) => {
          list.forEach((c, i) => {
            const p = this.screenPos(c.model.root.position, -0.1);
            markers[i].style.left = p.x + 'px';
            markers[i].style.top = p.y + 'px';
          });
          if (inp.wasPressed('ArrowRight', 'ArrowDown', 'KeyD', 'KeyS')) { sel = (sel + 1) % list.length; draw(); sfx.play('tick'); }
          if (inp.wasPressed('ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW')) { sel = (sel - 1 + list.length) % list.length; draw(); sfx.play('tick'); }
          if (inp.wasPressed(...CONFIRM_KEYS)) return done(list[sel]);
          if (inp.wasPressed(...BACK_KEYS)) return done(null);
        },
      };
    });
  }

  panel(title, lines) {
    return new Promise((resolve) => {
      const done = () => {
        this.input = null;
        el.remove();
        resolve();
      };
      const el = h('div.cb-result', {},
        h('h2', {}, title),
        h('ul', {}, ...lines.map((l) => h('li', {}, l))),
        h('button.btn', { onclick: done }, 'Weiter (Enter)'));
      this.layer.append(el);
      let armed = 0;
      this.input = { update: (inp) => { armed += 1; if (armed > 20 && inp.wasPressed(...CONFIRM_KEYS)) done(); } };
    });
  }

  clearInput() {
    this.input = null;
  }

  /* ------------------------------ Schleife ------------------------------ */

  update(dt) {
    this.t += dt;
    const inp = this.game.input;
    this.timing?.update();
    this.input?.update(inp);

    const all = [...(this.party || []), ...(this.enemies || [])];
    for (const c of all) {
      if (!c.alive && c.side === 'party') continue;
      animateModel(c.model, this.t + c.phase, c.moving ? 1 : 0);
    }
    // Die Figur am Zug wippt leicht
    for (const p of this.party || []) {
      if (!p.alive || p.moving || p.hopping) continue;
      p.model.root.position.y = p === this.current ? Math.abs(Math.sin(this.t * 4)) * 0.12 : 0;
    }
    for (const e of this.enemies || []) {
      if (!e.alive || !e.label) continue;
      const p = this.screenPos(e.model.root.position, (e.model.height || 1.6) + 0.3);
      e.label.style.left = p.x + 'px';
      e.label.style.top = p.y + 'px';
    }
    // sanftes Kamerawiegen
    const cam = this.camera;
    cam.lookAt(this.camLook.x + Math.sin(this.t * 0.3) * 0.2, this.camLook.y, this.camLook.z);
  }

  resize(w, h2) {
    this.camera.aspect = w / h2;
    this.camera.updateProjectionMatrix();
  }
}
