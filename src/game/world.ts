// Cenário diorama do Banana Game (rebuild): camadas de colinas, nuvens
// fofas, árvores, flores e plataformas com grama recortada sobre terra.
// Determinístico por fase; contagem de meshes contida para celular.

import * as THREE from 'three';
import type { Course } from './courses';
import { mat } from './characters';

function rng(seed: number) {
  let s = seed * 2654435761 >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function soilTexture(soil: string, dark: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = soil; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = dark;
  const r = rng(7);
  for (let i = 0; i < 46; i++) {
    ctx.beginPath();
    ctx.ellipse(r() * 128, r() * 128, 3 + r() * 7, 2 + r() * 4, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface WorldRig {
  group: THREE.Group;
  background: THREE.Group; // parallax
  clouds: THREE.Group;
  platformMeshes: Map<object, THREE.Group>;
}

export function buildWorld(course: Course): WorldRig {
  const t = course.theme;
  const group = new THREE.Group();
  const background = new THREE.Group();
  const clouds = new THREE.Group();
  const platformMeshes = new Map<object, THREE.Group>();
  const rand = rng(course.level * 131 + 17);
  const L = course.length;

  // Céu em gradiente (cúpula com shader simples)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(160, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(t.skyTop) },
        bottom: { value: new THREE.Color(t.skyBottom) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP;' +
        'void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.32, 0.0, 1.0);' +
        ' gl_FragColor = vec4(mix(bottom, top, pow(h, 0.75)), 1.0); }',
    }),
  );
  sky.name = 'sky';
  group.add(sky);

  // Sol/lua com halo
  const sun = new THREE.Group();
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 16),
    new THREE.MeshBasicMaterial({ color: t.sun, fog: false }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(4.4, 20, 16),
    new THREE.MeshBasicMaterial({ color: t.sun, transparent: true, opacity: 0.13, fog: false }));
  sun.add(sunCore, halo);
  sun.position.set(L * 0.35, 17, -55);
  background.add(sun);

  // Colinas em camadas (esferas achatadas pastel)
  const hillLayer = (z: number, color: string, baseY: number, rMin: number, rMax: number, step: number) => {
    const m = mat(color, 0.95);
    for (let x = -30; x < L + 40; x += step) {
      const r = rMin + rand() * (rMax - rMin);
      const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m);
      hill.position.set(x + rand() * 4, baseY - r * 0.55, z - rand() * 4);
      hill.scale.y = 0.62;
      background.add(hill);
    }
  };
  hillLayer(-34, t.hillFar, 2.5, 9, 15, 13);
  hillLayer(-22, t.hillNear, 0.5, 6, 10, 10);

  // Nuvens fofas
  const cloudMat = new THREE.MeshStandardMaterial({ color: t.cloud, roughness: 1, emissive: t.cloud, emissiveIntensity: 0.45 });
  for (let i = 0; i < Math.ceil(L / 9); i++) {
    const c = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < puffs; j++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.9 + rand() * 0.9, 16, 12), cloudMat);
      p.position.set(j * 1.15 - puffs * 0.55, rand() * 0.4, rand() * 0.5);
      p.scale.y = 0.62;
      c.add(p);
    }
    c.position.set(-14 + i * 9 + rand() * 5, 8.5 + rand() * 4.5, -16 - rand() * 8);
    clouds.add(c);
  }
  background.add(clouds);
  group.add(background);

  // Plataformas
  const soilTex = soilTexture(t.soil, t.soilDark);
  for (const s of course.solids) {
    const g = new THREE.Group();
    if (s.oneWay) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.34, 2.6), mat(t.grass, 0.75));
      top.position.y = -0.17;
      top.receiveShadow = true;
      const under = new THREE.Mesh(new THREE.ConeGeometry(Math.min(s.w, 2.6) * 0.42, 0.85, 4), mat(t.soil, 0.9, true));
      under.rotation.x = Math.PI; under.rotation.y = Math.PI / 4;
      under.position.y = -0.75;
      under.scale.z = 1.5;
      const lip = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.16, 0.16, 2.78), mat(t.grassDark, 0.8));
      lip.position.y = -0.36;
      g.add(top, lip, under);
      if (s.moving) {
        const glow = new THREE.Mesh(new THREE.BoxGeometry(s.w * 0.7, 0.08, 0.5),
          new THREE.MeshStandardMaterial({ color: t.accent, emissive: t.accent, emissiveIntensity: 0.55 }));
        glow.position.set(0, -0.05, 1.32);
        g.add(glow);
      }
    } else {
      const tex = soilTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(Math.max(1, s.w / 2.4), 1.4);
      const soilMesh = new THREE.Mesh(
        new THREE.BoxGeometry(s.w, s.h, 3.3),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
      );
      soilMesh.position.y = -s.h / 2 - 0.18;
      soilMesh.receiveShadow = true;
      const grassTop = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.22, 0.44, 3.62), mat(t.grass, 0.72));
      grassTop.position.y = -0.2;
      grassTop.receiveShadow = true;
      const grassFront = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.22, 0.2, 0.14), mat(t.grassDark, 0.8));
      grassFront.position.set(0, -0.46, 1.78);
      g.add(soilMesh, grassTop, grassFront);
      // Recorte de grama: semicírculos na borda frontal
      const scallops = Math.max(2, Math.floor(s.w / 0.85));
      const scallopGeo = new THREE.SphereGeometry(0.3, 12, 10);
      const inst = new THREE.InstancedMesh(scallopGeo, mat(t.grass, 0.72), scallops);
      const mtx = new THREE.Matrix4();
      for (let i = 0; i < scallops; i++) {
        mtx.makeScale(1.25, 0.72, 0.6);
        mtx.setPosition(-s.w / 2 + 0.45 + (i * (s.w - 0.9)) / Math.max(1, scallops - 1), -0.42, 1.8);
        inst.setMatrixAt(i, mtx);
      }
      g.add(inst);
    }
    g.position.set(s.x, s.y, 0);
    group.add(g);
    platformMeshes.set(s, g);
  }

  // Árvores e flores sobre chãos largos (atrás da pista, z<0)
  const trunkMat = mat(t.trunk, 0.9);
  const leafMat = mat(t.tree, 0.85);
  const flowerSpots: { x: number; y: number; z: number }[] = [];
  for (const s of course.solids) {
    if (s.oneWay || s.w < 6) continue;
    const trees = Math.floor(s.w / 7);
    for (let i = 0; i < trees; i++) {
      if (rand() < 0.25) continue;
      const tx = s.x - s.w / 2 + 1.6 + rand() * (s.w - 3.2);
      if (Math.abs(tx - course.goal.x) < 3 || Math.abs(tx - course.start.x) < 2.5) continue;
      const tree = new THREE.Group();
      const h = 1.7 + rand() * 1.1;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, h, 10), trunkMat);
      trunk.position.y = h / 2;
      tree.add(trunk);
      const crownR = 0.95 + rand() * 0.55;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(crownR, 18, 14), leafMat);
      crown.position.y = h + crownR * 0.72;
      crown.castShadow = true;
      const crown2 = new THREE.Mesh(new THREE.SphereGeometry(crownR * 0.62, 16, 12), leafMat);
      crown2.position.set(crownR * 0.72, h + crownR * 0.4, 0.2);
      tree.add(crown, crown2);
      // Frutinhas
      for (let j = 0; j < 4; j++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(t.accent, 0.5));
        fruit.position.set((rand() - 0.5) * crownR * 1.5, h + crownR * (0.35 + rand() * 0.8), crownR * 0.75);
        tree.add(fruit);
      }
      tree.position.set(tx, s.y, -2.15);
      group.add(tree);
    }
    const flowers = Math.floor(s.w * 1.1);
    for (let i = 0; i < flowers; i++) {
      flowerSpots.push({ x: s.x - s.w / 2 + rand() * s.w, y: s.y, z: 1.35 + rand() * 0.4 });
    }
  }
  if (flowerSpots.length) {
    const stemInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.03, 0.34, 6), mat(t.grassDark, 0.9), flowerSpots.length);
    const headInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), mat('#ffffff', 0.6), flowerSpots.length);
    const mtx = new THREE.Matrix4();
    const colors = ['#f472b6', '#facc15', '#ffffff', '#fb923c', '#c084fc'];
    flowerSpots.forEach((f, i) => {
      mtx.identity(); mtx.setPosition(f.x, f.y + 0.17, f.z);
      stemInst.setMatrixAt(i, mtx);
      mtx.identity(); mtx.setPosition(f.x, f.y + 0.38, f.z);
      headInst.setMatrixAt(i, mtx);
      headInst.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    });
    group.add(stemInst, headInst);
  }

  // Faixa de primeiro plano (grama baixa na base, profundidade)
  const fg = new THREE.Group();
  const tuftGeo = new THREE.ConeGeometry(0.32, 0.85, 7);
  const tufts = new THREE.InstancedMesh(tuftGeo, mat(t.grassDark, 0.9), Math.ceil(L / 1.6));
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < Math.ceil(L / 1.6); i++) {
    mtx.makeScale(1, 0.8 + rand() * 0.7, 1);
    mtx.setPosition(-8 + i * 1.6 + rand(), -2.15, 4.6);
    tufts.setMatrixAt(i, mtx);
  }
  fg.add(tufts);
  fg.name = 'foreground';
  group.add(fg);

  return { group, background, clouds, platformMeshes };
}
