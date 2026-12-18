import * as THREE from 'three';
import { mesh } from '../characters/Figure.js';

/**
 * Bausteine der Diorama-Welt. Jede Funktion bekommt eine Material-Fabrik `M(color, extra)`,
 * damit die Welt Materialien des Waldes später entsättigen (Graue Flut) und wieder einfärben kann.
 */

export function tree(M, kind, s = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 8), M(0x7a4f2a), 0, 0.7, 0));
  if (kind === 'fir') {
    const c = M(0x2f7d47);
    g.add(mesh(new THREE.ConeGeometry(1.3, 1.6, 10), c, 0, 1.9, 0));
    g.add(mesh(new THREE.ConeGeometry(1.0, 1.4, 10), c, 0, 2.7, 0));
    g.add(mesh(new THREE.ConeGeometry(0.7, 1.1, 10), c, 0, 3.4, 0));
  } else {
    const c = M(kind === 'autumn' ? 0xe0902f : 0x4caf50);
    g.add(mesh(new THREE.SphereGeometry(1.15, 14, 10), c, 0, 2.2, 0));
    g.add(mesh(new THREE.SphereGeometry(0.8, 12, 8), c, 0.6, 2.7, 0.2));
    g.add(mesh(new THREE.SphereGeometry(0.75, 12, 8), c, -0.5, 2.8, -0.3));
    if (kind === 'apple') {
      const a = M(0xe23b3b);
      [[0.8, 2.0, 0.6], [-0.7, 2.3, 0.7], [0.2, 1.8, 1.0], [0.9, 2.6, -0.4]].forEach(([x, y, z]) => g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), a, x, y, z)));
    }
  }
  g.scale.setScalar(s);
  return g;
}

export function bigMushroom(M, s = 1, color = 0xd8343b) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.45, 1.6, 12), M(0xf3ead8), 0, 0.8, 0));
  const cap = mesh(new THREE.SphereGeometry(1.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(color), 0, 1.55, 0);
  cap.scale.y = 0.6;
  g.add(cap);
  const w = M(0xffffff);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const d = mesh(new THREE.SphereGeometry(0.17, 8, 6), w, Math.cos(a) * 0.75, 1.95, Math.sin(a) * 0.75);
    d.scale.y = 0.4;
    g.add(d);
  }
  g.scale.setScalar(s);
  return g;
}

export function flower(M, color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), M(0x3d8b3d), 0, 0.25, 0));
  const p = M(color);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(mesh(new THREE.SphereGeometry(0.1, 6, 5), p, Math.cos(a) * 0.12, 0.52, Math.sin(a) * 0.12));
  }
  g.add(mesh(new THREE.SphereGeometry(0.08, 6, 5), M(0xffd23f), 0, 0.54, 0));
  g.children.forEach((c) => (c.castShadow = false));
  return g;
}

export function bush(M, s = 1) {
  const g = new THREE.Group();
  const c = M(0x3f9a45);
  g.add(mesh(new THREE.SphereGeometry(0.7, 10, 8), c, 0, 0.45, 0));
  g.add(mesh(new THREE.SphereGeometry(0.5, 10, 8), c, 0.55, 0.35, 0.1));
  g.add(mesh(new THREE.SphereGeometry(0.5, 10, 8), c, -0.5, 0.35, -0.1));
  g.scale.setScalar(s);
  return g;
}

export function rock(M, s = 1) {
  const r = mesh(new THREE.DodecahedronGeometry(0.7, 0), M(0x9a9a94, { roughness: 0.85, flatShading: true }), 0, 0.35, 0);
  r.scale.set(s, s * 0.7, s);
  r.rotation.y = Math.random() * 3;
  return r;
}

/** Haus aus Klötzchen-Wänden mit Satteldach. */
export function house(M, { w = 5, d = 4, h = 2.6, wall = 0xf4ead5, roof = 0xc8463d, door = 0x7a4f2a } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, d), M(wall), 0, h / 2, 0));
  // Ziegel-Andeutung: horizontale Fugen
  for (let y = 0.5; y < h; y += 0.5) g.add(mesh(new THREE.BoxGeometry(w + 0.02, 0.03, d + 0.02), M(0xd9ccb2), 0, y, 0));
  // Dreiecksprisma entlang der x-Achse, Spitze nach oben
  const R = (d + 0.7) / 1.732;
  const roofGeo = new THREE.CylinderGeometry(R, R, w + 0.5, 3, 1);
  roofGeo.rotateZ(Math.PI / 2);
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.scale(1, 0.8, 1);
  g.add(mesh(roofGeo, M(roof), 0, h + R * 0.4, 0));
  g.add(mesh(new THREE.BoxGeometry(0.9, 1.5, 0.1), M(door), 0, 0.75, d / 2 + 0.03));
  g.add(mesh(new THREE.SphereGeometry(0.06, 6, 6), M(0xe8c547), 0.3, 0.75, d / 2 + 0.1));
  const win = M(0x9fd3f5, { emissive: 0x223344 });
  [-1, 1].forEach((sx) => {
    if (w > 3) {
      g.add(mesh(new THREE.BoxGeometry(0.7, 0.7, 0.08), win, sx * w * 0.3, 1.5, d / 2 + 0.03));
      g.add(mesh(new THREE.BoxGeometry(0.85, 0.1, 0.14), M(0xffffff), sx * w * 0.3, 1.12, d / 2 + 0.05));
    }
  });
  return g;
}

export function tower(M, { r = 2.2, h = 5, wall = 0xe8e0f5, roof = 0x6a35a8 } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r, h, 20), M(wall), 0, h / 2, 0));
  g.add(mesh(new THREE.ConeGeometry(r + 0.5, 3, 20), M(roof), 0, h + 1.5, 0));
  g.add(mesh(new THREE.OctahedronGeometry(0.3), M(0xfff1a0, { emissive: 0x887700 }), 0, h + 3.3, 0));
  g.add(mesh(new THREE.BoxGeometry(0.9, 1.6, 0.2), M(0x7a4f2a), 0, 0.8, r - 0.02));
  const win = M(0xffe9a8, { emissive: 0x554400 });
  [1.8, 3.4].forEach((y, i) => {
    const a = i * 1.2 + 0.6;
    const wdw = mesh(new THREE.BoxGeometry(0.5, 0.7, 0.1), win, Math.sin(a) * r, y, Math.cos(a) * r);
    wdw.rotation.y = a;
    g.add(wdw);
  });
  return g;
}

export function fence(M, len) {
  const g = new THREE.Group();
  const wood = M(0xb07a45);
  const n = Math.max(2, Math.round(len / 1.2) + 1);
  for (let i = 0; i < n; i++) g.add(mesh(new THREE.BoxGeometry(0.15, 0.8, 0.15), wood, -len / 2 + (i * len) / (n - 1), 0.4, 0));
  g.add(mesh(new THREE.BoxGeometry(len, 0.1, 0.08), wood, 0, 0.55, 0));
  g.add(mesh(new THREE.BoxGeometry(len, 0.1, 0.08), wood, 0, 0.3, 0));
  return g;
}

export function crate(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), M(0xc48a4a), 0, 0.45, 0));
  const edge = M(0x8a5a2b);
  [[0, 0.02], [0, 0.88]].forEach(([, y]) => g.add(mesh(new THREE.BoxGeometry(0.94, 0.1, 0.94), edge, 0, y + 0.02, 0)));
  const x = mesh(new THREE.BoxGeometry(1.15, 0.1, 0.02), edge, 0, 0.45, 0.46);
  x.rotation.z = Math.PI / 4;
  g.add(x);
  return g;
}

export function barrel(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.0, 14), M(0xa86b38), 0, 0.5, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.5, 14), M(0xa86b38), 0, 0.5, 0));
  const band = M(0x555555, { metalness: 0.4 });
  [0.15, 0.85].forEach((y) => g.add(mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.06, 14), band, 0, y, 0)));
  return g;
}

export function chest(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), M(0x9b5e2c), 0, 0.3, 0));
  const lid = new THREE.Group();
  lid.position.set(0, 0.6, -0.35);
  const top = mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 12, 1, false, 0, Math.PI), M(0xb36f35), 0, 0, 0.35);
  top.rotation.z = Math.PI / 2;
  lid.add(top);
  lid.add(mesh(new THREE.BoxGeometry(0.2, 0.25, 0.08), M(0xe8c547, { metalness: 0.5 }), 0, 0.02, 0.72));
  g.add(lid);
  g.add(mesh(new THREE.BoxGeometry(1.14, 0.08, 0.74), M(0xe8c547, { metalness: 0.5 }), 0, 0.58, 0));
  return { group: g, lid };
}

export function crystalMesh(color = 0x7fe7ff) {
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.35),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1 }),
  );
  m.scale.y = 1.6;
  m.castShadow = true;
  return m;
}

export function coinMesh() {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0xffd23f, metalness: 0.6, roughness: 0.25, emissive: 0x553f00 }),
  );
  m.rotation.x = Math.PI / 2;
  return m;
}

export function well(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.9, 16, 1, true), M(0xa7a7a0, { side: THREE.DoubleSide }), 0, 0.45, 0));
  g.add(mesh(new THREE.TorusGeometry(1.1, 0.12, 8, 20), M(0x8d8d86), 0, 0.9, 0).rotateX(Math.PI / 2));
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.1, 16), M(0x4fa3e0, { emissive: 0x0a2a44 }), 0, 0.5, 0));
  [-1, 1].forEach((s) => g.add(mesh(new THREE.BoxGeometry(0.15, 1.8, 0.15), M(0x7a4f2a), s * 1.0, 1.3, 0)));
  const roof = mesh(new THREE.ConeGeometry(1.5, 0.9, 4), M(0xc8463d), 0, 2.5, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return g;
}

export function stall(M, color = 0xe94f64) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.6, 1.0, 1.0), M(0xb07a45), 0, 0.5, 0));
  [-1.2, 1.2].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), M(0x8a5a2b), x, 1.2, -0.4)));
  for (let i = 0; i < 5; i++) {
    g.add(mesh(new THREE.BoxGeometry(0.56, 0.08, 1.5), M(i % 2 ? 0xffffff : color), -1.12 + i * 0.56, 2.45, 0.05));
  }
  const pot = M(0x9b59d0, { emissive: 0x220033 });
  [-0.8, -0.3, 0.3, 0.8].forEach((x, i) => g.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), i % 2 ? pot : M(0xe23b3b), x, 1.12, 0.1)));
  return g;
}

export function anvil(M) {
  const g = new THREE.Group();
  const iron = M(0x4a4d55, { metalness: 0.6, roughness: 0.35 });
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.4), iron, 0, 0.25, 0));
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.25, 0.45), iron, 0, 0.62, 0));
  g.add(mesh(new THREE.ConeGeometry(0.2, 0.4, 6), iron, 0.65, 0.62, 0).rotateZ(-Math.PI / 2));
  return g;
}

/** Steinmauer-Segment. cracked = rissig (kann von Konrad aufgebrochen werden). */
export function stoneWall(M, w, h = 1.8, cracked = false) {
  const g = new THREE.Group();
  const stone = M(cracked ? 0x8f8a80 : 0xa39e92, { roughness: 0.9 });
  const rows = Math.round(h / 0.45);
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? 0.45 : 0;
    for (let x = -w / 2 + off; x < w / 2 - 0.05; x += 0.9) {
      const bw = Math.min(0.86, w / 2 - x);
      if (bw < 0.1) continue;
      g.add(mesh(new THREE.BoxGeometry(bw, 0.41, 0.6), stone, x + bw / 2, 0.22 + r * 0.45, 0));
    }
  }
  if (cracked) {
    const crack = M(0x2a2622);
    [[-0.3, 0.9, 0.6], [0.2, 0.6, -0.5], [0.1, 1.3, 0.9]].forEach(([x, y, rz]) => {
      const c = mesh(new THREE.BoxGeometry(0.9, 0.06, 0.05), crack, x, y, 0.32);
      c.rotation.z = rz;
      g.add(c);
    });
  }
  return g;
}

export function column(M, h = 2.5, broken = false) {
  const g = new THREE.Group();
  const s = M(0xd8d2c4, { roughness: 0.8 });
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), s, 0, 0.15, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.33, h, 10), s, 0, h / 2 + 0.3, 0));
  if (!broken) g.add(mesh(new THREE.BoxGeometry(0.8, 0.25, 0.8), s, 0, h + 0.4, 0));
  return g;
}

export function barrierDome(r = 2.6) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xc58cff, emissive: 0x8a3cff, emissiveIntensity: 0.6, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
  );
  return m;
}

export function footprints(M) {
  const g = new THREE.Group();
  const m = M(0x4a3a2a);
  for (let i = 0; i < 6; i++) {
    const f = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 8), m, (i % 2 ? 0.2 : -0.2), 0.02, -i * 0.6);
    f.scale.z = 1.6;
    f.castShadow = false;
    g.add(f);
  }
  return g;
}

export function signpost(M, color = 0xe8c547) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 2, 8), M(0x7a4f2a), 0, 1, 0));
  g.add(mesh(new THREE.BoxGeometry(1.3, 0.4, 0.08), M(color), 0.4, 1.7, 0));
  return g;
}

export function tent(M, color = 0xd9b26a) {
  const g = new THREE.Group();
  const t = mesh(new THREE.ConeGeometry(1.8, 2.2, 4), M(color), 0, 1.1, 0);
  t.rotation.y = Math.PI / 4;
  g.add(t);
  g.add(mesh(new THREE.BoxGeometry(0.8, 1.2, 0.05), M(0x3a2a1a), 0, 0.6, 1.25));
  return g;
}

export function campfire(M) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const l = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), M(0x6b4a2b), 0, 0.1, 0);
    l.rotation.z = Math.PI / 2;
    l.rotation.y = (i / 4) * Math.PI;
    g.add(l);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 8), new THREE.MeshBasicMaterial({ color: 0xffa63a }));
  flame.position.y = 0.45;
  g.add(flame);
  g.userData.flame = flame;
  return g;
}
