// Personagens procedurais do Banana Game (rebuild) — silhueta primeiro.
// Herói: banana extrudada (crescente legível de lado) com rosto, braços,
// pernas e tênis articulados. Monstros híbridos fofos corpo+cabeça.
// Zero assets; materiais compartilhados em cache.

import * as THREE from 'three';

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.62, flat = false): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${flat}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, flatShading: flat });
    matCache.set(key, m);
  }
  return m;
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}
const sphere = (r: number, w = 20, h = 16) => new THREE.SphereGeometry(r, w, h);
const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 12);
const cone = (r: number, h: number, seg = 14) => new THREE.ConeGeometry(r, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

function eye(r: number, iris = '#1f2937'): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(sphere(r, 16, 12), mat('#ffffff', 0.35)));
  g.add(mesh(sphere(r * 0.55, 14, 10), mat(iris, 0.3), 0, 0, r * 0.72));
  g.add(mesh(sphere(r * 0.2, 8, 8), mat('#ffffff', 0.2), r * 0.22, r * 0.3, r * 1.05));
  return g;
}

/** Silhueta crescente de banana extrudada — lê de longe, de lado. */
export function bananaBodyGeometry(scale = 1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Crescente: curva externa e interna encontrando nas pontas.
  s.moveTo(-0.34, 0.62);
  s.bezierCurveTo(-0.52, 0.18, -0.46, -0.42, -0.08, -0.66);
  s.bezierCurveTo(0.12, -0.78, 0.34, -0.72, 0.4, -0.52);
  s.bezierCurveTo(0.18, -0.44, 0.02, -0.1, 0.02, 0.3);
  s.bezierCurveTo(0.02, 0.52, 0.1, 0.66, 0.2, 0.74);
  s.bezierCurveTo(0.02, 0.8, -0.2, 0.76, -0.34, 0.62);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.42, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 3, curveSegments: 24,
  });
  geo.translate(0, 0, -0.21);
  geo.scale(scale, scale, scale);
  return geo;
}

export interface HeroRig {
  group: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group; armR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  peel: THREE.Group;
  eyes: THREE.Group;
}

export function makeHero(skinColor = '#ffd23f', accent = '#ef4444'): HeroRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.78;
  group.add(body);

  const banana = mesh(bananaBodyGeometry(0.92), mat(skinColor, 0.5));
  banana.castShadow = true;
  body.add(banana);
  // Quina central clara (brilho da casca)
  const ridge = mesh(capsule(0.045, 0.85), mat('#fff3b0', 0.45), -0.3, 0, 0.26);
  ridge.rotation.z = 0.32;
  body.add(ridge);
  // Talo
  const stem = mesh(capsule(0.07, 0.16), mat('#65a30d', 0.7), -0.12, 0.74, 0);
  stem.rotation.z = -0.5;
  body.add(stem);
  // Cascas abertas no topo (3 abas)
  const peel = new THREE.Group();
  peel.position.set(-0.05, 0.62, 0);
  for (let i = 0; i < 3; i++) {
    const flap = mesh(cone(0.13, 0.42, 10), mat('#facc15', 0.55), 0, 0.16, 0);
    const pivot = new THREE.Group();
    pivot.rotation.z = -0.7 + i * 0.55;
    pivot.rotation.y = (i - 1) * 0.7;
    flap.scale.z = 0.45;
    pivot.add(flap);
    peel.add(pivot);
  }
  body.add(peel);

  // Rosto grande, expressivo
  const eyes = new THREE.Group();
  const eL = eye(0.105); eL.position.set(-0.16, 0.28, 0.3);
  const eR = eye(0.105); eR.position.set(0.13, 0.3, 0.3);
  eyes.add(eL, eR);
  body.add(eyes);
  const cheekL = mesh(sphere(0.075, 12, 10), mat('#fda4af', 0.8), -0.3, 0.08, 0.3);
  cheekL.scale.set(1, 0.7, 0.4);
  const cheekR = cheekL.clone(); cheekR.position.x = 0.28;
  body.add(cheekL, cheekR);
  const mouth = mesh(new THREE.TorusGeometry(0.09, 0.028, 8, 16, Math.PI), mat('#7c2d12', 0.6), -0.01, 0.1, 0.34);
  mouth.rotation.z = Math.PI;
  body.add(mouth);
  // Lenço/acessório da skin
  const scarf = mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 20), mat(accent, 0.75), -0.02, -0.32, 0.02);
  scarf.rotation.x = Math.PI / 2.25;
  scarf.scale.set(1, 1, 0.8);
  body.add(scarf);

  const mkArm = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 0.12, 0.02);
    const arm = mesh(capsule(0.075, 0.3), mat('#facc15', 0.6), 0, -0.2, 0);
    const glove = mesh(sphere(0.115, 14, 12), mat('#ffffff', 0.55), 0, -0.42, 0);
    glove.castShadow = true;
    pivot.add(arm, glove);
    pivot.rotation.z = side * 0.35;
    body.add(pivot);
    return pivot;
  };
  const mkLeg = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.34, 0);
    const leg = mesh(capsule(0.085, 0.18), mat('#facc15', 0.6), 0, -0.13, 0);
    const shoe = new THREE.Group();
    shoe.position.set(0.05, -0.3, 0);
    const shoeBody = mesh(sphere(0.15, 16, 12), mat(accent, 0.5));
    shoeBody.scale.set(1.45, 0.72, 0.95);
    shoeBody.castShadow = true;
    const sole = mesh(box(0.42, 0.07, 0.26), mat('#ffffff', 0.6), 0.02, -0.09, 0);
    shoe.add(shoeBody, sole);
    pivot.add(leg, shoe);
    group.add(pivot);
    return pivot;
  };

  return { group, body, armL: mkArm(-1), armR: mkArm(1), legL: mkLeg(-1), legR: mkLeg(1), peel, eyes };
}

export function makePineapple(): THREE.Group {
  const g = new THREE.Group();
  // Corpo oval com textura xadrez gerada em canvas
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5;
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 1.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  const bodyMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
  const body = mesh(sphere(0.52, 24, 20), bodyMat, 0, 0.62, 0);
  body.scale.set(0.88, 1.18, 0.88);
  body.castShadow = true;
  g.add(body);
  // Coroa de folhas
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(cone(0.11, 0.62, 8), mat(i % 2 ? '#16a34a' : '#22c55e', 0.6), 0, 1.42, 0);
    const pivot = new THREE.Group();
    pivot.position.y = 1.18;
    leaf.position.y = 0.28;
    leaf.scale.z = 0.4;
    pivot.rotation.z = (i - 3) * 0.34;
    pivot.rotation.y = (i % 3 - 1) * 0.5;
    pivot.add(leaf);
    g.add(pivot);
  }
  const eL = eye(0.085); eL.position.set(-0.17, 0.82, 0.42);
  const eR = eye(0.085); eR.position.set(0.17, 0.82, 0.42);
  g.add(eL, eR);
  const mouth = mesh(new THREE.TorusGeometry(0.08, 0.024, 8, 16, Math.PI), mat('#7c2d12', 0.6), 0, 0.62, 0.46);
  mouth.rotation.z = Math.PI;
  g.add(mouth);
  for (const side of [-1, 1] as const) {
    const arm = mesh(capsule(0.06, 0.26), mat('#d97706', 0.65), side * 0.52, 0.72, 0);
    arm.rotation.z = side * -0.9;
    arm.name = side < 0 ? 'armL' : 'armR';
    g.add(arm);
    const foot = mesh(sphere(0.13, 14, 10), mat('#92400e', 0.65), side * 0.22, 0.07, 0.08);
    foot.scale.set(1.3, 0.55, 1);
    g.add(foot);
  }
  return g;
}

// --- Monstros híbridos: corpo de um animal, cabeça de outro, fofos ---
export interface MonsterLook { body: string; head: string; accent: string; name: string }
export const MONSTER_LOOKS: MonsterLook[] = [
  { body: '#84cc16', head: '#ef4444', accent: '#a3e635', name: 'Lagartixa-Mosca' },
  { body: '#f59e0b', head: '#1f2937', accent: '#fde68a', name: 'Larva-Aranha' },
  { body: '#475569', head: '#65a30d', accent: '#93c5fd', name: 'Mosca-Lagartixa' },
  { body: '#22c55e', head: '#92400e', accent: '#fde68a', name: 'Sapo-Coruja' },
  { body: '#9ca3af', head: '#f59e0b', accent: '#e5e7eb', name: 'Mosquito-Larva' },
  { body: '#16a34a', head: '#b45309', accent: '#facc15', name: 'Cobra-Macaco' },
  { body: '#1f2937', head: '#6b7280', accent: '#a855f7', name: 'Aranha-Mosquito' },
  { body: '#6d28d9', head: '#22c55e', accent: '#c084fc', name: 'Morcego-Sapo' },
  { body: '#b45309', head: '#16a34a', accent: '#fde68a', name: 'Macaco-Cobra' },
  { body: '#f59e0b', head: '#1f2937', accent: '#111827', name: 'Onça-Aranha' },
  { body: '#9a3412', head: '#d97706', accent: '#facc15', name: 'Escorpião-Leão' },
  { body: '#15803d', head: '#d97706', accent: '#facc15', name: 'Jacaré-Leão' },
  { body: '#27272a', head: '#65a30d', accent: '#a16207', name: 'Gorila Abacaxi Podre' },
];

export interface MonsterRig { group: THREE.Group; body: THREE.Group; head: THREE.Group; limbs: THREE.Group[]; wings: THREE.Group[] }

export function makeMonster(kind: number, scale = 1): MonsterRig {
  const look = MONSTER_LOOKS[kind % MONSTER_LOOKS.length];
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.52;
  group.add(body);
  const limbs: THREE.Group[] = [];
  const wings: THREE.Group[] = [];

  const torso = mesh(sphere(0.46, 22, 18), mat(look.body, 0.7));
  torso.scale.set(1.15, 0.92, 0.9);
  torso.castShadow = true;
  body.add(torso);
  const belly = mesh(sphere(0.34, 18, 14), mat('#fff7e0', 0.8), 0.08, -0.12, 0.22);
  belly.scale.set(1, 0.9, 0.65);
  body.add(belly);
  // Rabo
  const tail = mesh(cone(0.14, 0.62, 10), mat(look.body, 0.7), -0.62, 0.02, 0);
  tail.rotation.z = 1.85;
  body.add(tail);
  // Espinhos/escamas nas costas
  for (let i = 0; i < 3; i++) {
    const spike = mesh(cone(0.1, 0.26, 8), mat(look.accent, 0.6), -0.3 + i * 0.28, 0.42 - Math.abs(i - 1) * 0.06, 0);
    spike.rotation.z = -0.25;
    body.add(spike);
  }
  // Perninhas
  for (const [lx, lz] of [[-0.3, 0.22], [0.3, 0.22], [-0.3, -0.22], [0.3, -0.22]] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.34, lz);
    const leg = mesh(capsule(0.085, 0.2), mat(look.body, 0.7), 0, -0.16, 0);
    const foot = mesh(sphere(0.11, 12, 10), mat(look.accent, 0.65), 0.05, -0.32, 0);
    foot.scale.set(1.35, 0.6, 1);
    pivot.add(leg, foot);
    group.add(pivot);
    limbs.push(pivot);
  }
  // Asas translúcidas (híbridos voadores ganham sempre — charme)
  for (const side of [-1, 1] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(-0.1, 0.82, side * 0.3);
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd', roughness: 0.25, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
    });
    const wing = mesh(sphere(0.34, 16, 12), wingMat, -0.14, 0.1, side * 0.3);
    wing.scale.set(1.25, 0.55, 0.16);
    pivot.add(wing);
    group.add(pivot);
    wings.push(pivot);
  }

  // Cabeça do outro animal
  const head = new THREE.Group();
  head.position.set(0.48, 0.92, 0);
  group.add(head);
  const skull = mesh(sphere(0.34, 22, 18), mat(look.head, 0.65));
  skull.castShadow = true;
  head.add(skull);
  const muzzle = mesh(sphere(0.2, 16, 12), mat('#fff7e0', 0.8), 0.2, -0.1, 0.12);
  muzzle.scale.set(1.05, 0.75, 0.9);
  head.add(muzzle);
  const nose = mesh(sphere(0.07, 12, 10), mat('#1f2937', 0.5), 0.38, -0.04, 0.14);
  head.add(nose);
  // Dentes
  for (const dz of [-0.08, 0.1]) {
    const tooth = mesh(cone(0.04, 0.13, 8), mat('#ffffff', 0.4), 0.34, -0.22, 0.12 + dz);
    tooth.rotation.x = Math.PI;
    head.add(tooth);
  }
  const eL = eye(0.095, '#7c2d12'); eL.position.set(0.14, 0.14, 0.27);
  const eR = eye(0.095, '#7c2d12'); eR.position.set(0.3, 0.16, 0.05);
  eR.rotation.y = 0.7;
  head.add(eL, eR);
  // Orelhas/chifres conforme o híbrido
  const earKind = kind % 3;
  for (const side of [-1, 1] as const) {
    if (earKind === 0) {
      const ear = mesh(cone(0.11, 0.3, 10), mat(look.head, 0.65), -0.05, 0.36, side * 0.2);
      ear.rotation.x = side * 0.35;
      head.add(ear);
    } else if (earKind === 1) {
      const ear = mesh(sphere(0.13, 14, 12), mat(look.accent, 0.65), -0.08, 0.3, side * 0.24);
      ear.scale.set(0.7, 1, 0.45);
      head.add(ear);
    } else {
      const horn = mesh(cone(0.07, 0.34, 10), mat('#fef3c7', 0.5), -0.02, 0.4, side * 0.18);
      horn.rotation.x = side * 0.5;
      head.add(horn);
    }
  }
  // Juba para leões (kind 10, 11)
  if (kind === 10 || kind === 11) {
    const mane = mesh(new THREE.TorusGeometry(0.36, 0.17, 10, 20), mat('#b45309', 0.85, true), -0.06, 0.02, 0);
    mane.rotation.y = Math.PI / 2.4;
    head.add(mane);
  }
  group.scale.setScalar(scale);
  return { group, body, head, limbs, wings };
}

export function makeRobot(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = mat('#e2e8f0', 0.35);
  const accent = mat('#38bdf8', 0.4);
  const torso = mesh(sphere(0.42, 22, 18), bodyMat, 0, 0.85, 0);
  torso.scale.set(1, 1.08, 0.88);
  torso.castShadow = true;
  g.add(torso);
  const bellyLight = mesh(sphere(0.16, 16, 12), new THREE.MeshStandardMaterial({
    color: '#7dd3fc', emissive: '#0ea5e9', emissiveIntensity: 0.9, roughness: 0.3,
  }), 0, 0.8, 0.36);
  g.add(bellyLight);
  const head = mesh(sphere(0.34, 22, 18), bodyMat, 0, 1.52, 0);
  head.castShadow = true;
  g.add(head);
  const visor = mesh(sphere(0.27, 20, 16), mat('#0f172a', 0.25), 0, 1.54, 0.14);
  visor.scale.set(1, 0.72, 0.72);
  g.add(visor);
  for (const side of [-1, 1] as const) {
    const eyeDot = mesh(sphere(0.055, 12, 10), new THREE.MeshStandardMaterial({
      color: '#a5f3fc', emissive: '#22d3ee', emissiveIntensity: 1.6,
    }), side * 0.12, 1.58, 0.36);
    g.add(eyeDot);
    const ear = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 14), accent, side * 0.36, 1.52, 0);
    ear.rotation.z = Math.PI / 2;
    g.add(ear);
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 1.05, 0);
    arm.name = side < 0 ? 'armL' : 'armR';
    const limb = mesh(capsule(0.08, 0.3), bodyMat, 0, -0.22, 0);
    const hand = mesh(sphere(0.11, 14, 12), accent, 0, -0.46, 0);
    arm.add(limb, hand);
    arm.rotation.z = side * 0.4;
    g.add(arm);
  }
  const antenna = mesh(capsule(0.025, 0.24), accent, 0, 1.98, 0);
  const antennaBall = mesh(sphere(0.07, 12, 10), new THREE.MeshStandardMaterial({
    color: '#fde047', emissive: '#eab308', emissiveIntensity: 1.2,
  }), 0, 2.16, 0);
  antennaBall.name = 'antennaBall';
  g.add(antenna, antennaBall);
  const base = mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.22, 18), accent, 0, 0.32, 0);
  g.add(base);
  return g;
}

export function makeCoinBanana(): THREE.Group {
  const g = new THREE.Group();
  const b = mesh(bananaBodyGeometry(0.34), new THREE.MeshStandardMaterial({
    color: '#ffd23f', roughness: 0.35, emissive: '#b45309', emissiveIntensity: 0.25,
  }));
  g.add(b);
  const stem = mesh(capsule(0.03, 0.07), mat('#65a30d', 0.7), -0.05, 0.28, 0);
  stem.rotation.z = -0.5;
  g.add(stem);
  return g;
}

export function makeCrate(gift: string): THREE.Group {
  const g = new THREE.Group();
  const color = ({ heart: '#f472b6', star: '#fde047', wings: '#7dd3fc', magnet: '#f87171', triple: '#fb923c', shield: '#34d399' } as Record<string,string>)[gift] ?? '#fbbf24';
  const bodyMesh = mesh(box(0.85, 0.85, 0.85), mat(color, 0.55));
  bodyMesh.castShadow = true;
  g.add(bodyMesh);
  const frame = mesh(box(0.92, 0.16, 0.92), mat('#92400e', 0.7), 0, 0.36, 0);
  const frame2 = mesh(box(0.92, 0.16, 0.92), mat('#92400e', 0.7), 0, -0.36, 0);
  g.add(frame, frame2);
  const emblem = mesh(bananaBodyGeometry(0.42), mat('#fff7e0', 0.5), 0, 0.02, 0.46);
  g.add(emblem);
  return g;
}

export function makeSpring(): THREE.Group {
  const g = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.18, 18), mat('#64748b', 0.5), 0, 0.09, 0);
  const pad = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 18), mat('#ef4444', 0.45), 0, 0.34, 0);
  pad.name = 'pad';
  const ring = mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 20), mat('#facc15', 0.4), 0, 0.24, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(base, pad, ring);
  return g;
}

export function makeFlag(accent: string): THREE.Group {
  const g = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 10), mat('#e2e8f0', 0.4), 0, 1.7, 0);
  const ball = mesh(sphere(0.12, 14, 12), mat('#ffd23f', 0.35), 0, 3.48, 0);
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0); flagShape.lineTo(1.25, -0.32); flagShape.lineTo(0, -0.68); flagShape.closePath();
  const flag = mesh(new THREE.ExtrudeGeometry(flagShape, { depth: 0.05, bevelEnabled: false }), mat(accent, 0.6), 0.05, 3.3, 0);
  flag.name = 'flag';
  g.add(pole, ball, flag);
  return g;
}

/** Porta de madeira com arco — entrada da sala secreta. */
export function makeDoor(accent: string): THREE.Group {
  const g = new THREE.Group();
  const frame = mesh(box(1.5, 2.5, 0.28), mat('#92400e', 0.75), 0, 1.25, -0.55);
  const arch = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.28, 20, 1, false, 0, Math.PI), mat('#92400e', 0.75), 0, 2.5, -0.55);
  arch.rotation.x = Math.PI / 2; arch.rotation.z = Math.PI / 2;
  const panel = mesh(box(1.18, 2.24, 0.16), mat('#b45309', 0.7), 0, 1.12, -0.42);
  panel.name = 'panel';
  const glow = mesh(box(1.3, 2.36, 0.06), new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 0.55, transparent: true, opacity: 0.5,
  }), 0, 1.18, -0.62);
  const knob = mesh(sphere(0.09, 12, 10), mat('#fde047', 0.35), 0.42, 1.12, -0.28);
  const sign = mesh(bananaBodyGeometry(0.4), mat('#fff7e0', 0.5), 0, 1.95, -0.3);
  g.add(glow, frame, arch, panel, knob, sign);
  return g;
}
