import * as THREE from 'three';
import { makeFigure, makeEnemyModel, animateModel } from '../characters/Figure.js';
import { CHARACTERS } from '../data/characters.js';
import { ENEMIES, ENCOUNTERS } from '../data/enemies.js';
import { NPCS } from '../data/npcs.js';
import { sfx } from '../engine/Audio.js';
import { clamp, dist2, rand, randInt } from '../engine/util.js';
import * as P from './Props.js';

const SPEED = 6;
const RUN = 9.5;
const TURN_SPEED = 2.8; // Drehgeschwindigkeit in rad/s (A/D)
const TURN_PER_PIXEL = 0.007; // Drehung in rad pro Pixel Maus-/Wischbewegung
const GRAVITY = 22;
const JUMP = 7.5;
const PLAYER_R = 0.42;

/** Winkel auf den Bereich −π…π bringen. */
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Erkundung: Spielersteuerung, Kamera, Gefolge, Gegner-Patrouillen, Interaktionen.
 */
export class Explorer {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.scene = game.world.scene;
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 300);
    this.cam = { yaw: 0, pitch: 0.55, dist: 10 };
    this.t = 0;
    this.pos = new THREE.Vector3();
    this.vy = 0;
    this.y = 0;
    this.facing = Math.PI;
    this.trail = [];
    this.stepT = 0;
    this.invuln = 0;
    this.particles = [];

    this.models = {};
    for (const id of Object.keys(CHARACTERS)) {
      const f = makeFigure(CHARACTERS[id].look);
      f.root.visible = false;
      this.scene.add(f.root);
      this.models[id] = f;
    }
    this.spawnNpcs();
    this.spawnEnemies();
    this.marker = this.makeMarker();
  }

  get state() {
    return this.game.state;
  }

  /* ------------------------------ Aufbau ------------------------------ */

  makeMarker() {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x886600 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), m));
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), m);
    dot.position.y = -0.45;
    g.add(dot);
    return g;
  }

  spawnNpcs() {
    // Nur die NPCs des aktuellen Gebiets (Standard: Dorf)
    this.npcs = NPCS.filter((n) => (n.area ?? 'dorf') === this.world.area.id).map((n) => {
      const look = n.look ?? CHARACTERS[n.recruit].look;
      const f = makeFigure(look);
      f.root.position.set(n.x, 0, n.z);
      f.root.rotation.y = n.rot ?? 0;
      this.scene.add(f.root);
      const mk = this.makeMarker();
      mk.position.set(n.x, 3.0, n.z);
      mk.visible = false;
      this.scene.add(mk);
      this.world.circle(n.x, n.z, 0.45, 3, 'npc_' + n.id);
      return { ...n, fig: f, mk, collider: this.world.colliders[this.world.colliders.length - 1], baseRot: n.rot ?? 0 };
    });
  }

  spawnEnemies() {
    // Nur die Begegnungen des aktuellen Gebiets (Standard: Wald)
    this.enemies = ENCOUNTERS.filter((enc) => (enc.area ?? 'wald') === this.world.area.id).map((enc) => {
      const models = enc.enemies.slice(0, 3).map((id, i) => {
        const m = makeEnemyModel(ENEMIES[id].model);
        if (i > 0) m.root.scale.multiplyScalar(0.85);
        this.scene.add(m.root);
        return m;
      });
      const offsets = [[0, 0], [-1.3, 1.0], [1.3, 1.0]];
      return {
        enc, models, offsets,
        pos: new THREE.Vector3(enc.x, 0, enc.z),
        home: new THREE.Vector3(enc.x, 0, enc.z),
        target: new THREE.Vector3(enc.x, 0, enc.z),
        mode: 'wander', timer: rand(0, 2), stun: 0, alive: true,
        radius: enc.boss ? 2.8 : 1.4,
      };
    });
    // Wren wartet im Pilzring (nur im Wald)
    this.wrenNpc = null;
    if (this.world.area.id === 'wald') {
      const w = makeFigure(CHARACTERS.wren.look);
      w.root.position.set(17, 0, -20.5);
      w.root.rotation.y = -0.6;
      this.scene.add(w.root);
      this.wrenNpc = w;
    }
  }

  /** Spielstand anwenden: besiegte Gegner, Gruppe, Position. */
  applyState() {
    const s = this.state;
    for (const e of this.enemies) {
      if (s.removed['enc_' + e.enc.id]) this.removeEnemy(e);
    }
    if (this.wrenNpc) this.wrenNpc.root.visible = !s.party.includes('wren');
    for (const n of this.npcs) {
      if (n.recruit && s.party.includes(n.recruit)) {
        n.fig.root.visible = false;
        n.collider.active = false;
        n.hidden = true;
      }
    }
    this.pos.set(s.pos.x, 0, s.pos.z);
    this.y = 0;
    this.vy = 0;
    this.trail = [];
    this.cam.yaw = 0;
    this.setLeader(s.leader, true);
  }

  /** Rekrutierte Figur aus der Welt entfernen – sie läuft ab jetzt im Gefolge mit. */
  applyRecruit(id) {
    for (const n of this.npcs) {
      if (n.recruit === id) {
        n.hidden = true;
        n.fig.root.visible = false;
        n.collider.active = false;
      }
    }
    if (id === 'wren' && this.wrenNpc) this.wrenNpc.root.visible = false;
    this.models[id].root.position.copy(this.pos);
    this.setLeader(this.state.leader, true);
    this.game.ui.toast(`${CHARACTERS[id].emoji} ${CHARACTERS[id].name} ist jetzt in der Gruppe`);
  }

  removeEnemy(e) {
    e.alive = false;
    e.models.forEach((m) => (m.root.visible = false));
  }

  setLeader(id, silent = false) {
    this.state.leader = id;
    for (const [mid, m] of Object.entries(this.models)) m.root.visible = this.state.party.includes(mid);
    if (!silent) {
      sfx.play('select');
      this.game.ui.toast(`${CHARACTERS[id].emoji} ${CHARACTERS[id].name} führt – ${CHARACTERS[id].worldSkill}`);
      this.poof(this.pos);
    }
  }

  cycleLeader() {
    const p = this.state.party;
    if (p.length < 2) {
      this.game.ui.toast('Noch ist niemand dabei, mit dem du wechseln kannst.');
      return;
    }
    const i = p.indexOf(this.state.leader);
    this.setLeader(p[(i + 1) % p.length]);
  }

  /* ------------------------------ Schleife ------------------------------ */

  update(dt) {
    this.t += dt;
    const inp = this.game.input;
    if (this.invuln > 0) this.invuln -= dt;

    // Kamera
    this.cam.yaw -= inp.mouse.dx * 0.006;
    this.cam.pitch = clamp(this.cam.pitch + inp.mouse.dy * 0.004, 0.15, 1.25);
    this.cam.dist = clamp(this.cam.dist + inp.mouse.wheel * 0.8, 5, 18);
    if (inp.isDown('ArrowLeft')) this.cam.yaw += dt * 2;
    if (inp.isDown('ArrowRight')) this.cam.yaw -= dt * 2;
    // Gamepad: rechter Stick dreht und neigt die Kamera
    this.cam.yaw -= inp.pad.rx * dt * 2.5;
    this.cam.pitch = clamp(this.cam.pitch + inp.pad.ry * dt * 1.2, 0.15, 1.25);
    if (inp.locked) {
      // Mit gefangener Maus dreht sich die Welt mit: die Kamera folgt hinter der Figur her
      const d = wrapAngle(this.facing + Math.PI - this.cam.yaw);
      this.cam.yaw += d * Math.min(1, dt * 8);
    }

    // Bewegung: A/D drehen, W/S laufen in Blickrichtung.
    // W zusammen mit A/D ergibt einen Bogen – so geht man schräg.
    let turn = 0, fwd = 0;
    if (inp.isDown('KeyA')) turn += 1;
    if (inp.isDown('KeyD')) turn -= 1;
    if (inp.isDown('KeyW', 'ArrowUp')) fwd += 1;
    if (inp.isDown('KeyS', 'ArrowDown')) fwd -= 1;
    // Gamepad: linker Stick läuft und dreht analog (nach oben = vor, nach links = drehen)
    turn = clamp(turn - inp.pad.lx, -1, 1);
    fwd = clamp(fwd - inp.pad.ly, -1, 1);
    // Maus/Trackpad: Rechtsziehen oder seitliches Wischen dreht ebenfalls (nach rechts = negativ)
    const spin = turn * TURN_SPEED * dt - inp.mouse.turnX * TURN_PER_PIXEL;
    this.facing = wrapAngle(this.facing + spin);
    // Gedreht wird immer die Umgebung: Die Kamera dreht um denselben Winkel mit, die Figur
    // bleibt auf dem Bildschirm stehen und die Welt zieht um sie herum.
    this.cam.yaw += spin;
    const moving = fwd !== 0;
    if (moving) {
      const running = fwd > 0 && inp.isDown('ShiftLeft', 'ShiftRight');
      const sp = fwd < 0 ? SPEED * 0.6 : running ? RUN : SPEED;
      const wx = Math.sin(this.facing) * fwd;
      const wz = Math.cos(this.facing) * fwd;
      const nx = this.pos.x + wx * sp * dt;
      const nz = this.pos.z + wz * sp * dt;
      if (this.world.isWalkable(nx, this.pos.z)) this.pos.x = nx;
      if (this.world.isWalkable(this.pos.x, nz)) this.pos.z = nz;
      this.world.resolve(this.pos, PLAYER_R, this.y);
      this.stepT += dt * sp;
      if (this.stepT > 2.2 && this.y === 0) { this.stepT = 0; sfx.play('step'); }
    }

    // Springen
    if (inp.wasPressed('Space') && this.y === 0) {
      this.vy = JUMP;
      sfx.play('jump');
    }
    this.vy -= GRAVITY * dt;
    this.y = Math.max(0, this.y + this.vy * dt);
    if (this.y === 0) this.vy = 0;

    // Spur für das Gefolge
    const last = this.trail[this.trail.length - 1];
    if (!last || dist2(last.x, last.z, this.pos.x, this.pos.z) > 0.2) {
      this.trail.push(this.pos.clone());
      if (this.trail.length > 40) this.trail.shift();
    }

    this.updateModels(moving);
    this.updateEnemies(dt);
    this.updateNpcs();
    this.updatePickups();
    this.updateParticles(dt);

    if (inp.wasPressed('KeyF')) this.swing();
    if (inp.wasPressed('Tab')) this.cycleLeader();
    this.updateInteraction(inp.wasPressed('KeyE', 'Enter'));

    this.updateCamera(dt);
    this.state.pos.x = this.pos.x;
    this.state.pos.z = this.pos.z;
  }

  updateCamera(dt = 0) {
    const c = this.cam;
    const tgt = new THREE.Vector3(this.pos.x, 1.4 + this.y * 0.5, this.pos.z);
    const want = new THREE.Vector3(
      tgt.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist,
      tgt.y + Math.sin(c.pitch) * c.dist,
      tgt.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist,
    );
    // Hindernisse (Bäume, Mauern, Häuser) schieben die Kamera näher an die Figur.
    // Sie springt sofort heran und gleitet danach langsam wieder zurück.
    const free = this.world.cameraClearance(tgt, want);
    const prev = this.camFree ?? 1;
    this.camFree = free < prev ? free : Math.min(free, prev + dt * 3);
    this.camera.position.lerpVectors(tgt, want, this.camFree);
    this.camera.lookAt(tgt);
    this.world.followSun(this.pos.x, this.pos.z);
    this.world.updateAtmosphere(this.pos.x, this.pos.z);
  }

  updateModels(moving) {
    const s = this.state;
    const leader = this.models[s.leader];
    leader.root.position.set(this.pos.x, this.y, this.pos.z);
    leader.root.rotation.y = this.facing;
    if (!leader.swinging) animateModel(leader, this.t, moving ? 1 : 0);

    const followers = s.party.filter((id) => id !== s.leader);
    followers.forEach((id, i) => {
      const f = this.models[id];
      const idx = Math.max(0, this.trail.length - 1 - 7 * (i + 1));
      const p = this.trail[idx] || this.pos;
      const before = f.root.position.clone();
      f.root.position.lerp(new THREE.Vector3(p.x, 0, p.z), 0.2);
      const dx = f.root.position.x - before.x, dz = f.root.position.z - before.z;
      const mv = Math.hypot(dx, dz);
      if (mv > 0.005) f.root.rotation.y = Math.atan2(dx, dz);
      animateModel(f, this.t + i + 1, mv > 0.01 ? 1 : 0);
    });
  }

  updateEnemies(dt) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z);
      let moving = false;
      if (e.stun > 0) {
        e.stun -= dt;
      } else if (e.enc.static) {
        // Bosse und Wrens Bewacher bleiben stehen und drehen sich zum Spieler
        if (d < 12) e.facing = Math.atan2(this.pos.x - e.pos.x, this.pos.z - e.pos.z);
      } else {
        const homeD = dist2(e.pos.x, e.pos.z, e.home.x, e.home.z);
        if (e.mode !== 'return' && d < 7 && this.invuln <= 0) e.mode = 'chase';
        if (e.mode === 'chase' && (homeD > 13 || d > 10)) e.mode = 'return';
        if (e.mode === 'return' && homeD < 1) e.mode = 'wander';
        let tx, tz, sp;
        if (e.mode === 'chase') { tx = this.pos.x; tz = this.pos.z; sp = 4.6; }
        else if (e.mode === 'return') { tx = e.home.x; tz = e.home.z; sp = 3; }
        else {
          e.timer -= dt;
          if (e.timer <= 0) {
            e.timer = rand(2, 4);
            const a = rand(0, Math.PI * 2), r = rand(0, 4);
            e.target.set(e.home.x + Math.cos(a) * r, 0, e.home.z + Math.sin(a) * r);
          }
          tx = e.target.x; tz = e.target.z; sp = 1.6;
        }
        const dx = tx - e.pos.x, dz = tz - e.pos.z;
        const l = Math.hypot(dx, dz);
        if (l > 0.3) {
          const nx = e.pos.x + (dx / l) * sp * dt, nz = e.pos.z + (dz / l) * sp * dt;
          if (this.world.isWalkable(nx, nz)) { e.pos.x = nx; e.pos.z = nz; }
          this.world.resolve(e.pos, 0.5);
          e.facing = Math.atan2(dx, dz);
          moving = true;
        }
      }
      e.models.forEach((m, i) => {
        const [ox, oz] = e.offsets[i];
        const c = Math.cos(e.facing || 0), s = Math.sin(e.facing || 0);
        m.root.position.set(e.pos.x + ox * c - oz * s, 0, e.pos.z - ox * s - oz * c);
        m.root.rotation.y = e.facing || 0;
        animateModel(m, this.t + i * 0.7, moving ? 1 : 0);
      });
      // Kontakt startet den Kampf
      if (d < e.radius && this.invuln <= 0 && e.stun <= 0) {
        this.game.startCombat(e, { ambush: false });
        return;
      }
    }
  }

  updateNpcs() {
    for (const n of this.npcs) {
      if (n.hidden) continue;
      const d = dist2(n.x, n.z, this.pos.x, this.pos.z);
      const target = d < 5 ? Math.atan2(this.pos.x - n.x, this.pos.z - n.z) : n.baseRot;
      let diff = target - n.fig.root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      n.fig.root.rotation.y += diff * 0.1;
      animateModel(n.fig, this.t + n.x, 0);
      n.mk.visible = !!n.marker?.(this.state);
      n.mk.position.y = 3 + Math.sin(this.t * 3) * 0.15;
      n.mk.rotation.y = this.t * 2;
    }
    if (this.wrenNpc?.root.visible) {
      animateModel(this.wrenNpc, this.t, 0);
      this.wrenNpc.armR.rotation.x = -2.6 + Math.sin(this.t * 8) * 0.4; // winkt um Hilfe
      this.wrenNpc.lockArms = true;
    }
  }

  /* ------------------------------ Aktionen ------------------------------ */

  swing() {
    const leader = this.models[this.state.leader];
    if (leader.swinging) return;
    leader.swinging = true;
    const tw = this.game.tweens;
    tw.to(leader.armR.rotation, { x: -2.6 }, 0.08).then(() => tw.to(leader.armR.rotation, { x: 0.5 }, 0.1)).then(() => tw.to(leader.armR.rotation, { x: 0 }, 0.15)).then(() => (leader.swinging = false));
    sfx.play('whoosh');
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    const inFront = (x, z, r) => {
      const dx = x - this.pos.x, dz = z - this.pos.z;
      const d = Math.hypot(dx, dz);
      return d < r && (d < 0.8 || (dx * fx + dz * fz) / d > 0.3);
    };
    for (const c of this.world.crates) {
      if (c.alive && inFront(c.x, c.z, 1.8)) this.breakCrate(c);
    }
    for (const e of this.enemies) {
      if (e.alive && inFront(e.pos.x, e.pos.z, e.radius + 1.2)) {
        this.game.startCombat(e, { ambush: true });
        return;
      }
    }
  }

  breakCrate(c) {
    this.world.removeCrate(c);
    sfx.play('crate');
    const s = this.state;
    s.removed[c.id] = true;
    s.stats.broken++;
    const coins = randInt(2, 6);
    s.coins += coins;
    let msg = `+${coins} Taler`;
    if (Math.random() < 0.12) {
      s.items.heiltrank = (s.items.heiltrank || 0) + 1;
      msg += ' · 🧪 Heiltrank';
    }
    this.bricks(c.x, c.z, c.group.children[0]?.material?.color?.getHex?.() ?? 0xc48a4a);
    for (let i = 0; i < coins; i++) this.coin(c.x, c.z);
    this.game.ui.toast(msg);
    this.game.afterChange();
  }

  bricks(x, z, color) {
    const mat = new THREE.MeshStandardMaterial({ color });
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.15, 0.25), mat);
      b.position.set(x, 0.5, z);
      b.castShadow = true;
      this.scene.add(b);
      this.particles.push({ m: b, v: new THREE.Vector3(rand(-3, 3), rand(3, 6), rand(-3, 3)), life: 1.2, spin: rand(4, 10) });
    }
  }

  coin(x, z) {
    const m = P.coinMesh();
    m.position.set(x, 0.6, z);
    this.scene.add(m);
    this.particles.push({ m, v: new THREE.Vector3(rand(-2, 2), rand(4, 6), rand(-2, 2)), life: 0.9, coin: true, spin: 10 });
  }

  poof(p) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), mat);
      m.position.set(p.x, 0.8, p.z);
      this.scene.add(m);
      this.particles.push({ m, v: new THREE.Vector3(Math.cos(i) * 2.5, rand(0.5, 2), Math.sin(i) * 2.5), life: 0.5, float: true });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      if (p.coin && p.life < 0.45) {
        // Münzen fliegen zum Spieler
        p.m.position.lerp(new THREE.Vector3(this.pos.x, 1.2 + this.y, this.pos.z), 0.25);
      } else {
        if (!p.float) p.v.y -= 18 * dt;
        p.m.position.addScaledVector(p.v, dt);
        if (p.m.position.y < 0.08) { p.m.position.y = 0.08; p.v.multiplyScalar(0.5); p.v.y = Math.abs(p.v.y) * 0.3; }
      }
      if (p.spin) p.m.rotation.y += p.spin * dt;
      if (p.float) p.m.scale.multiplyScalar(1 - dt * 2);
    }
    const dead = this.particles.filter((p) => p.life <= 0);
    if (dead.length) {
      dead.forEach((p) => { this.scene.remove(p.m); if (p.coin) sfx.play('coin'); });
      this.particles = this.particles.filter((p) => p.life > 0);
    }
  }

  updatePickups() {
    for (const c of this.world.crystals) {
      if (c.taken || dist2(c.x, c.z, this.pos.x, this.pos.z) > 1.3) continue;
      c.taken = true;
      c.mesh.visible = false;
      const s = this.state;
      s.removed[c.id] = true;
      s.crystals++;
      s.stats.crystalsFound++;
      sfx.play('crystal');
      this.game.ui.toast('💎 Farbkristall gefunden!');
      this.game.afterChange();
    }
  }

  /** Findet das nächste interaktive Objekt und zeigt einen Hinweis. */
  updateInteraction(pressed) {
    const s = this.state;
    const px = this.pos.x, pz = this.pos.z;
    let best = null, bestD = Infinity;
    const consider = (d, max, obj) => { if (d < max && d < bestD) { best = obj; bestD = d; } };

    for (const n of this.npcs) if (!n.hidden) consider(dist2(n.x, n.z, px, pz), 2.6, { type: 'npc', n, text: `Sprechen mit ${n.name}` });
    for (const c of this.world.chests) if (!c.opened) consider(dist2(c.x, c.z, px, pz), 1.9, { type: 'chest', c, text: 'Truhe öffnen' });
    if (this.world.area.id === 'dorf') {
      const { x: wx, z: wz } = this.world.area.PLAZA;
      consider(dist2(wx, wz, px, pz), 2.6, { type: 'camp', text: 'Lager am Brunnen' });
    }
    const sp = this.world.specials;
    const leader = s.leader;
    const specialText = {
      wall: ['konrad', 'Rissige Mauer aufbrechen', 'Die Mauer ist rissig. Ein Ritter könnte sie aufbrechen.'],
      barrier: ['mira', 'Magische Barriere lösen', 'Eine magische Barriere. Nur eine Magierin kann sie lösen.'],
      stones: ['wren', 'Spuren lesen', 'Seltsame Fußspuren führen ins Wasser … Eine Waldläuferin wüsste mehr.'],
    };
    for (const [key, sObj] of Object.entries(sp)) {
      if (sObj.done) continue;
      const [who, yes, no] = specialText[key];
      const can = leader === who;
      const has = s.party.includes(who);
      consider(dist2(sObj.x, sObj.z, px, pz), 2.8, { type: 'special', key, can, text: can ? yes : no + (has ? ' (Tab: Figur wechseln)' : '') });
    }
    if (this.wrenNpc?.root.visible) consider(dist2(17, -20.5, px, pz), 3.5, { type: 'info', text: 'Wren: „Hilfe! Die Pilzlinge lassen mich nicht raus!“' });

    this.game.ui.prompt(best ? (best.type === 'info' || (best.type === 'special' && !best.can) ? best.text : `E: ${best.text}`) : null);
    if (!pressed || !best) return;

    if (best.type === 'npc') this.game.talkTo(best.n);
    else if (best.type === 'chest') this.game.openChest(best.c);
    else if (best.type === 'camp') this.game.openCamp();
    else if (best.type === 'special') {
      if (!best.can) { sfx.play('miss'); return; }
      this.game.useWorldSkill(best.key);
    }
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
