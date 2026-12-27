// Mundo "diorama de plataforma 3D" (pedido do Odair, 27/12 noite, com
// referência de plataforma moderna de console: céu azul vivo, camadas
// de colinas pastel, nuvens fofas, grama recortada, árvore florida e
// profundidade de maquete). Elementos próprios da selva/banana — nada
// de assets ou personagens de terceiros: árvore de bananeira florida,
// tronco oco de bambu, caixotes de madeira com emblema de banana e
// blocos de terracota ao fundo. Tudo procedural, sombreamento suave
// (brinquedo polido, não low-poly facetado) e instanciado onde repete
// (recortes de grama, pontinhos da terra, flores do campo) para o
// celular não pagar centenas de draw calls.

import * as THREE from 'three';
import type { Box3D } from './logic';

export interface WonderOptions {
  level: number;
  accent: string;
  platformMode: boolean;
  rand: () => number;
}

const smooth = (color: string, rough = 0.62) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.0 });
const basic = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, fog: true });

function ball(r: number, color: string, x: number, y: number, z: number, sy = 1, sx = 1): THREE.Mesh<THREE.SphereGeometry, THREE.Material> {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), smooth(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, 1);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** Nuvem fofa de base achatada (maquete), não esfera solta. */
function puffyCloud(rand: () => number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const puffs: Array<[number, number, number]> = [
    [-1.5, 0, 0.95], [-0.6, 0.32, 1.25], [0.45, 0.42, 1.4], [1.45, 0.05, 1.0], [0, -0.12, 1.15],
  ];
  for (const [x, y, r] of puffs) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(r, 18, 12),
      basic('#ffffff', 0.96),
    );
    p.position.set(x, y, (rand() - 0.5) * 0.5);
    p.scale.y = 0.62;
    g.add(p);
  }
  // Sombra azulada embaixo: volume sem custar luz.
  const shade = new THREE.Mesh(new THREE.SphereGeometry(1.7, 18, 12), basic('#bfdbfe', 0.55));
  shade.position.set(0.1, -0.34, -0.15);
  shade.scale.set(1.25, 0.32, 0.8);
  g.add(shade);
  g.scale.setScalar(scale);
  return g;
}

/** Árvore-herói: tronco curvo, copa redonda florida e bananas penduradas. */
function heroBananaTree(rand: () => number): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.4, 0),
    new THREE.Vector3(0.32, 1.1, 0),
    new THREE.Vector3(-0.18, 2.4, 0),
    new THREE.Vector3(0.28, 3.6, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.34, 10), smooth('#8a5a33', 0.8));
  trunk.castShadow = false;
  g.add(trunk);
  const greens = ['#0f766e', '#14957b', '#17a589', '#0d9488', '#14b8a6'];
  const blobs: Array<[number, number, number, number]> = [
    [0.3, 4.55, 0, 1.55], [-0.95, 4.15, 0.2, 1.05], [1.55, 4.2, -0.1, 1.1],
    [-0.35, 5.25, -0.2, 1.0], [1.05, 5.3, 0.25, 0.95], [0.35, 4.0, 0.75, 0.9],
  ];
  blobs.forEach(([x, y, z, r], i) => g.add(ball(r, greens[i % greens.length], x, y, z, 0.88)));
  // Flores azuis/rosas salpicadas na copa + cachos de banana amarelos.
  const flowerGeo = new THREE.SphereGeometry(0.13, 10, 8);
  const flowers = new THREE.InstancedMesh(flowerGeo, smooth('#ffffff', 0.5), 42);
  const dummy = new THREE.Object3D();
  const cols = ['#38bdf8', '#f472b6', '#ffffff', '#facc15'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 42; i++) {
    const [bx, by, bz, br] = blobs[i % blobs.length];
    const a = rand() * Math.PI * 2;
    const up = rand() * 0.9 - 0.25;
    dummy.position.set(bx + Math.cos(a) * br * 0.92, by + up * br, bz + Math.abs(Math.sin(a)) * br * 0.75 + 0.25);
    dummy.scale.setScalar(0.8 + rand() * 0.7);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, cols[i % cols.length]);
  }
  flowers.castShadow = false;
  g.add(flowers);
  for (let i = 0; i < 5; i++) {
    const bunch = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 8, 12, Math.PI * 0.95), smooth('#fde047', 0.45));
      b.rotation.z = Math.PI * 0.95 + (j - 1) * 0.35;
      b.position.x = (j - 1) * 0.16;
      bunch.add(b);
    }
    bunch.position.set(-0.9 + i * 0.62, 3.55 + (i % 2) * 0.35, 0.85);
    g.add(bunch);
  }
  return g;
}

/** Tronco oco de bambu deitado (o "túnel" da selva, decorativo ao fundo). */
function bambooLog(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 3.4, 20, 1, true), smooth('#22c55e', 0.5));
  body.rotation.z = Math.PI / 2;
  g.add(body);
  for (const x of [-1.7, -0.55, 0.55, 1.7]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.07, 10, 24), smooth('#16a34a', 0.5));
    ring.position.x = x;
    ring.rotation.y = Math.PI / 2;
    g.add(ring);
  }
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20), basic('#14532d'));
  mouth.position.x = 1.71;
  mouth.rotation.y = Math.PI / 2;
  g.add(mouth);
  const shine = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 3.3, 20, 1, true, 0.5, 0.55),
    basic('#bbf7d0', 0.5));
  shine.rotation.z = Math.PI / 2;
  g.add(shine);
  return g;
}

/** Caixote de madeira com emblema de banana + blocos de terracota ao fundo. */
function backdropBlocks(rand: () => number): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), smooth('#f59e0b', 0.55));
  crate.add(box);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 1.02), smooth('#b45309', 0.6));
  frame.position.y = 0.42; crate.add(frame);
  const frame2 = frame.clone(); frame2.position.y = -0.42; crate.add(frame2);
  const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.09, 8, 14, Math.PI * 0.95), smooth('#fef08a', 0.4));
  emblem.rotation.z = Math.PI * 0.95;
  emblem.position.set(0, 0.05, 0.52);
  crate.add(emblem);
  crate.position.set(-6.6, 3.1, -2.6);
  g.add(crate);
  for (let i = 0; i < 3; i++) {
    const brick = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.8), smooth(i === 1 ? '#c2410c' : '#ea580c', 0.75));
    brick.position.set(-8.3 + i * 0.98, 3.0, -2.6);
    g.add(brick);
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.07, 0.82), smooth('#9a3412', 0.8));
    groove.position.copy(brick.position);
    g.add(groove);
  }
  void rand;
  return g;
}

/**
 * Monta a camada diorama sobre o mundo já construído: fundo em camadas
 * (mesas pastel → colinas → campo florido), nuvens, árvore-herói,
 * tronco de bambu, blocos ao fundo, recorte de grama + terra pontilhada
 * na frente das plataformas e faixa de primeiro plano na base da tela.
 * Só visual: nenhuma colisão nova (decoração atrás/na frente da pista).
 */
export function buildWonderWorld(world: THREE.Group, boxes: Box3D[], opts: WonderOptions): void {
  const { level, accent, platformMode, rand } = opts;
  const g = new THREE.Group();
  g.name = 'wonderWorld';
  const warm = level >= 5 && level <= 6 || level >= 9;
  const hillFar = warm ? '#fda4af' : '#a5b4fc';
  const hillMid = warm ? '#86efac' : '#7dd3fc';
  const hillNear = level >= 8 ? '#365314' : '#4ade80';

  // Mesas/montanhas pastel bem ao fundo (silhueta, sem detalhe).
  for (let i = 0; i < 5; i++) {
    const w = 7 + rand() * 6;
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.36, w * 0.55, 5.5 + rand() * 3.5, 7),
      basic(i % 2 ? hillFar : '#c4b5fd', 0.85));
    mesa.position.set(-24 + i * 12 + rand() * 4, 1.2, -34 - rand() * 5);
    g.add(mesa);
  }
  // Três bandas de colinas: longe pálida → perto saturada (parallax).
  const bands: Array<[number, number, string, number]> = [
    [-26, -3.4, hillMid, 6.5],
    [-20, -3.9, level >= 8 ? '#166534' : '#34d399', 5.2],
    [-14.5, -4.3, hillNear, 4.2],
  ];
  for (const [z, y, color, r] of bands) {
    for (let i = 0; i < 6; i++) {
      const hill = ball(r * (0.8 + rand() * 0.5), color, -22 + i * 8.5 + rand() * 3, y, z + (rand() - 0.5) * 2, 0.52, 1.35);
      hill.material = basic(color, z < -22 ? 0.9 : 1);
      g.add(hill);
    }
  }
  // Campo florido na banda do meio: pontinhos coloridos instanciados.
  const meadow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 6), smooth('#ffffff', 0.5), 130);
  const dummy = new THREE.Object3D();
  const meadowCols = ['#ffffff', '#f9a8d4', '#fde047', '#93c5fd', accent].map((c) => new THREE.Color(c));
  for (let i = 0; i < 130; i++) {
    dummy.position.set(-20 + rand() * 40, -2.15 + rand() * 0.9, -12.5 - rand() * 4.5);
    dummy.scale.set(1, 0.6, 1);
    dummy.updateMatrix();
    meadow.setMatrixAt(i, dummy.matrix);
    meadow.setColorAt(i, meadowCols[i % meadowCols.length]);
  }
  meadow.castShadow = false;
  g.add(meadow);

  // Nuvens fofas grandes + riscos finos de vento no céu.
  for (let i = 0; i < 5; i++) {
    const cloud = puffyCloud(rand, 1.1 + rand() * 0.9);
    cloud.position.set(-19 + i * 9.5 + rand() * 3, 8.6 + rand() * 3.2, -21 - rand() * 6);
    g.add(cloud);
  }
  for (let i = 0; i < 4; i++) {
    const streak = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), basic('#ffffff', 0.5));
    streak.scale.set(4.5 + rand() * 3, 0.32, 0.6);
    streak.position.set(-16 + i * 10 + rand() * 4, 10.5 + rand() * 2.5, -26);
    streak.rotation.z = -0.08;
    g.add(streak);
  }

  // Árvore-herói à direita e tronco de bambu à esquerda, atrás da pista.
  const tree = heroBananaTree(rand);
  tree.position.set(7.4, -0.5, -3.6);
  tree.scale.setScalar(1.12);
  g.add(tree);
  const log = bambooLog();
  log.position.set(3.4, -0.55, -3.1);
  g.add(log);
  g.add(backdropBlocks(rand));

  // Recorte de grama (semicírculos) + terra pontilhada na frente de
  // cada plataforma: é a assinatura visual da referência.
  const scallopPos: Array<[number, number, number, number]> = [];
  const dotPos: Array<[number, number, number, number]> = [];
  for (const b of boxes) {
    const frontZ = b.cz + b.d / 2 + 0.1;
    const n = Math.max(2, Math.floor(b.w / 0.52));
    for (let i = 0; i <= n; i++) {
      scallopPos.push([b.cx - b.w / 2 + (i / n) * b.w, b.top - 0.17, frontZ, 0.21]);
    }
    const dots = Math.floor(b.w * 2.2);
    for (let i = 0; i < dots; i++) {
      dotPos.push([
        b.cx + (rand() - 0.5) * Math.max(0.5, b.w - 0.4),
        b.top - 0.75 - rand() * 1.5,
        frontZ - 0.02,
        0.1 + rand() * 0.13,
      ]);
    }
  }
  const scallops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), smooth('#ffffff', 0.55), scallopPos.length);
  const grassCols = ['#22c55e', '#16a34a', '#4ade80'].map((c) => new THREE.Color(c));
  scallopPos.forEach(([x, y, z, r], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(r, r * 0.82, r * 0.7);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    scallops.setMatrixAt(i, dummy.matrix);
    scallops.setColorAt(i, grassCols[i % grassCols.length]);
  });
  scallops.receiveShadow = true;
  g.add(scallops);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), smooth('#ffffff', 0.85), dotPos.length);
  const dirtCols = ['#6b4423', '#a9713d', '#57371d', '#c08a4e'].map((c) => new THREE.Color(c));
  dotPos.forEach(([x, y, z, r], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(r, r * 0.8, r * 0.35);
    dummy.updateMatrix();
    dots.setMatrixAt(i, dummy.matrix);
    dots.setColorAt(i, dirtCols[i % dirtCols.length]);
  });
  g.add(dots);

  // Primeiro plano: faixa de grama recortada + flores na base da tela
  // (só no modo plataforma; no 3D livre viraria parede na câmera).
  if (platformMode) {
    const fg = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), smooth('#ffffff', 0.55), 46);
    for (let i = 0; i < 46; i++) {
      dummy.position.set(-13 + i * 0.58, -2.3 + Math.sin(i * 1.7) * 0.09, 3.6);
      dummy.scale.set(0.36, 0.28, 0.34);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      fg.setMatrixAt(i, dummy.matrix);
      fg.setColorAt(i, grassCols[i % grassCols.length]);
    }
    g.add(fg);
    const fgFlowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), smooth('#ffffff', 0.5), 26);
    for (let i = 0; i < 26; i++) {
      dummy.position.set(-12.5 + rand() * 25, -2.0 + rand() * 0.2, 3.75);
      dummy.scale.set(1, 0.75, 1);
      dummy.updateMatrix();
      fgFlowers.setMatrixAt(i, dummy.matrix);
      fgFlowers.setColorAt(i, meadowCols[i % meadowCols.length]);
    }
    g.add(fgFlowers);
  }

  world.add(g);
}
