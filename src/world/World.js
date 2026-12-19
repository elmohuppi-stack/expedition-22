import * as THREE from 'three';
import { plastic, makeFigure, mesh } from '../characters/Figure.js';
import { seeded, distToSegment, dist2, lerp } from '../engine/util.js';
import * as P from './Props.js';
import { gebiet } from '../data/gebiete.js';

function pathDist(paths, x, z) {
  let d = Infinity;
  for (const p of paths) {
    for (let i = 0; i < p.length - 1; i++) d = Math.min(d, distToSegment(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
  }
  return d;
}

function grayOf(c) {
  const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  return new THREE.Color(l * 0.8 + 0.06, l * 0.8 + 0.07, l * 0.8 + 0.1);
}

export class World {
  /** `area` ist ein Gebiet aus src/data/gebiete.js (gebiet(id)): Grenzen, Wege, Plätze, Übergang. */
  constructor(area) {
    this.area = area;
    this.scene = new THREE.Scene();
    this.colliders = [];
    this.crates = [];
    this.chests = [];
    this.crystals = [];
    this.npcs = [];
    this.specials = {};
    this.animated = [];
    this.tintables = [];
    this.gray = 0;
    this.stonesRevealed = false;

    this.vM = (c, e) => plastic(c, e);
    const forestCache = new Map();
    this.fM = (c, e = {}) => {
      const key = c + JSON.stringify(e);
      if (!forestCache.has(key)) {
        const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, ...e });
        this.tintables.push({ mat: m, base: m.color.clone(), gray: grayOf(m.color) });
        forestCache.set(key, m);
      }
      return forestCache.get(key);
    };

    this.buildSky();
    this.buildGround();
    this.buildFence();
    if (area.id === 'dorf') {
      this.buildVillage();
    } else {
      this.buildForest();
      this.buildSpecials();
    }
    this.buildNeighbourPreview();
  }

  /** Gibt Geometrie und Materialien dieser Welt frei, bevor ein anderes Gebiet geladen wird. */
  dispose() {
    this.scene.traverse((o) => o.geometry?.dispose());
    for (const t of this.tintables) t.mat.dispose();
    this.animated.length = 0;
  }

  /* ------------------------------ Hilfen ------------------------------ */

  add(obj, x, z, rotY = 0) {
    obj.position.x = x;
    obj.position.z = z;
    obj.rotation.y = rotY;
    this.scene.add(obj);
    return obj;
  }

  circle(x, z, r, h = 3, id) {
    if (this.visualOnly) return null;
    const c = { type: 'circle', x, z, r, h, id, active: true };
    this.colliders.push(c);
    return c;
  }

  box(x, z, w, d, h = 3, id) {
    if (this.visualOnly) return null;
    const c = { type: 'box', minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h, id, active: true };
    this.colliders.push(c);
    return c;
  }

  isWater(x, z) {
    const d = dist2(x, z, this.area.LAKE.x, this.area.LAKE.z);
    if (d > this.area.LAKE.r || d < this.area.LAKE.island) return false;
    if (this.stonesRevealed && Math.abs(z - this.area.STONES.z) < this.area.STONES.half && x > this.area.STONES.x0 && x < this.area.STONES.x1) return false;
    return true;
  }

  isWalkable(x, z) {
    if (x < this.area.BOUNDS.minX || x > this.area.BOUNDS.maxX || z < this.area.BOUNDS.minZ || z > this.area.BOUNDS.maxZ) return false;
    return !this.isWater(x, z);
  }

  /**
   * Kamera-Kollision: Wie weit darf die Kamera auf dem Weg von `from` (Figur) nach `to`
   * (Kamera) gehen, bevor ein Hindernis im Weg steht? Gibt 0..1 zurück (1 = frei).
   * Der Bereich direkt um die Figur wird ignoriert, sonst klemmt die Kamera bei Bäumen am Spieler.
   */
  cameraClearance(from, to, margin = 0.35) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return 1;
    const steps = Math.ceil(len / 0.25);
    const near = 0.8;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (t * len < near) continue;
      if (this.blockedAt(from.x + dx * t, from.y + dy * t, from.z + dz * t, margin)) {
        return Math.max(0, (i - 1) / steps);
      }
    }
    return 1;
  }

  /** Liegt der Punkt (x, y, z) in einem Hindernis, das höher ist als der Punkt? */
  blockedAt(x, y, z, m) {
    for (const c of this.colliders) {
      if (!c.active || y > c.h) continue;
      if (c.type === 'circle') {
        if (Math.hypot(x - c.x, z - c.z) < c.r + m) return true;
      } else if (x > c.minX - m && x < c.maxX + m && z > c.minZ - m && z < c.maxZ + m) {
        return true;
      }
    }
    return false;
  }

  /** Schiebt einen Kreis (Spieler/Gegner) aus allen Hindernissen heraus. */
  resolve(pos, r, y = 0) {
    for (const c of this.colliders) {
      if (!c.active || y > c.h) continue;
      if (c.type === 'circle') {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const d = Math.hypot(dx, dz);
        const min = c.r + r;
        if (d < min && d > 0.0001) {
          pos.x = c.x + (dx / d) * min;
          pos.z = c.z + (dz / d) * min;
        }
      } else {
        const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - cx, dz = pos.z - cz;
        const d = Math.hypot(dx, dz);
        if (d < r) {
          if (d > 0.0001) {
            pos.x = cx + (dx / d) * r;
            pos.z = cz + (dz / d) * r;
          } else {
            // Mittelpunkt liegt in der Box: zur nächsten Kante schieben
            const opts = [[pos.x - c.minX, -1, 0], [c.maxX - pos.x, 1, 0], [pos.z - c.minZ, 0, -1], [c.maxZ - pos.z, 0, 1]];
            opts.sort((a, b) => a[0] - b[0]);
            const [dd, sx, sz] = opts[0];
            pos.x += sx * (dd + r);
            pos.z += sz * (dd + r);
          }
        }
      }
    }
  }

  /* ------------------------------ Himmel & Licht ------------------------------ */

  buildSky() {
    const s = this.scene;
    this.skyColor = new THREE.Color(0xbfe3ff);
    this.grayFogColor = new THREE.Color(0xa9adb5);
    s.background = this.skyColor.clone();
    s.fog = new THREE.Fog(this.skyColor.clone(), 40, 110);

    const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x6b8f4e, 1.4);
    s.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
    sun.position.set(18, 30, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 90;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    s.add(sun);
    s.add(sun.target);
    this.sun = sun;
  }

  /** Sonne und Schattenkamera folgen dem Spieler, damit Schatten scharf bleiben. */
  followSun(x, z) {
    this.sun.position.set(x + 18, 30, z + 14);
    this.sun.target.position.set(x, 0, z);
  }

  /* ------------------------------ Klötzchen-Boden ------------------------------ */

  zoneColor(x, z) {
    if (dist2(x, z, this.area.LAKE.x, this.area.LAKE.z) < this.area.LAKE.r + 0.5) return dist2(x, z, this.area.LAKE.x, this.area.LAKE.z) < this.area.LAKE.island + 0.5 ? [0xe8d29a, 'sand', true] : [0x3a7fc4, 'water', false];
    if (dist2(x, z, this.area.PLAZA.x, this.area.PLAZA.z) < this.area.PLAZA.r) return [0xd8d0c0, 'plaza', false];
    if (pathDist(this.area.PATHS, x, z) < 2.0) return [0xe8d29a, z < this.area.VILLAGE_Z ? 'forestpath' : 'path', false];
    if (dist2(x, z, this.area.CLEARING.x, this.area.CLEARING.z) < this.area.CLEARING.r) return [0x6c8f3a, 'clearing', true];
    if (z >= this.area.VILLAGE_Z) return [0x7cc46a, 'village', true];
    return [0x4f9a4a, 'forest', true];
  }

  buildGround() {
    const T = 2; // Plattengröße
    const G = this.area.GROUND;
    const nx = Math.ceil((this.area.BOUNDS.maxX - this.area.BOUNDS.minX + 4) / T);
    const nz = Math.ceil((G.maxZ - G.minZ + 4) / T);
    const x0 = this.area.BOUNDS.minX - 2, z0 = G.minZ - 2;

    const tileGeo = new THREE.BoxGeometry(T - 0.04, 0.4, T - 0.04);
    const studGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.14, 12);
    const tileMat = new THREE.MeshStandardMaterial({ roughness: 0.45 });
    const studMat = new THREE.MeshStandardMaterial({ roughness: 0.4 });
    const tiles = new THREE.InstancedMesh(tileGeo, tileMat, nx * nz);
    const studs = new THREE.InstancedMesh(studGeo, studMat, nx * nz);
    tiles.receiveShadow = true;
    studs.receiveShadow = true;

    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    this.groundForest = [];
    let ti = 0, si = 0;
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const x = x0 + ix * T + T / 2;
        const z = z0 + iz * T + T / 2;
        const [c, zone, stud] = this.zoneColor(x, z);
        col.setHex(c);
        // leichte Farbvariation wie bei echten Platten
        col.offsetHSL(0, 0, ((ix * 7 + iz * 13) % 5) * 0.006 - 0.012);
        const y = zone === 'water' ? -0.45 : -0.2;
        m.makeTranslation(x, y, z);
        tiles.setMatrixAt(ti, m);
        tiles.setColorAt(ti, col);
        const forest = z < this.area.VILLAGE_Z;
        if (forest) this.groundForest.push({ mesh: tiles, i: ti, base: col.clone() });
        ti++;
        if (stud) {
          m.makeTranslation(x, 0.07, z);
          studs.setMatrixAt(si, m);
          studs.setColorAt(si, col);
          if (forest) this.groundForest.push({ mesh: studs, i: si, base: col.clone() });
          si++;
        }
      }
    }
    tiles.count = ti;
    studs.count = si;
    this.scene.add(tiles, studs);
    this.groundForest.forEach((g) => (g.gray = grayOf(g.base)));

    // Dunkle Fugen zwischen den Platten
    const seams = new THREE.Mesh(new THREE.PlaneGeometry(nx * T, nz * T), new THREE.MeshStandardMaterial({ color: 0x33402e, roughness: 1 }));
    seams.rotation.x = -Math.PI / 2;
    seams.position.set(x0 + (nx * T) / 2, -0.3, z0 + (nz * T) / 2);
    this.scene.add(seams);

    // Diorama-Sockel mit sichtbarer Kante
    const w = nx * T + 1, d = nz * T + 1;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 }));
    base.position.set(x0 + (nx * T) / 2, -1.92, z0 + (nz * T) / 2);
    base.receiveShadow = true;
    this.scene.add(base);
    // Tischplatte darunter
    const table = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0xd9c7a8, roughness: 0.9 }));
    table.rotation.x = -Math.PI / 2;
    table.position.y = -3.4;
    this.scene.add(table);

    // Wasser
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(this.area.LAKE.r, this.area.LAKE.r, 0.1, 40),
      new THREE.MeshStandardMaterial({ color: 0x5fb0f0, transparent: true, opacity: 0.75, roughness: 0.1, metalness: 0.1 }),
    );
    water.position.set(this.area.LAKE.x, -0.12, this.area.LAKE.z);
    this.scene.add(water);
    this.water = water;
  }

  /* ------------------------------ Zaun & Vorschau ------------------------------ */

  /** Zaun an der Dorfgrenze mit Lücke am Weg. Steht in beiden Gebieten, damit man ihn von beiden Seiten sieht und nicht hindurch läuft. */
  buildFence() {
    const M = this.vM;
    for (const [x0, x1] of [[-46, -3], [3, 46]]) {
      for (let x = x0; x < x1; x += 4) {
        const len = Math.min(4, x1 - x);
        this.add(P.fence(M, len), x + len / 2, this.area.VILLAGE_Z);
        this.box(x + len / 2, this.area.VILLAGE_Z, len, 0.3, 0.8);
      }
    }
  }

  /**
   * Vorschau des Nachbargebiets hinter dem Zaun: nur Anblick, ohne Kollision, Kisten oder
   * Truhen. Im Dorf zeigt sich der Waldrand mit Bäumen, im Wald das ganze Dorf.
   * Dieselben Zufallszahlen wie im Nachbargebiet, damit die Bäume beim Wechsel an derselben Stelle stehen.
   */
  buildNeighbourPreview() {
    this.visualOnly = true;
    if (this.area.id === 'dorf') {
      this.forestScatter(gebiet('wald'), (x, z) => z >= this.area.GROUND.minZ);
    } else {
      this.buildVillage();
    }
    this.visualOnly = false;
  }

  /* ------------------------------ Grenzdorf ------------------------------ */

  buildVillage() {
    const M = this.vM;
    // Häuser [x, z, w, d, Wand, Dach]
    const houses = [
      [-11, 38, 5, 4, 0xf4ead5, 0xc8463d, 'hilde'],
      [-21, 46, 5, 4, 0xfbe3b0, 0x3f6fc4],
      [21, 51, 6, 4, 0xe6f0f5, 0x3f9a5a],
      [-24, 37, 4, 4, 0xf6d6d6, 0xd9822b],
      [-10, 54, 5, 3.6, 0xb8b0a5, 0x4a4d55, 'schmiede'],
      [24, 40, 4, 4, 0xfff4c2, 0xc8463d],
    ];
    for (const [x, z, w, d, wall, roof] of houses) {
      this.add(P.house(M, { w, d, wall, roof }), x, z);
      this.box(x, z, w, d, 6);
    }
    this.add(P.tower(M), 12, 36);
    this.circle(12, 36, 2.3, 9);
    this.add(P.well(M), this.area.PLAZA.x, this.area.PLAZA.z);
    this.circle(this.area.PLAZA.x, this.area.PLAZA.z, 1.3, 3);
    this.add(P.stall(M), 10, 46);
    this.box(10, 46, 2.7, 1.1, 3);
    this.add(P.anvil(M), -10, 50);
    this.circle(-10, 50, 0.6, 1);
    // Lager der Expedition am Start
    this.add(P.tent(M), -6, 56.5);
    this.circle(-6, 56.5, 1.5, 3);
    this.add(P.tent(M, 0xa7c46a), 7, 57);
    this.circle(7, 57, 1.5, 3);
    const fire = this.add(P.campfire(M), -3, 54);
    this.animated.push((t) => {
      fire.userData.flame.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9) * 0.2, 1 + Math.cos(t * 11) * 0.12);
    });
    this.circle(-3, 54, 0.6, 0.5);
    const sign = this.add(P.signpost(M), 3, 31);
    sign.rotation.y = -0.2;

    const rnd = seeded(7);
    const colors = [0xff6b8b, 0xffd23f, 0xffffff, 0x9b59d0, 0xff8c42];
    for (let i = 0; i < 70; i++) {
      const x = -44 + rnd() * 88, z = this.area.VILLAGE_Z + 1 + rnd() * 26;
      if (pathDist(this.area.PATHS, x, z) < 2.4 || dist2(x, z, this.area.PLAZA.x, this.area.PLAZA.z) < 8) continue;
      this.add(P.flower(M, colors[i % colors.length]), x, z);
    }
    for (const [x, z, k] of [[-34, 50, 'apple'], [-38, 40, 'round'], [34, 46, 'apple'], [38, 34, 'round'], [-30, 55, 'fir'], [30, 56, 'round'], [16, 32, 'apple'], [-16, 32, 'round'], [40, 54, 'fir']]) {
      this.add(P.tree(M, k, 1), x, z);
      this.circle(x, z, 0.5, 5);
    }
    for (const [x, z] of [[-16, 41], [17, 44], [-28, 42], [28, 46], [-5, 34]]) {
      this.add(P.bush(M, 0.9), x, z);
      this.circle(x, z, 0.8, 1);
    }

    // Kisten im Dorf
    [[4, 50, 'c'], [5.2, 50.6, 'b'], [-15, 45, 'c'], [15, 41, 'b'], [-4, 35, 'c'], [17, 54, 'c'], [-7, 46.5, 'b']].forEach(([x, z, k], i) => this.addCrate(`d${i}`, x, z, k, M));
    // Truhe hinter Hildes Haus
    this.addChest('dorf', -11, 35.2, { coins: 30, items: { heiltrank: 1 } }, M, Math.PI);
  }

  /* ------------------------------ Wald ------------------------------ */

  buildForest() {
    this.forestScatter(this.area);
    const M = this.fM;

    // Kisten und Fässer im Wald
    [[4, 22, 'c'], [-4.5, 12, 'b'], [5.5, -2, 'c'], [-5, -8, 'c'], [6, -20, 'b'], [-3.5, -24, 'c'], [18, -6.5, 'c'],
      [-20, -9, 'b'], [-36, -17, 'c'], [10, -33, 'c'], [-14, -31, 'b'], [20, -36, 'c'], [4, -47, 'b'], [-5, -48, 'c'], [36, -30, 'c']]
      .forEach(([x, z, k], i) => this.addCrate(`w${i}`, x, z, k, M));

    // Frei liegende Farbkristalle
    [[-41, 12], [40, 18], [24, -52], [-14, -64]].forEach(([x, z], i) => this.addCrystal(`k${i}`, x, z));

    // Boss-Lichtung: Ring aus Riesenpilzen mit Eingang im Süden
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(Math.sin(a) - 1) < 0.15 && Math.cos(a) > -0.1) continue;
      const x = this.area.CLEARING.x + Math.cos(a) * this.area.CLEARING.r, z = this.area.CLEARING.z + Math.sin(a) * this.area.CLEARING.r;
      if (z > this.area.CLEARING.z + 8) continue;
      this.add(P.bigMushroom(M, 1.4, 0x9b59d0), x, z);
      this.circle(x, z, 0.7, 5);
    }
    this.addChest('lichtung', 0, -67, { coins: 80, items: { grosstrank: 2 } }, M);
  }

  /**
   * Streuung von Bäumen, Pilzen, Blumen und Büschen im Wald. `A` ist das Waldgebiet (für die
   * Vorschau im Dorf ist es gebiet('wald')). `keep(x, z)` bestimmt, was tatsächlich gebaut wird.
   * Alle Zufallszahlen werden immer gezogen, auch für verworfene Stellen, damit der Wald in
   * beiden Gebieten identisch aussieht.
   */
  forestScatter(A, keep = () => true) {
    const M = this.fM;
    const rnd = seeded(42);
    const blocked = (x, z) =>
      pathDist(A.PATHS, x, z) < 3.3 ||
      dist2(x, z, A.LAKE.x, A.LAKE.z) < A.LAKE.r + 2.5 ||
      dist2(x, z, A.CLEARING.x, A.CLEARING.z) < A.CLEARING.r + 1 ||
      (Math.abs(x - A.RUIN.x) < A.RUIN.half + 4 && Math.abs(z - A.RUIN.z) < A.RUIN.half + 4) ||
      dist2(x, z, A.SHRINE.x, A.SHRINE.z) < 7 ||
      dist2(x, z, 15, -18) < 6;
    const placed = [];
    for (let i = 0; i < 420 && placed.length < 190; i++) {
      const x = A.BOUNDS.minX + 1 + rnd() * (A.BOUNDS.maxX - A.BOUNDS.minX - 2);
      const z = A.BOUNDS.minZ + 1 + rnd() * (A.VILLAGE_Z - 3 - A.BOUNDS.minZ);
      if (blocked(x, z) || placed.some(([px, pz]) => dist2(x, z, px, pz) < 2.6)) continue;
      // Begegnungsorte frei halten (Zahlen aus data/enemies.js grob übernommen)
      placed.push([x, z]);
      const kept = keep(x, z);
      const r = rnd();
      const s = 0.8 + rnd() * 0.6;
      if (r < 0.45) {
        const rot = rnd() * 6;
        if (kept) this.add(P.tree(M, 'fir', s), x, z, rot);
        this.circle(x, z, 0.45 * s, 6);
      } else if (r < 0.78) {
        const kind = rnd() < 0.2 ? 'autumn' : 'round';
        const rot = rnd() * 6;
        if (kept) this.add(P.tree(M, kind, s), x, z, rot);
        this.circle(x, z, 0.45 * s, 6);
      } else if (r < 0.9) {
        const color = rnd() < 0.5 ? 0xd8343b : 0x9b59d0;
        if (kept) this.add(P.bigMushroom(M, s, color), x, z);
        this.circle(x, z, 0.5 * s, 4);
      } else {
        if (kept) this.add(P.rock(M, s), x, z);
        this.circle(x, z, 0.6 * s, 0.9);
      }
    }
    const colors = [0xff6b8b, 0xffd23f, 0x7fe7ff, 0xffffff];
    for (let i = 0; i < 160; i++) {
      const x = A.BOUNDS.minX + rnd() * (A.BOUNDS.maxX - A.BOUNDS.minX);
      const z = A.BOUNDS.minZ + rnd() * (A.VILLAGE_Z - A.BOUNDS.minZ - 2);
      if (pathDist(A.PATHS, x, z) < 2.2 || dist2(x, z, A.LAKE.x, A.LAKE.z) < A.LAKE.r + 0.5) continue;
      if (keep(x, z)) this.add(P.flower(M, colors[i % colors.length]), x, z);
    }
    for (let i = 0; i < 40; i++) {
      const x = A.BOUNDS.minX + rnd() * (A.BOUNDS.maxX - A.BOUNDS.minX);
      const z = A.BOUNDS.minZ + rnd() * (A.VILLAGE_Z - A.BOUNDS.minZ - 2);
      if (blocked(x, z)) continue;
      const s = 0.7 + rnd() * 0.5;
      if (keep(x, z)) this.add(P.bush(M, s), x, z);
    }
  }

  /* ------------------------------ Besondere Orte ------------------------------ */

  buildSpecials() {
    const M = this.fM;
    // Ruine mit rissiger Mauer (Konrad)
    const { x: rx, z: rz, half } = this.area.RUIN;
    const wallN = this.add(P.stoneWall(M, half * 2 + 0.6), rx, rz - half);
    const wallS = this.add(P.stoneWall(M, half * 2 + 0.6), rx, rz + half);
    const wallE = this.add(P.stoneWall(M, half * 2), rx + half, rz, Math.PI / 2);
    wallN; wallS; wallE;
    this.box(rx, rz - half, half * 2 + 0.6, 0.6, 2);
    this.box(rx, rz + half, half * 2 + 0.6, 0.6, 2);
    this.box(rx + half, rz, 0.6, half * 2, 2);
    // Westwand: zwei feste Stücke + rissiges Mittelstück
    const seg = (half * 2 - 2.4) / 2;
    this.add(P.stoneWall(M, seg), rx - half, rz - half + seg / 2, Math.PI / 2);
    this.add(P.stoneWall(M, seg), rx - half, rz + half - seg / 2, Math.PI / 2);
    this.box(rx - half, rz - half + seg / 2, 0.6, seg, 2);
    this.box(rx - half, rz + half - seg / 2, 0.6, seg, 2);
    const cracked = this.add(P.stoneWall(M, 2.4, 1.8, true), rx - half, rz, Math.PI / 2);
    const crackCol = this.box(rx - half, rz, 0.6, 2.4, 2);
    this.specials.wall = { x: rx - half - 0.8, z: rz, group: cracked, collider: crackCol, needs: 'konrad', done: false };
    [[rx - 5.5, rz - 5], [rx - 5.5, rz + 5], [rx + 5, rz + 5.5], [rx + 5, rz - 5.5]].forEach(([x, z], i) => {
      this.add(P.column(M, 2 + (i % 2), i % 2 === 1), x, z);
      this.circle(x, z, 0.5, 4);
    });
    this.addChest('ruine', rx + 1, rz, { coins: 50, crystals: 1, items: { grosstrank: 1 } }, M, -Math.PI / 2);

    // Schrein mit magischer Barriere (Mira)
    const { x: sx, z: sz } = this.area.SHRINE;
    const plat = mesh(new THREE.CylinderGeometry(4, 4.2, 0.16, 28), M(0xcfc8b8, { roughness: 0.8 }), sx, 0.05, sz);
    this.scene.add(plat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const x = sx + Math.cos(a) * 3.6, z = sz + Math.sin(a) * 3.6;
      this.add(P.column(M, 2.2), x, z);
      this.circle(x, z, 0.5, 4);
    }
    const statue = makeFigure({ skin: 0xbdb8ad, shirt: 0xa8a397, pants: 0x96918a, hairStyle: 'long', hair: 0x8f8a80, hat: 'wizard', hatColor: 0x8f8a80, weapon: 'staff', scale: 1.3 });
    this.add(statue.root, sx, sz - 3.2);
    this.circle(sx, sz - 3.2, 0.5, 4);
    this.addChest('schrein', sx, sz, { coins: 40, crystals: 1, items: { phoenix: 1 } }, M);
    const dome = barrierAt(this, sx, sz);
    this.specials.barrier = { x: sx, z: sz + 3.2, mesh: dome, collider: this.circle(sx, sz, 2.6, 6), needs: 'mira', done: false };

    // See mit Insel und versteckten Trittsteinen (Wren)
    const island = mesh(new THREE.CylinderGeometry(this.area.LAKE.island, this.area.LAKE.island + 0.3, 0.2, 24), M(0x6fae4a), this.area.LAKE.x, -0.02, this.area.LAKE.z);
    this.scene.add(island);
    this.add(P.tree(M, 'round', 0.8), this.area.LAKE.x - 1.5, this.area.LAKE.z - 1.2);
    this.circle(this.area.LAKE.x - 1.5, this.area.LAKE.z - 1.2, 0.4, 5);
    this.addChest('insel', this.area.LAKE.x + 0.5, this.area.LAKE.z + 0.6, { coins: 60, crystals: 1, items: { energietrank: 2 } }, M, Math.PI / 2);
    const tracks = this.add(P.footprints(M), this.area.STONES.x1 + 1.6, this.area.STONES.z + 1.8, Math.PI / 2 + 0.2);
    const stones = new THREE.Group();
    for (let x = this.area.STONES.x1 - 0.6; x > this.area.STONES.x0; x -= 1.6) {
      const st = mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.3, 10), M(0xa39e92, { roughness: 0.9 }), x, -0.6, this.area.STONES.z + (Math.random() - 0.5) * 0.3);
      stones.add(st);
    }
    this.scene.add(stones);
    this.specials.stones = { x: this.area.STONES.x1 + 1.4, z: this.area.STONES.z, group: stones, tracks, needs: 'wren', done: false };

    // Wrens Lager: Ring aus kleinen Pilzen
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.add(P.bigMushroom(M, 0.4, 0xd8343b), 15 + Math.cos(a) * 4.5, -18 + Math.sin(a) * 4.5);
    }
  }

  /* ------------------------------ Interaktive Objekte ------------------------------ */

  addCrate(id, x, z, kind, M) {
    const g = kind === 'b' ? P.barrel(M) : P.crate(M);
    this.add(g, x, z, Math.random() * 0.5);
    if (this.visualOnly) return;
    const col = this.circle(x, z, 0.5, 1);
    this.crates.push({ id, x, z, group: g, collider: col, alive: true });
  }

  addChest(id, x, z, loot, M, rotY = 0) {
    const { group, lid } = P.chest(M);
    this.add(group, x, z, rotY);
    if (this.visualOnly) return;
    const col = this.circle(x, z, 0.6, 1);
    this.chests.push({ id, x, z, group, lid, loot, collider: col, opened: false });
  }

  addCrystal(id, x, z) {
    const m = P.crystalMesh();
    m.position.set(x, 0.9, z);
    this.scene.add(m);
    this.crystals.push({ id, x, z, mesh: m, taken: false });
  }

  /** Wendet den gespeicherten Zustand an (zerstörte Kisten, geöffnete Truhen, ...). */
  applyState(state) {
    for (const c of this.crates) if (state.removed[c.id]) this.removeCrate(c);
    for (const c of this.chests) if (state.flags['chest_' + c.id]) this.openChestVisual(c, true);
    for (const c of this.crystals) if (state.removed[c.id]) { c.taken = true; c.mesh.visible = false; }
    if (state.flags.wallBroken) this.breakWall(true);
    if (state.flags.barrierOpen) this.openBarrier(true);
    if (state.flags.stonesRevealed) this.revealStones(true);
    this.setGray(state.flags.bossDefeated ? 0 : 0.78);
  }

  removeCrate(c) {
    c.alive = false;
    c.group.visible = false;
    c.collider.active = false;
  }

  openChestVisual(c, instant = false) {
    c.opened = true;
    if (instant) c.lid.rotation.x = -1.9;
  }

  breakWall(instant = false) {
    const w = this.specials.wall;
    w.done = true;
    w.collider.active = false;
    if (instant) { w.group.visible = false; return; }
    w.group.children.forEach((b, i) => {
      b.userData.v = new THREE.Vector3((Math.random() - 0.8) * 4, 3 + Math.random() * 3, (Math.random() - 0.5) * 4);
      b.userData.delay = i * 0.01;
    });
    let t = 0;
    const fn = (_, dt) => {
      t += dt;
      w.group.children.forEach((b) => {
        b.userData.v.y -= 15 * dt;
        b.position.addScaledVector(b.userData.v, dt);
        b.rotation.x += dt * 3;
        if (b.position.y < 0.2) { b.position.y = 0.2; b.userData.v.set(0, 0, 0); }
      });
      if (t > 3) this.animated.splice(this.animated.indexOf(fn), 1);
    };
    this.animated.push(fn);
  }

  openBarrier(instant = false) {
    const b = this.specials.barrier;
    b.done = true;
    b.collider.active = false;
    if (instant) { b.mesh.visible = false; return; }
    let t = 0;
    const fn = (_, dt) => {
      t += dt;
      b.mesh.scale.setScalar(1 + t * 0.6);
      b.mesh.material.opacity = Math.max(0, 0.35 - t * 0.3);
      if (t > 1.2) { b.mesh.visible = false; this.animated.splice(this.animated.indexOf(fn), 1); }
    };
    this.animated.push(fn);
  }

  revealStones(instant = false) {
    const s = this.specials.stones;
    s.done = true;
    this.stonesRevealed = true;
    s.tracks.visible = false;
    if (instant) { s.group.children.forEach((c) => (c.position.y = 0)); return; }
    let t = 0;
    const fn = (_, dt) => {
      t += dt;
      s.group.children.forEach((c, i) => (c.position.y = lerp(-0.6, 0, Math.min(1, Math.max(0, t * 1.5 - i * 0.25)))));
      if (t > 3) this.animated.splice(this.animated.indexOf(fn), 1);
    };
    this.animated.push(fn);
  }

  /** Graue Flut: 0 = volle Farbe, 1 = komplett grau (nur der Wald). */
  setGray(k) {
    this.gray = k;
    for (const t of this.tintables) t.mat.color.copy(t.base).lerp(t.gray, k);
    const c = new THREE.Color();
    const touched = new Set();
    for (const g of this.groundForest) {
      c.copy(g.base).lerp(g.gray, k);
      g.mesh.setColorAt(g.i, c);
      touched.add(g.mesh);
    }
    touched.forEach((m) => (m.instanceColor.needsUpdate = true));
  }

  /** Nebel wird im grauen Wald dichter und farbloser. */
  updateAtmosphere(px, pz) {
    const inForest = Math.min(1, Math.max(0, (this.area.VILLAGE_Z + 4 - pz) / 14));
    const k = inForest * this.gray;
    this.scene.fog.color.copy(this.skyColor).lerp(this.grayFogColor, k);
    this.scene.background.copy(this.scene.fog.color);
    this.scene.fog.near = lerp(40, 14, k);
    this.scene.fog.far = lerp(110, 60, k);
  }

  update(t, dt) {
    for (const c of this.crystals) {
      if (c.taken) continue;
      c.mesh.rotation.y = t * 1.5;
      c.mesh.position.y = 0.9 + Math.sin(t * 2 + c.x) * 0.15;
    }
    if (this.specials.barrier && !this.specials.barrier.done) {
      this.specials.barrier.mesh.material.emissiveIntensity = 0.5 + Math.sin(t * 3) * 0.2;
    }
    for (const fn of [...this.animated]) fn(t, dt);
  }
}

function barrierAt(world, x, z) {
  const dome = P.barrierDome(2.6);
  dome.position.set(x, 0, z);
  world.scene.add(dome);
  return dome;
}
