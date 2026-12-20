import * as THREE from 'three';
import { Input } from './Input.js';
import { Tweens } from './Tween.js';
import { sfx, setAudioPrefs } from './Audio.js';
import { music } from './Music.js';
import { themeForArea } from '../data/musik.js';
import { speech } from './Speech.js';
import { World } from '../world/World.js';
import { Explorer } from '../world/Explorer.js';
import { gebiet, gebietOf } from '../data/gebiete.js';
import { Combat } from '../combat/Combat.js';
import { UI } from '../ui/UI.js';
import { QUESTS } from '../data/quests.js';
import { ITEMS } from '../data/items.js';
import { newState, loadGame, saveGame, hasSave, START_POS } from '../state/Save.js';
import { joinParty, healParty } from '../characters/Party.js';

/**
 * Zustandsmaschine des Spiels.
 * title → explore ⇄ (dialog | menu | combat | transition)
 */
export class Game {
  constructor(container, uiRoot) {
    const r = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    container.append(r.domElement);
    this.renderer = r;

    this.input = new Input(r.domElement);
    this.tweens = new Tweens();
    this.ui = new UI(this, uiRoot);
    this.state = newState();
    this.mode = 'title';
    this.clock = new THREE.Clock();
    this.saveTimer = 0;

    // Schwarzblende für den Gebietswechsel
    this.fadeEl = document.createElement('div');
    Object.assign(this.fadeEl.style, {
      position: 'fixed', inset: '0', background: '#000', opacity: '0',
      transition: 'opacity 0.25s', pointerEvents: 'none', zIndex: '50',
    });
    document.body.append(this.fadeEl);
    this.areaBusy = false;

    this.setArea(gebietOf(this.state), this.state.pos);
    this.combat = new Combat(this);

    // ESC gibt die gefangene Maus frei; dann öffnet sich das Pausenmenü
    this.input.onLockLost = () => {
      if (this.mode === 'explore') this.openMenu(() => this.ui.pause());
    };

    addEventListener('resize', () => this.resize());
    addEventListener('pointerdown', () => sfx.unlock(), { once: true });
    addEventListener('keydown', () => sfx.unlock(), { once: true });

    this.ui.title({
      hasSave: hasSave(),
      onNew: (easy) => this.begin(newState(), easy),
      onContinue: () => this.begin(loadGame() ?? newState()),
    });
    r.setAnimationLoop(() => this.frame());
  }

  /**
   * Baut Welt und Erkundung für ein Gebiet neu auf und setzt die Figur bei `pos` ab.
   * Gibt die alte Welt frei, damit beim Wechseln kein Speicher übrig bleibt.
   */
  setArea(id, pos) {
    this.world?.dispose();
    this.state.area = id;
    if (pos) this.state.pos = { x: pos.x, z: pos.z };
    this.world = new World(gebiet(id));
    this.explorer = new Explorer(this);
    this.world.applyState(this.state);
    this.explorer.applyState();
  }

  /** Wechselt das Gebiet mit kurzer Schwarzblende. Während des Wechsels keine weitere Umschaltung. */
  changeArea(id, pos) {
    if (this.areaBusy) return;
    this.areaBusy = true;
    this.fadeEl.style.opacity = '1';
    setTimeout(() => {
      this.setArea(id, pos);
      music.play(themeForArea(id));
      this.save();
      setTimeout(() => {
        this.fadeEl.style.opacity = '0';
        this.areaBusy = false;
      }, 80);
    }, 260);
  }

  /** Übernimmt die Ton-Einstellungen sofort; mit save speichert der Spielstand sie. */
  applyAudio(save = true) {
    setAudioPrefs(this.state.settings.audio);
    music.sync();
    if (save) this.save();
  }

  begin(state, easy) {
    sfx.unlock();
    this.state = state;
    if (easy !== undefined) state.settings.easy = easy;
    setAudioPrefs(state.settings.audio);
    this.setArea(gebietOf(state), state.pos);
    music.play(themeForArea(state.area));
    this.mode = 'explore';
    this.ui.showHud(true);
    this.afterChange();
    if (!state.flags.introShown) {
      state.flags.introShown = true;
      this.runDialog([
        ['System', 'Willkommen im Grenzdorf! Du bist Konrad, Ritter und Anführer der 23. Expedition.'],
        ['System', 'Sprich mit Bürgermeisterin Hilde am Brunnen (E). Mit F zerschlägst du Kisten, mit Tab wechselst du später die Figur.'],
      ]);
    }
  }

  /* ------------------------------ Schleife ------------------------------ */

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    this.tweens.update(dt);
    const inp = this.input;

    // Maus nur in der Erkundung fangen – in Dialogen, Menüs und Kämpfen ist sie frei
    inp.lockAllowed = this.mode === 'explore';
    if (!inp.lockAllowed) inp.releaseLock();

    switch (this.mode) {
      case 'title': {
        const cam = this.explorer.camera;
        cam.position.set(Math.sin(t * 0.08) * 26, 14, 44 + Math.cos(t * 0.08) * 26);
        cam.lookAt(0, 0, 40);
        this.world.followSun(0, 40);
        this.world.update(t, dt);
        break;
      }
      case 'explore':
        this.explorer.update(dt);
        // Übergang zum anderen Gebiet (Lücke im Dorfzaun)
        {
          const gate = this.world.area.gate;
          if (!this.areaBusy && gate.test(this.explorer.pos.x, this.explorer.pos.z)) this.changeArea(gate.to, gate.spawn);
        }
        this.world.update(t, dt);
        this.state.playTime += dt;
        this.saveTimer += dt;
        if (this.saveTimer > 20) this.save();
        if (inp.wasPressed('KeyJ')) this.openMenu(() => this.ui.journal());
        else if (inp.wasPressed('KeyI')) this.openMenu(() => this.ui.partyMenu());
        else if (inp.wasPressed('Escape')) this.openMenu(() => this.ui.pause());
        if (inp.wasPressed('KeyM')) {
          const m = sfx.toggleMute();
          if (m) speech.stop();
          this.ui.toast(m ? 'Ton aus' : 'Ton an');
        }
        break;
      case 'dialog':
      case 'menu':
        this.explorer.updateModels(false);
        this.explorer.updateCamera();
        this.world.update(t, dt);
        this.explorer.updateParticles(dt);
        this.ui.update(inp);
        break;
      case 'combat':
        this.combat.update(dt);
        break;
    }

    const inCombat = this.mode === 'combat' || (this.mode === 'transition' && this.renderCombat);
    if (inCombat) this.renderer.render(this.combat.scene, this.combat.camera);
    else this.renderer.render(this.world.scene, this.explorer.camera);
    inp.endFrame();
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    this.explorer.resize(innerWidth, innerHeight);
    this.combat.resize(innerWidth, innerHeight);
  }

  /* ------------------------------ Hilfen ------------------------------ */

  save(manual = false) {
    this.saveTimer = 0;
    const ok = saveGame(this.state);
    if (manual) this.ui.toast(ok ? 'Gespeichert ✔' : 'Speichern nicht möglich');
  }

  /** Nach jeder Zustandsänderung: Quests prüfen, HUD aktualisieren, speichern. */
  afterChange() {
    this.checkQuests();
    this.ui.refresh();
    this.save();
  }

  checkQuests() {
    const s = this.state;
    for (const q of QUESTS) {
      if (s.quests[q.id] === 'done' || !q.visible(s) || !q.done(s)) continue;
      s.quests[q.id] = 'done';
      const r = q.reward || {};
      const parts = [];
      if (r.coins) { s.coins += r.coins; parts.push(`${r.coins} 🪙`); }
      for (const [id, n] of Object.entries(r.items || {})) {
        s.items[id] = (s.items[id] || 0) + n;
        parts.push(`${n}× ${ITEMS[id].icon} ${ITEMS[id].name}`);
      }
      sfx.play('chest');
      this.ui.toast(`✔ Quest erledigt: ${q.title}${parts.length ? ' – ' + parts.join(', ') : ''}`, 'quest');
    }
  }

  async openMenu(fn) {
    this.mode = 'menu';
    this.ui.prompt(null);
    await fn();
    this.mode = 'explore';
    this.ui.refresh();
  }

  async runDialog(lines) {
    const prev = this.mode;
    this.mode = 'dialog';
    this.ui.prompt(null);
    await this.ui.dialog(lines);
    this.mode = prev === 'dialog' ? 'explore' : prev;
  }

  /* ------------------------------ Interaktionen ------------------------------ */

  async talkTo(npc) {
    this.mode = 'dialog';
    this.ui.prompt(null);
    const { lines, action } = npc.talk(this.state);
    await this.ui.dialog(lines);
    const s = this.state;
    if (action === 'talkedHilde') s.flags.talkedHilde = true;
    if (action === 'fritzTip') s.flags.fritzTip = (s.flags.fritzTip || 0) + 1;
    if (action === 'shop') { this.mode = 'menu'; await this.ui.shop(); }
    if (action === 'smith') { this.mode = 'menu'; await this.ui.smith(); }
    if (action === 'joinMira') {
      joinParty(s, 'mira');
      this.explorer.applyRecruit('mira');
      sfx.play('levelup');
    }
    this.mode = 'explore';
    this.afterChange();
  }

  /** Lager am Brunnen: Rast, Vorratskiste, Anführer, Ausbau. */
  async openCamp() {
    this.mode = 'menu';
    this.ui.prompt(null);
    await this.ui.camp();
    this.mode = 'explore';
    this.afterChange();
  }

  openChest(c) {
    const s = this.state;
    s.flags['chest_' + c.id] = true;
    this.world.openChestVisual(c);
    this.tweens.to(c.lid.rotation, { x: -1.9 }, 0.5);
    sfx.play('chest');
    const l = c.loot;
    const parts = [];
    if (l.coins) { s.coins += l.coins; parts.push(`${l.coins} 🪙`); }
    if (l.crystals) { s.crystals += l.crystals; s.stats.crystalsFound += l.crystals; parts.push(`${l.crystals} 💎`); }
    for (const [id, n] of Object.entries(l.items || {})) {
      s.items[id] = (s.items[id] || 0) + n;
      parts.push(`${n}× ${ITEMS[id].icon} ${ITEMS[id].name}`);
    }
    this.ui.toast('Truhe: ' + parts.join(', '));
    this.afterChange();
  }

  useWorldSkill(key) {
    const s = this.state;
    const w = this.world;
    if (key === 'wall') {
      w.breakWall();
      s.flags.wallBroken = true;
      sfx.play('door');
      this.ui.toast('🛡️ Konrad bricht die rissige Mauer auf!');
    } else if (key === 'barrier') {
      w.openBarrier();
      s.flags.barrierOpen = true;
      sfx.play('magic');
      this.ui.toast('🔮 Mira löst die Barriere auf!');
    } else if (key === 'stones') {
      w.revealStones();
      s.flags.stonesRevealed = true;
      sfx.play('magic');
      this.ui.toast('🏹 Wren entdeckt versteckte Trittsteine zur Insel!');
    }
    this.afterChange();
  }

  /* ------------------------------ Kampf ------------------------------ */

  async startCombat(enemy, opts) {
    if (this.mode !== 'explore') return;
    this.mode = 'transition';
    this.ui.prompt(null);
    this.ui.showHud(false);
    sfx.play('encounter');
    await this.ui.wipe(true);
    this.renderCombat = true;
    this.mode = 'combat';
    music.play(enemy.enc.boss ? 'boss' : 'kampf');
    const running = this.combat.start(enemy.enc, opts);
    await this.ui.wipe(false);
    const result = await running;
    music.play(themeForArea(this.world.area.id));
    this.mode = 'transition';
    await this.ui.wipe(true);
    this.renderCombat = false;
    await this.endCombat(enemy, result);
  }

  async endCombat(enemy, result) {
    const s = this.state;
    const ex = this.explorer;
    if (result === 'victory') {
      ex.removeEnemy(enemy);
      s.removed['enc_' + enemy.enc.id] = true;
    } else if (result === 'defeat') {
      healParty(s);
      s.pos = { ...START_POS };
      ex.pos.set(START_POS.x, 0, START_POS.z);
      ex.trail = [];
      ex.invuln = 2;
    } else {
      enemy.stun = 3;
      ex.invuln = 3;
      const dx = ex.pos.x - enemy.pos.x, dz = ex.pos.z - enemy.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = ex.pos.x + (dx / d) * 2.5, nz = ex.pos.z + (dz / d) * 2.5;
      if (this.world.isWalkable(nx, nz)) ex.pos.set(nx, 0, nz);
    }
    this.mode = 'explore';
    this.ui.showHud(true);
    this.afterChange();
    await this.ui.wipe(false);

    if (result === 'victory' && enemy.enc.rescue === 'wren') {
      await this.runDialog([
        ['Wren', 'Puh! Danke euch. Diese Pilzlinge hatten mich seit Stunden eingekreist.'],
        ['Wren', 'Ich bin Wren. Ich folge den Spuren der 22. Expedition – mein Vater war dabei.'],
        ['Wren', 'Am See im Westen habe ich seltsame Fußspuren gesehen, die ins Wasser führen. Zeig mich vorne (Tab), dann lese ich sie.'],
        ['System', 'Wren schließt sich an!'],
      ]);
      joinParty(s, 'wren');
      ex.applyRecruit('wren');
      sfx.play('levelup');
      this.afterChange();
    }
    if (result === 'victory' && enemy.enc.boss) {
      s.flags.bossDefeated = true;
      await this.runDialog([
        ['Moosbart', 'Uff … Aua. Ihr spielt aber grob.'],
        ['Moosbart', 'Ich wollte doch nur … dass wieder jemand mit mir spielt. Seit Jahren hat mich niemand mehr aus der Kiste geholt.'],
        ['Moosbart', 'Je länger man vergessen wird, desto grauer wird man. Und alles um einen herum auch.'],
        ['Mira', 'Dann … spielen wir eben mit dir. Ab und zu.'],
      ]);
      this.ui.toast('🌈 Die Graue Flut weicht – der Wald bekommt seine Farben zurück!', 'quest');
      sfx.play('levelup');
      await this.tweens.run(3, (k) => this.world.setGray(0.78 * (1 - k)));
      this.afterChange();
      this.mode = 'menu';
      await this.ui.ending();
      this.mode = 'explore';
    }
  }
}
