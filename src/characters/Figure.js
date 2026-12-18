import * as THREE from 'three';

/**
 * Spielzeugfiguren-Baukasten.
 * Eigene Figuren mit typischen Spielzeug-Proportionen: großer Kopf, einfacher Körper, C-Hände.
 * Alles aus Grundformen – kein externes Modell nötig.
 */

const matCache = new Map();
export function plastic(color, extra = {}) {
  const key = color + '|' + JSON.stringify(extra);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0, ...extra }));
  }
  return matCache.get(key);
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const SKIN = 0xf7d2ad;
const BLACK = plastic(0x1d1d22);

// Geteilte Geometrien
const G = {
  leg: (() => { const g = new THREE.BoxGeometry(0.21, 0.5, 0.26); g.translate(0, -0.25, 0); return g; })(),
  foot: (() => { const g = new THREE.BoxGeometry(0.22, 0.1, 0.33); g.translate(0, -0.5, 0.035); return g; })(),
  hips: new THREE.BoxGeometry(0.46, 0.14, 0.27),
  torso: (() => { const g = new THREE.CylinderGeometry(0.255, 0.235, 0.56, 18); g.scale(1, 1, 0.62); return g; })(),
  arm: (() => { const g = new THREE.CylinderGeometry(0.075, 0.082, 0.44, 10); g.translate(0, -0.22, 0); return g; })(),
  hand: (() => { const g = new THREE.TorusGeometry(0.06, 0.032, 8, 14, Math.PI * 1.55); g.rotateX(Math.PI / 2); return g; })(),
  head: (() => { const g = new THREE.SphereGeometry(0.3, 28, 20); g.scale(1, 1.08, 0.95); return g; })(),
  eye: new THREE.SphereGeometry(0.036, 10, 8),
  smile: (() => { const g = new THREE.TorusGeometry(0.07, 0.014, 6, 14, Math.PI); g.rotateZ(Math.PI); return g; })(),
  neck: new THREE.CylinderGeometry(0.09, 0.1, 0.08, 10),
};

function addHair(head, style, color) {
  const m = plastic(color);
  // Oberteil – Gesicht bleibt frei
  head.add(mesh(new THREE.SphereGeometry(0.335, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.4), m, 0, 0.02, 0));
  // Hinterkopf
  head.add(mesh(new THREE.SphereGeometry(0.338, 28, 16, Math.PI, Math.PI, 0, Math.PI * 0.72), m, 0, 0.02, -0.005));
  if (style === 'long') {
    head.add(mesh(new THREE.BoxGeometry(0.54, 0.5, 0.14), m, 0, -0.22, -0.2));
  } else if (style === 'pony') {
    const tail = mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 10), m, 0, -0.05, -0.38);
    tail.rotation.x = -0.5;
    head.add(tail);
  }
}

function addHat(head, hat, color) {
  if (hat === 'helmet') {
    const metal = plastic(0xb9c2cc, { metalness: 0.55, roughness: 0.3 });
    head.add(mesh(new THREE.SphereGeometry(0.355, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.43), metal, 0, 0.02, 0));
    head.add(mesh(new THREE.SphereGeometry(0.358, 28, 16, Math.PI, Math.PI, 0, Math.PI * 0.7), metal, 0, 0.02, 0));
    const plume = mesh(new THREE.ConeGeometry(0.07, 0.35, 10), plastic(0xd8343b), 0, 0.48, -0.05);
    plume.rotation.x = -0.35;
    head.add(plume);
  } else if (hat === 'wizard') {
    const m = plastic(color ?? 0x6a35a8);
    head.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 28), m, 0, 0.24, 0));
    const cone = mesh(new THREE.ConeGeometry(0.3, 0.7, 24), m, 0, 0.6, -0.04);
    cone.rotation.x = -0.18;
    head.add(cone);
    head.add(mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.06, 24), plastic(0xf2d16b), 0, 0.28, 0));
    const star = mesh(new THREE.OctahedronGeometry(0.06), plastic(0xfff1a0, { emissive: 0x665500 }), 0.12, 0.55, 0.22);
    head.add(star);
  } else if (hat === 'hood') {
    const m = plastic(color ?? 0x2f6f3c);
    head.add(mesh(new THREE.SphereGeometry(0.37, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), m, 0, 0.02, -0.01));
    head.add(mesh(new THREE.SphereGeometry(0.372, 28, 16, Math.PI, Math.PI, 0, Math.PI * 0.75), m, 0, 0.02, -0.02));
    const tip = mesh(new THREE.ConeGeometry(0.12, 0.3, 10), m, 0, 0.18, -0.42);
    tip.rotation.x = -1.9;
    head.add(tip);
  }
}

function makeWeapon(kind) {
  const g = new THREE.Group();
  if (kind === 'sword') {
    const blade = plastic(0xdfe6ee, { metalness: 0.6, roughness: 0.25 });
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.75, 0.025), blade, 0, 0.5, 0));
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.1, 4), blade, 0, 0.92, 0));
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.05, 0.06), plastic(0xe8c547), 0, 0.1, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8), plastic(0x5a3a22), 0, 0, 0));
    g.rotation.x = Math.PI / 2;
  } else if (kind === 'staff') {
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.3, 8), plastic(0x7a4f2a), 0, 0.3, 0));
    g.add(mesh(new THREE.OctahedronGeometry(0.11), plastic(0xc58cff, { emissive: 0x6a2bb0, emissiveIntensity: 0.6 }), 0, 1.0, 0));
    g.userData.tip = new THREE.Vector3(0, 1.0, 0);
  } else if (kind === 'bow') {
    const wood = plastic(0x8a5a2b);
    const arc = mesh(new THREE.TorusGeometry(0.42, 0.028, 6, 22, Math.PI), wood);
    arc.rotation.z = -Math.PI / 2;
    g.add(arc);
    g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.84, 4), plastic(0xeeeeee)));
    g.rotation.y = Math.PI / 2;
  } else if (kind === 'club') {
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.07, 1.1, 10), plastic(0x6b4a2b), 0, 0.45, 0));
    g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), plastic(0x4b8a3a), 0.08, 0.85, 0.1));
    g.rotation.x = Math.PI / 2;
  }
  return g;
}

function makeShield(color) {
  const g = new THREE.Group();
  const disc = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24), plastic(color));
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  const rim = mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 24), plastic(0xe8c547));
  g.add(rim);
  const emblem = mesh(new THREE.OctahedronGeometry(0.1), plastic(0xe8c547), 0, 0, 0.04);
  emblem.scale.z = 0.3;
  g.add(emblem);
  return g;
}

/**
 * Baut eine Spielzeugfigur.
 * @returns {{root:THREE.Group, body, head, armL, armR, legL, legR, handL, handR, height:number, kind:'figure'}}
 */
export function makeFigure(o = {}) {
  const skin = plastic(o.skin ?? SKIN);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const pants = plastic(o.pants ?? 0x444444);
  const shoes = plastic(o.shoes ?? 0x3b2a1e);
  const legL = mesh(G.leg, pants, -0.115, 0.6, 0);
  const legR = mesh(G.leg, pants, 0.115, 0.6, 0);
  legL.add(mesh(G.foot, shoes));
  legR.add(mesh(G.foot, shoes));
  body.add(legL, legR);
  body.add(mesh(G.hips, pants, 0, 0.64, 0));

  const shirt = plastic(o.shirt ?? 0xcc3333);
  body.add(mesh(G.torso, shirt, 0, 0.98, 0));
  if (o.accent) {
    body.add(mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.06, 18).scale(1, 1, 0.64), plastic(o.accent), 0, 0.74, 0));
  }
  body.add(mesh(G.neck, skin, 0, 1.28, 0));

  const armMat = plastic(o.sleeves ?? o.shirt ?? 0xcc3333);
  const mkArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(0.31 * side, 1.2, 0);
    arm.rotation.z = 0.12 * side;
    arm.add(mesh(G.arm, armMat));
    const hand = new THREE.Group();
    hand.position.y = -0.48;
    hand.add(mesh(G.hand, skin));
    arm.add(hand);
    body.add(arm);
    return [arm, hand];
  };
  const [armL, handL] = mkArm(-1);
  const [armR, handR] = mkArm(1);

  const head = new THREE.Group();
  head.position.y = 1.58;
  head.add(mesh(G.head, skin));
  head.add(mesh(G.eye, BLACK, -0.1, 0.04, 0.27));
  head.add(mesh(G.eye, BLACK, 0.1, 0.04, 0.27));
  head.add(mesh(G.smile, BLACK, 0, -0.06, 0.27));
  if (o.beard) head.add(mesh(new THREE.ConeGeometry(0.22, 0.45, 10), plastic(o.beard), 0, -0.3, 0.18));
  if (o.hairStyle) addHair(head, o.hairStyle, o.hair ?? 0x5a3a22);
  if (o.hat) addHat(head, o.hat, o.hatColor);
  body.add(head);

  if (o.weapon) {
    const w = makeWeapon(o.weapon);
    if (o.weapon === 'bow') handL.add(w);
    else handR.add(w);
  }
  if (o.offhand === 'shield') {
    const s = makeShield(o.shirt ?? 0x3f6fc4);
    s.position.set(-0.05, -0.28, 0.16);
    armL.add(s);
  }

  root.scale.setScalar(o.scale ?? 1);
  return { root, body, head, armL, armR, legL, legR, handL, handR, height: 1.95 * (o.scale ?? 1), kind: 'figure' };
}

/* ---------------------------------- Gegner ---------------------------------- */

function makePilzling() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.6, 16), plastic(0xf3ead8), 0, 0.42, 0));
  const cap = mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastic(0xd8343b), 0, 0.68, 0);
  cap.scale.y = 0.75;
  body.add(cap);
  const dot = plastic(0xffffff);
  [[0.2, 0.95, 0.25], [-0.25, 0.9, 0.2], [0, 1.06, -0.1], [0.32, 0.82, -0.2], [-0.3, 0.86, -0.25]].forEach(([x, y, z]) => {
    const d = mesh(new THREE.SphereGeometry(0.09, 10, 8), dot, x, y, z);
    d.scale.y = 0.5;
    body.add(d);
  });
  body.add(mesh(G.eye, BLACK, -0.1, 0.5, 0.29), mesh(G.eye, BLACK, 0.1, 0.5, 0.29));
  const brow = mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), BLACK, 0, 0.58, 0.3);
  brow.rotation.z = 0.05;
  body.add(brow);
  const legL = mesh(new THREE.SphereGeometry(0.1, 10, 8), plastic(0xc9b89a), -0.14, 0.08, 0.05);
  const legR = mesh(new THREE.SphereGeometry(0.1, 10, 8), plastic(0xc9b89a), 0.14, 0.08, 0.05);
  root.add(legL, legR);
  return { root, body, legL, legR, height: 1.2, kind: 'hopper' };
}

function makeKaefer() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const shell = mesh(new THREE.SphereGeometry(0.55, 20, 14), plastic(0x2a6b7a, { metalness: 0.3, roughness: 0.25 }), 0, 0.5, -0.05);
  shell.scale.set(0.9, 0.65, 1.15);
  body.add(shell);
  body.add(mesh(new THREE.BoxGeometry(0.02, 0.4, 1.1), BLACK, 0, 0.82, -0.05));
  const head = mesh(new THREE.SphereGeometry(0.26, 14, 10), plastic(0x1d3a44), 0, 0.45, 0.6);
  body.add(head);
  const horn = mesh(new THREE.ConeGeometry(0.07, 0.4, 8), plastic(0xe8d7a0), 0, 0.66, 0.78);
  horn.rotation.x = 0.6;
  body.add(horn);
  body.add(mesh(G.eye, plastic(0xffd23f, { emissive: 0x664400 }), -0.12, 0.5, 0.82), mesh(G.eye, plastic(0xffd23f, { emissive: 0x664400 }), 0.12, 0.5, 0.82));
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const l = mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.5, 6), BLACK, side * 0.5, 0.25, -0.35 + (i % 3) * 0.35);
    l.rotation.z = side * 0.7;
    body.add(l);
    legs.push(l);
  }
  return { root, body, legs, height: 1.1, kind: 'crawler' };
}

function makeIrrlicht() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const core = mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x5fd8ff, emissiveIntensity: 1.2, roughness: 0.2 }), 0, 1.2, 0);
  core.castShadow = false;
  body.add(core);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), new THREE.MeshBasicMaterial({ color: 0x9ee8ff, transparent: true, opacity: 0.25, depthWrite: false }));
  halo.position.y = 1.2;
  body.add(halo);
  const tail = mesh(new THREE.ConeGeometry(0.25, 0.7, 14), new THREE.MeshBasicMaterial({ color: 0x9ee8ff, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.75, 0);
  tail.rotation.x = Math.PI;
  tail.castShadow = false;
  body.add(tail);
  body.add(mesh(G.eye, BLACK, -0.1, 1.24, 0.3), mesh(G.eye, BLACK, 0.1, 1.24, 0.3));
  return { root, body, halo, height: 1.8, kind: 'floater' };
}

function makeMoosgolem() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const stone = plastic(0x8d8f86, { roughness: 0.8 });
  const moss = plastic(0x5f9e3f, { roughness: 0.7 });
  const legL = mesh(new THREE.BoxGeometry(0.4, 0.6, 0.45), stone, -0.3, 0.3, 0);
  const legR = mesh(new THREE.BoxGeometry(0.4, 0.6, 0.45), stone, 0.3, 0.3, 0);
  body.add(legL, legR);
  body.add(mesh(new THREE.BoxGeometry(1.2, 0.9, 0.8), stone, 0, 1.05, 0));
  body.add(mesh(new THREE.BoxGeometry(1.25, 0.18, 0.85), moss, 0, 1.55, 0));
  const head = mesh(new THREE.BoxGeometry(0.6, 0.5, 0.55), stone, 0, 1.85, 0.05);
  body.add(head);
  body.add(mesh(new THREE.BoxGeometry(0.62, 0.12, 0.57), moss, 0, 2.12, 0.05));
  const glow = plastic(0xb6ff6a, { emissive: 0x66cc22, emissiveIntensity: 1 });
  body.add(mesh(new THREE.BoxGeometry(0.1, 0.08, 0.05), glow, -0.13, 1.88, 0.34), mesh(new THREE.BoxGeometry(0.1, 0.08, 0.05), glow, 0.13, 1.88, 0.34));
  const armL = new THREE.Group(); armL.position.set(-0.75, 1.4, 0);
  const armR = new THREE.Group(); armR.position.set(0.75, 1.4, 0);
  armL.add(mesh(new THREE.BoxGeometry(0.35, 0.9, 0.4), stone, 0, -0.4, 0));
  armR.add(mesh(new THREE.BoxGeometry(0.35, 0.9, 0.4), stone, 0, -0.4, 0));
  body.add(armL, armR);
  return { root, body, legL, legR, armL, armR, height: 2.3, kind: 'figure' };
}

function makeStaubwolf() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const fur = plastic(0x8e8a94);
  const dark = plastic(0x5c5862);
  body.add(mesh(new THREE.BoxGeometry(0.6, 0.55, 1.2), fur, 0, 0.75, 0));
  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.7);
  head.add(mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), fur));
  head.add(mesh(new THREE.BoxGeometry(0.28, 0.22, 0.3), dark, 0, -0.08, 0.35));
  head.add(mesh(new THREE.ConeGeometry(0.1, 0.25, 4), dark, -0.16, 0.3, -0.05), mesh(new THREE.ConeGeometry(0.1, 0.25, 4), dark, 0.16, 0.3, -0.05));
  head.add(mesh(G.eye, plastic(0xff5a3c, { emissive: 0x991100 }), -0.12, 0.08, 0.26), mesh(G.eye, plastic(0xff5a3c, { emissive: 0x991100 }), 0.12, 0.08, 0.26));
  body.add(head);
  const tail = mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.6, 8), fur, 0, 0.95, -0.75);
  tail.rotation.x = -0.9;
  body.add(tail);
  const legs = [];
  [[-0.2, 0.4], [0.2, 0.4], [-0.2, -0.4], [0.2, -0.4]].forEach(([x, z]) => {
    const l = mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), dark, x, 0.25, z);
    body.add(l);
    legs.push(l);
  });
  return { root, body, legs, tail, height: 1.4, kind: 'quadruped' };
}

function makeMoosbart() {
  const f = makeFigure({ skin: 0x7fae5a, shirt: 0x6b4a2b, pants: 0x4a3420, hairStyle: 'bowl', hair: 0x3f7a2c, beard: 0x4f8f35, weapon: 'club', scale: 2.3 });
  // Moosflecken auf den Schultern
  const moss = plastic(0x4f8f35);
  f.body.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), moss, -0.28, 1.25, 0));
  f.body.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), moss, 0.28, 1.25, 0));
  // Grimmige Augenbrauen
  const brow = mesh(new THREE.BoxGeometry(0.34, 0.05, 0.04), BLACK, 0, 0.13, 0.28);
  f.head.add(brow);
  f.kind = 'figure';
  return f;
}

const MAKERS = {
  pilzling: makePilzling,
  kaefer: makeKaefer,
  irrlicht: makeIrrlicht,
  moosgolem: makeMoosgolem,
  staubwolf: makeStaubwolf,
  moosbart: makeMoosbart,
};

export function makeEnemyModel(model) {
  return MAKERS[model]();
}

/** Einfache Lauf- und Leerlaufanimation für alle Modelltypen. move: 0..1 */
export function animateModel(f, t, move = 0) {
  const s = Math.sin(t * 10);
  switch (f.kind) {
    case 'figure':
      if (f.legL) {
        f.legL.rotation.x = s * 0.6 * move;
        f.legR.rotation.x = -s * 0.6 * move;
      }
      if (f.armL && !f.lockArms) {
        f.armL.rotation.x = -s * 0.5 * move;
        f.armR.rotation.x = s * 0.5 * move;
      }
      f.body.position.y = Math.abs(s) * 0.05 * move + Math.sin(t * 2) * 0.01;
      break;
    case 'hopper':
      f.body.position.y = Math.abs(Math.sin(t * (move ? 9 : 3))) * (move ? 0.25 : 0.06);
      f.body.scale.y = 1 - Math.abs(Math.cos(t * (move ? 9 : 3))) * 0.06;
      break;
    case 'crawler':
      f.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 14 + i) * 0.4 * (move + 0.15)));
      f.body.position.y = Math.sin(t * 3) * 0.02;
      break;
    case 'floater':
      f.body.position.y = Math.sin(t * 2.5) * 0.15;
      f.halo.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
      break;
    case 'quadruped':
      f.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 12 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.6 * move));
      f.tail.rotation.z = Math.sin(t * 8) * 0.3;
      f.body.position.y = Math.abs(s) * 0.04 * move;
      break;
  }
}
