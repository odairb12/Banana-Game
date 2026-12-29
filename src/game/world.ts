// Cenário diorama do Banana Game (rebuild): camadas de colinas, nuvens
// fofas, árvores, flores e plataformas com grama recortada sobre terra.
// Determinístico por fase; contagem de meshes contida para celular.
//
// Polish "curvas perfeitas": plataformas são slabs de cantos realmente
// arredondados (ExtrudeGeometry com shape arredondado + bevel, normais
// soldadas para sombreamento suave), com gradiente por vértice, estratos
// de terra modelados, pedrinhas/raízes embutidas, tufos de grama, cercas,
// arbustos, cogumelos e barris. Detalhes repetidos vão para InstancedMesh
// globais (1 draw call por tipo), então o custo no celular continua baixo.
// Apenas visual: topos nas mesmas alturas de antes (chão 0.02, oneWay 0).

import * as THREE from 'three';
import type { Course } from './courses';

function rng(seed: number) {
  let s = seed * 2654435761 >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const C = (h: string) => new THREE.Color(h);
/** Clareia (f>1, rumo ao branco) ou escurece (f<1) uma cor do tema. */
function tint(h: string, f: number): THREE.Color {
  const c = C(h);
  if (f >= 1) c.lerp(new THREE.Color(1, 1, 1), Math.min(0.85, f - 1));
  else c.multiplyScalar(f);
  return c;
}
const WHITE = new THREE.Color(1, 1, 1);

/** Gradiente vertical por vértice (topo -> base), suave via smoothstep. */
function paintY(geo: THREE.BufferGeometry, top: THREE.Color, bottom: THREE.Color) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const span = Math.max(0.0001, bb.max.y - bb.min.y);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - bb.min.y) / span;
    tmp.copy(bottom).lerp(top, t * t * (3 - 2 * t));
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Solda normais de vértices coincidentes: bevel vira curva suave, sem facetas. */
function smoothNormals(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const acc = new Map<string, [number, number, number]>();
  const key = (i: number) =>
    `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const a = acc.get(k) ?? [0, 0, 0];
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
    acc.set(k, a);
  }
  for (let i = 0; i < pos.count; i++) {
    const a = acc.get(key(i))!;
    const len = Math.hypot(a[0], a[1], a[2]) || 1;
    nor.setXYZ(i, a[0] / len, a[1] / len, a[2] / len);
  }
  nor.needsUpdate = true;
  return geo;
}

const slabCache = new Map<string, THREE.BufferGeometry>();
/**
 * Caixa de cantos arredondados de verdade: shape (w×d) com cantos em arco,
 * extrudado na altura com bevel em todas as arestas. Dimensões finais exatas
 * w×h×d, centrada na origem, já com gradiente por vértice pintado.
 */
function roundedSlab(
  w: number, h: number, d: number, r: number,
  top: THREE.Color, bottom: THREE.Color,
): THREE.BufferGeometry {
  const key = [w, h, d, r].map((v) => v.toFixed(2)).join('|') +
    `|${top.getHexString()}|${bottom.getHexString()}`;
  const hit = slabCache.get(key);
  if (hit) return hit;

  const bev = Math.min(r * 0.8, h * 0.45, w * 0.24, d * 0.24);
  const bevelSize = bev * 0.85;
  const sw = w - bevelSize * 2, sd = d - bevelSize * 2;
  const sr = Math.max(0.01, Math.min(r - bevelSize, sw / 2 - 0.01, sd / 2 - 0.01));
  const x = -sw / 2, y = -sd / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + sr, y);
  shape.lineTo(x + sw - sr, y);
  shape.quadraticCurveTo(x + sw, y, x + sw, y + sr);
  shape.lineTo(x + sw, y + sd - sr);
  shape.quadraticCurveTo(x + sw, y + sd, x + sw - sr, y + sd);
  shape.lineTo(x + sr, y + sd);
  shape.quadraticCurveTo(x, y + sd, x, y + sd - sr);
  shape.lineTo(x, y + sr);
  shape.quadraticCurveTo(x, y, x + sr, y);
  const depth = Math.max(0.02, h - bev * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, bevelEnabled: true,
    bevelThickness: bev, bevelSize, bevelSegments: 3, curveSegments: 6,
  });
  geo.rotateX(Math.PI / 2); // shape vira planta (x,z); extrusão vira altura (y)
  geo.translate(0, depth / 2, 0);
  smoothNormals(geo);
  paintY(geo, top, bottom);
  slabCache.set(key, geo);
  return geo;
}

/** Parte inferior arredondada de ilha flutuante (lathe com perfil curvo). */
function islandUnderside(top: THREE.Color, bottom: THREE.Color): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 = ponta, 1 = topo
    const r = Math.max(0.001, Math.pow(Math.sin(t * Math.PI * 0.5), 0.65));
    pts.push(new THREE.Vector2(r, -1 + t));
  }
  const geo = new THREE.LatheGeometry(pts, 20);
  paintY(geo, top, bottom);
  return geo;
}

// --- Coletor de instâncias: muitos detalhes, 1 draw call por tipo ---------
interface Col { m: THREE.Matrix4[]; c: THREE.Color[] }
const newCol = (): Col => ({ m: [], c: [] });
const _e = new THREE.Euler(), _q = new THREE.Quaternion();
const _v = new THREE.Vector3(), _s = new THREE.Vector3();
function put(
  col: Col, x: number, y: number, z: number,
  sx: number, sy: number, sz: number,
  rx = 0, ry = 0, rz = 0, color: THREE.Color = WHITE,
) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  col.m.push(new THREE.Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)));
  col.c.push(color);
}
function buildInst(
  col: Col, geo: THREE.BufferGeometry, material: THREE.Material,
  cast = false, receive = false, cull = false,
): THREE.InstancedMesh | null {
  if (!col.m.length) return null;
  const inst = new THREE.InstancedMesh(geo, material, col.m.length);
  col.m.forEach((m, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, col.c[i]); });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = cast;
  inst.receiveShadow = receive;
  inst.frustumCulled = cull;
  return inst;
}

function soilTexture(soil: string, dark: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = soil; ctx.fillRect(0, 0, 256, 256);
  const r = rng(7);
  // Estratos ondulados bem suaves (sem faixas de alto contraste)
  for (let band = 0; band < 5; band++) {
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.06 + (band % 2) * 0.04;
    ctx.beginPath();
    const y0 = band * 56 + 18;
    ctx.moveTo(0, y0);
    for (let x = 0; x <= 256; x += 32) ctx.lineTo(x, y0 + Math.sin(x * 0.05 + band * 2) * 5);
    ctx.lineTo(256, y0 + 10); ctx.lineTo(0, y0 + 10);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Torrões e pedrinhas discretos, próximos do tom da terra
  for (let i = 0; i < 58; i++) {
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.14 + r() * 0.2;
    ctx.beginPath();
    ctx.ellipse(r() * 256, r() * 256, 2 + r() * 6, 1.5 + r() * 3.5, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 22; i++) {
    const px = r() * 256, py = r() * 256, pr = 1.5 + r() * 2.8;
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(px, py, pr, pr * 0.7, r() * 3, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(px, py + pr * 0.55, pr, pr * 0.45, 0, 0, Math.PI); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.42, 0.42); // UVs da extrusão são métricas: ~2.4m por tile
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function grassTexture(grass: string, dark: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = grass; ctx.fillRect(0, 0, 128, 128);
  const r = rng(23);
  for (let i = 0; i < 260; i++) { // fiozinhos
    ctx.strokeStyle = r() < 0.5 ? dark : '#ffffff';
    ctx.globalAlpha = 0.1 + r() * 0.16;
    ctx.lineWidth = 1.4;
    const x = r() * 128, y = r() * 128;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 4, y - 3, x + (r() - 0.5) * 7, y - 5 - r() * 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.55, 0.55);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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
  const skyRgb = C(t.skyTop).getRGB(new THREE.Color(), THREE.SRGBColorSpace);
  const night = 0.2126 * skyRgb.r + 0.7152 * skyRgb.g + 0.0722 * skyRgb.b < 0.26;

  // Materiais compartilhados (vertexColors = gradiente pintado na geometria)
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTexture(t.grass, t.grassDark), vertexColors: true, roughness: 0.72,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    map: soilTexture(t.soil, t.soilDark), vertexColors: true, roughness: 0.95,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: t.trunk, vertexColors: true, roughness: 0.9,
  });

  // Geometrias unitárias reutilizadas (instanciadas com escala)
  const gradWhiteTop = new THREE.Color(1.06, 1.06, 1.03);
  const gradShade = new THREE.Color(0.72, 0.76, 0.84);
  const sphereHi = paintY(new THREE.SphereGeometry(1, 20, 14), gradWhiteTop, gradShade);
  const sphereLo = paintY(new THREE.SphereGeometry(1, 12, 9), gradWhiteTop, gradShade);
  const coneUnit = paintY(
    new THREE.ConeGeometry(0.5, 1, 12).translate(0, 0.5, 0),
    new THREE.Color(1.04, 1.04, 1.01), new THREE.Color(0.7, 0.74, 0.68));
  const cylUnit = paintY(new THREE.CylinderGeometry(0.62, 1, 1, 10),
    new THREE.Color(1.05, 1.03, 1), new THREE.Color(0.66, 0.6, 0.55));
  const boxUnit = paintY(new THREE.BoxGeometry(1, 1, 1),
    new THREE.Color(1.05, 1.03, 1), new THREE.Color(0.68, 0.62, 0.58));
  const rockGeo = paintY(new THREE.DodecahedronGeometry(1, 0),
    new THREE.Color(1.08, 1.08, 1.08), new THREE.Color(0.58, 0.6, 0.66));
  const blobGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({
    color: 0x14301a, transparent: true, opacity: 0.17, depthWrite: false,
  });

  // Coletores globais de detalhes (plataformas estáticas, coords do mundo)
  const scallops = newCol(), pebbles = newCol(), roots = newCol(), tufts = newCol();
  const crowns = newCol(), trunks = newCol(), flares = newCol(), fruits = newCol();
  const bushes = newCol(), rocks = newCol(), blobs = newCol(), fencePosts = newCol();
  const stems = newCol(), petals = newCol(), centers = newCol(), leaves = newCol();
  const mushStems = newCol(), mushCaps = newCol(), barrels = newCol(), barrelRings = newCol();
  const fenceRails = newCol();
  const ringGeo = new THREE.TorusGeometry(0.5, 0.045, 6, 18).rotateX(Math.PI / 2);

  // Céu em gradiente de três paradas + brilho no horizonte + dither
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(160, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: C(t.skyTop) },
        mid: { value: tint(t.skyBottom, 1.12) },
        bottom: { value: C(t.skyBottom) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;' +
        'void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.32, 0.0, 1.0);' +
        ' vec3 col = mix(bottom, mid, smoothstep(0.0, 0.42, h));' +
        ' col = mix(col, top, smoothstep(0.38, 1.0, h));' +
        ' col += mid * 0.16 * pow(1.0 - abs(h - 0.3), 6.0);' +
        ' col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453) - 0.5) * 0.014;' +
        ' gl_FragColor = vec4(col, 1.0); }',
    }),
  );
  sky.name = 'sky';
  group.add(sky);

  // Sol/lua com halos em camadas (crateras à noite)
  const sun = new THREE.Group();
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 18),
    new THREE.MeshBasicMaterial({ color: t.sun, fog: false }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(4.4, 20, 16),
    new THREE.MeshBasicMaterial({ color: t.sun, transparent: true, opacity: 0.13, fog: false }));
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(3.5, 5.4, 40),
    new THREE.MeshBasicMaterial({
      color: t.sun, transparent: true, opacity: 0.1, fog: false,
      side: THREE.DoubleSide, depthWrite: false,
    }));
  sun.add(sunCore, halo, haloRing);
  if (night) {
    for (let i = 0; i < 5; i++) {
      const cr = new THREE.Mesh(new THREE.SphereGeometry(0.32 + rand() * 0.4, 12, 10),
        new THREE.MeshBasicMaterial({ color: tint(t.sun, 0.8), fog: false }));
      const a = rand() * Math.PI * 2, rr = rand() * 1.5;
      cr.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 2.35);
      cr.scale.z = 0.35;
      sun.add(cr);
    }
    // Estrelas
    const stars = newCol();
    for (let i = 0; i < Math.ceil(L * 1.4); i++) {
      const s = 0.05 + rand() * 0.13;
      put(stars, -24 + rand() * (L + 48), 8 + rand() * 20, -46 - rand() * 8, s, s, s,
        0, 0, 0, tint('#ffffff', 0.55 + rand() * 0.45));
    }
    const starMesh = buildInst(stars, sphereLo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    if (starMesh) background.add(starMesh);
  } else {
    // Passarinhos distantes (duas asinhas finas e suaves por pássaro)
    const wings = newCol();
    const birdCol = tint(t.skyTop, 0.62);
    for (let i = 0; i < 7; i++) {
      const bx = -10 + rand() * (L + 20), by = 6.6 + rand() * 2.8, bz = -30 - rand() * 8;
      const sc = 0.45 + rand() * 0.32, flap = 0.2 + rand() * 0.18;
      put(wings, bx - 0.3 * sc, by, bz, 0.62 * sc, 0.032, 0.09, 0, 0, flap, birdCol);
      put(wings, bx + 0.3 * sc, by, bz, 0.62 * sc, 0.032, 0.09, 0, 0, -flap, birdCol);
    }
    const birdMesh = buildInst(wings, boxUnit,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }));
    if (birdMesh) background.add(birdMesh);
  }
  sun.position.set(L * 0.35, 12.5, -55);
  background.add(sun);

  // Colinas em camadas (esferas achatadas com gradiente e pinheirinhos)
  const hillTrees = newCol();
  const hillLayer = (
    z: number, color: string, baseY: number, rMin: number, rMax: number, step: number,
    near: boolean,
  ) => {
    const m = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.95 });
    const hills = newCol();
    for (let x = -30; x < L + 40; x += step) {
      const r = rMin + rand() * (rMax - rMin);
      const hx = x + rand() * 4, hy = baseY - r * 0.55, hz = z - rand() * 4;
      put(hills, hx, hy, hz, r, r * 0.62, r * 0.82, 0, rand() * 3, 0,
        tint('#ffffff', 0.94 + rand() * 0.1));
      // Ombro menor ao lado: silhueta menos "bola perfeita", mais colina
      const br = r * (0.45 + rand() * 0.2);
      put(hills, hx + r * (0.55 + rand() * 0.3), baseY - br * 0.62, hz + 1.5,
        br, br * 0.6, br * 0.8, 0, rand() * 3, 0, tint('#ffffff', 0.92 + rand() * 0.1));
      if (near) {
        const n = 2 + Math.floor(rand() * 3);
        for (let i = 0; i < n; i++) {
          const dx = (rand() - 0.5) * r * 1.15;
          const surfY = hy + 0.62 * Math.sqrt(Math.max(0, r * r - dx * dx));
          // Pinheiros baixos, largos e em tom próximo ao da colina
          const ts = 0.95 + rand() * 0.55;
          put(hillTrees, hx + dx, surfY - 0.38, hz + r * 0.42,
            ts, ts * (1.02 + rand() * 0.32), ts, 0, rand() * 3, 0, tint(color, 0.8 + rand() * 0.12));
        }
      }
    }
    const hillMesh = buildInst(hills, sphereHi, m);
    if (hillMesh) background.add(hillMesh);
  };
  hillLayer(-34, t.hillFar, 3.3, 9, 15, 13, false);
  hillLayer(-22, t.hillNear, 1.1, 6, 10, 10, true);
  const hillTreeMesh = buildInst(hillTrees, coneUnit, vcMat);
  if (hillTreeMesh) background.add(hillTreeMesh);

  // Ilhotas flutuantes ao fundo (profundidade de diorama)
  const underGeo = islandUnderside(tint(t.soil, 1.02), tint(t.soilDark, 0.72));
  for (let i = 0; i < 3; i++) {
    const isl = new THREE.Group();
    const iw = 2.8 + rand() * 1.6;
    const cap = new THREE.Mesh(
      roundedSlab(iw, 0.5, 2.1, 0.24, tint(t.grass, 1.18), tint(t.grassDark, 0.78)), vcMat);
    const under = new THREE.Mesh(underGeo, vcMat);
    under.scale.set(iw * 0.42, 1.5 + rand() * 0.7, 0.95);
    under.position.y = -0.18;
    const blob = new THREE.Mesh(sphereHi, vcMat);
    const br2 = 0.55 + rand() * 0.3;
    blob.scale.set(br2, br2 * 0.9, br2);
    blob.position.set((rand() - 0.5) * iw * 0.4, 0.25 + br2 * 0.85, -0.2);
    blob.material = new THREE.MeshStandardMaterial({ color: t.tree, vertexColors: true, roughness: 0.9 });
    isl.add(cap, under, blob);
    isl.position.set(6 + i * (L / 3) + rand() * 8, 4.5 + rand() * 3, -27 - rand() * 5);
    background.add(isl);
  }

  // Nuvens fofas: arco de bolinhas + base achatada, 1 instância por nuvem
  const cloudMat = new THREE.MeshStandardMaterial({
    color: t.cloud, roughness: 1, vertexColors: true,
    emissive: t.cloud, emissiveIntensity: night ? 0.12 : 0.3,
  });
  for (let i = 0; i < Math.ceil(L / 9); i++) {
    const c = new THREE.Group();
    const puffs = newCol();
    const n = 5 + Math.floor(rand() * 3);
    for (let j = 0; j < n; j++) {
      const arc = Math.sin(((j + 0.5) / n) * Math.PI);
      const r = 0.72 + arc * 0.85 + rand() * 0.28;
      const shadeF = 0.86 + arc * 0.14;
      put(puffs, (j - (n - 1) / 2) * 1.08, (r - 0.95) * 0.42 + rand() * 0.16, (rand() - 0.5) * 0.7,
        r, r * 0.66, r * 0.82, 0, rand() * 3, 0,
        new THREE.Color(shadeF, shadeF, Math.min(1, shadeF * 1.04)));
    }
    put(puffs, 0, -0.34, 0, n * 0.58, 0.52, 0.95, 0, 0, 0,
      new THREE.Color(0.84, 0.87, 0.95)); // base sombreada e achatada
    const mesh = buildInst(puffs, sphereHi, cloudMat, false, false, true);
    if (mesh) c.add(mesh);
    c.position.set(-14 + i * 9 + rand() * 5, 5.5 + rand() * 4, -16 - rand() * 8);
    clouds.add(c);
  }
  background.add(clouds);
  group.add(background);

  // --- Detalhes de borda reutilizáveis (coords locais + offset) -----------
  const grassTints = [tint(t.grass, 1.06), tint(t.grass, 0.94), tint(t.grassDark, 1.12), tint(t.grass, 1.22)];
  const addScallops = (col: Col, ox: number, oy: number, w: number, z: number, y: number, sc: number) => {
    // Recorte menor, espaçado e irregular (com falhas), sem fileira de bolinhas
    const n = Math.min(20, Math.max(2, Math.floor(w / 0.95)));
    for (let i = 0; i < n; i++) {
      if (rand() < 0.18) continue;
      const fx = -w / 2 + 0.4 + (i * (w - 0.8)) / Math.max(1, n - 1) + (rand() - 0.5) * 0.3;
      const s = sc * (0.62 + rand() * 0.62);
      put(col, ox + fx, oy + y + (rand() - 0.5) * 0.16, z + (rand() - 0.5) * 0.1,
        0.34 * s, 0.22 * s, 0.2 * s, 0, rand() * 0.9, (rand() - 0.5) * 0.4,
        grassTints[Math.floor(rand() * grassTints.length)]);
    }
    // Recorte também nas pontas laterais, igualmente irregular
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        if (rand() < 0.3) continue;
        const s = sc * (0.6 + rand() * 0.55);
        put(col, ox + side * (w / 2 + 0.02), oy + y + (rand() - 0.5) * 0.14,
          z - 0.6 - i * 0.68 + (rand() - 0.5) * 0.24,
          0.2 * s, 0.22 * s, 0.34 * s, 0, 0, (rand() - 0.5) * 0.3,
          grassTints[Math.floor(rand() * grassTints.length)]);
      }
    }
  };
  const addTufts = (col: Col, ox: number, oy: number, w: number, zFront: number, density: number) => {
    const n = Math.min(30, Math.floor(w * density));
    for (let i = 0; i < n; i++) {
      const front = rand() < 0.72;
      const hgt = 0.15 + rand() * 0.2;
      put(col, ox - w / 2 + 0.3 + rand() * (w - 0.6), oy + 0.0,
        front ? zFront - rand() * 0.35 : -zFront + rand() * 0.3,
        0.34 + rand() * 0.2, hgt, 0.34 + rand() * 0.2,
        (rand() - 0.5) * 0.5, rand() * 3, (rand() - 0.5) * 0.5,
        grassTints[Math.floor(rand() * grassTints.length)]);
    }
  };

  // Plataformas
  const grassTopCol = new THREE.Color(1.14, 1.14, 1.06);
  const grassBotCol = new THREE.Color(0.46, 0.68, 0.46);
  const soilTopCol = new THREE.Color(1.04, 1.01, 0.98);
  const soilBotCol = new THREE.Color(0.7, 0.64, 0.59);
  for (const s of course.solids) {
    const g = new THREE.Group();
    // Estáticas alimentam os coletores globais; móveis levam detalhes locais.
    const localScallops = newCol(), localTufts = newCol();
    const scCol = s.moving ? localScallops : scallops;
    const tfCol = s.moving ? localTufts : tufts;
    const ox = s.moving ? 0 : s.x, oy = s.moving ? 0 : s.y;

    if (s.oneWay) {
      const top = new THREE.Mesh(
        roundedSlab(s.w, 0.34, 2.6, 0.17, grassTopCol, grassBotCol), grassMat);
      top.position.y = -0.17; // topo em 0, como antes
      top.castShadow = true;
      top.receiveShadow = true;
      const lip = new THREE.Mesh(
        roundedSlab(s.w + 0.16, 0.2, 2.76, 0.1, tint(t.grassDark, 1.14), tint(t.grassDark, 0.66)),
        vcMat);
      lip.position.y = -0.38;
      lip.castShadow = true;
      const under = new THREE.Mesh(underGeo, vcMat);
      under.scale.set(Math.min(s.w, 3.4) * 0.4, 0.95, 1.18);
      under.position.y = -0.44;
      under.castShadow = true;
      g.add(top, lip, under);
      addScallops(scCol, ox, oy, s.w, 1.34, -0.34, 0.82);
      addTufts(tfCol, ox, oy, s.w, 1.08, 0.9);
      if (s.moving) {
        const glow = new THREE.Mesh(
          roundedSlab(s.w * 0.68, 0.1, 0.34, 0.05, tint(t.accent, 1.2), tint(t.accent, 0.8)),
          new THREE.MeshStandardMaterial({
            color: t.accent, emissive: t.accent, emissiveIntensity: 0.6, vertexColors: true,
          }));
        glow.position.set(0, -0.2, 1.36);
        g.add(glow);
        for (const side of [-1, 1]) {
          const orb = new THREE.Mesh(sphereLo, glow.material);
          orb.scale.setScalar(0.13);
          orb.position.set(side * (s.w / 2 - 0.22), -0.2, 1.36);
          g.add(orb);
        }
      }
    } else {
      const soilMesh = new THREE.Mesh(
        roundedSlab(s.w, s.h, 3.3, 0.3, soilTopCol, soilBotCol), soilMat);
      soilMesh.position.y = -s.h / 2 - 0.18; // topo da terra em -0.18, como antes
      soilMesh.castShadow = true;
      soilMesh.receiveShadow = true;
      g.add(soilMesh);
      // Estratos modelados discretos: tons próximos ao da terra, pouco salientes
      const bands: [number, THREE.Color, THREE.Color][] = [
        [-1.02, tint(t.soil, 0.94), tint(t.soil, 0.82)],
        [-1.95, tint(t.soil, 1.06), tint(t.soil, 0.92)],
        [-2.9, tint(t.soil, 0.9), tint(t.soil, 0.78)],
      ];
      for (const [by, bTop, bBot] of bands) {
        if (s.h < -by + 0.25) continue;
        const band = new THREE.Mesh(roundedSlab(s.w + 0.04, 0.11, 3.36, 0.05, bTop, bBot), vcMat);
        band.position.y = by;
        band.receiveShadow = true;
        g.add(band);
      }
      const grassTop = new THREE.Mesh(
        roundedSlab(s.w + 0.24, 0.46, 3.66, 0.23, grassTopCol, grassBotCol), grassMat);
      grassTop.position.y = -0.21; // topo em 0.02, como antes
      grassTop.castShadow = true;
      grassTop.receiveShadow = true;
      g.add(grassTop);

      addScallops(scCol, ox, oy, s.w + 0.1, 1.82, -0.42, 1);
      addTufts(tfCol, ox, oy, s.w, 1.52, 1.5);
      if (!s.moving) {
        // Pedrinhas embutidas na face frontal da terra
        const nPeb = Math.min(10, Math.floor(s.w * 0.7));
        for (let i = 0; i < nPeb && s.h > 0.9; i++) {
          const ps = 0.07 + rand() * 0.1;
          put(pebbles, s.x - s.w / 2 + 0.4 + rand() * (s.w - 0.8),
            s.y - 0.72 - rand() * Math.max(0.1, s.h - 1.05), 1.58,
            ps * 1.5, ps, ps * 0.5, rand() * 0.6, rand() * 3, rand() * 0.6,
            rand() < 0.78 ? tint(t.soil, 0.82 + rand() * 0.3) : tint('#9aa3ad', 0.68 + rand() * 0.22));
        }
        // Raízes descendo da grama pela face da terra
        const nRoot = Math.min(10, Math.floor(s.w / 1.15));
        for (let i = 0; i < nRoot && s.h > 0.8; i++) {
          const len = 0.4 + rand() * 0.55;
          put(roots, s.x - s.w / 2 + 0.5 + rand() * (s.w - 1),
            s.y - 0.42 - len / 2, 1.66,
            0.034, len, 0.034, 0.1, 0, (rand() - 0.5) * 0.55,
            tint(t.trunk, 0.85 + rand() * 0.25));
        }
      }
    }
    const scMesh = buildInst(localScallops, sphereLo, vcMat);
    if (scMesh) g.add(scMesh);
    const tfMesh = buildInst(localTufts, coneUnit, vcMat);
    if (tfMesh) g.add(tfMesh);
    g.position.set(s.x, s.y, 0);
    group.add(g);
    platformMeshes.set(s, g);
  }

  // Árvores, cercas, arbustos e flores sobre chãos largos (atrás da pista)
  const flowerCols = ['#f472b6', '#facc15', '#ffffff', '#fb923c', '#c084fc'].map(C);
  for (const s of course.solids) {
    if (s.oneWay || s.moving || s.w < 6) continue;

    // Cerca de madeira no fundo do platô
    if (s.w >= 9 && rand() < 0.78) {
      const fenceLen = s.w * 0.72;
      for (const ry of [0.3, 0.52]) {
        put(fenceRails, s.x, s.y + ry, -1.58, fenceLen, 1, 1, 0, 0, 0,
          tint(t.trunk, 0.95 + rand() * 0.15));
      }
      const nPost = Math.floor(fenceLen / 1.15);
      for (let i = 0; i <= nPost; i++) {
        put(fencePosts, s.x - fenceLen / 2 + (i * fenceLen) / Math.max(1, nPost),
          s.y + 0.31, -1.58, 0.13, 0.66, 0.13, 0, rand() * 0.2, (rand() - 0.5) * 0.05,
          tint(t.trunk, 0.9 + rand() * 0.25));
      }
    }

    const trees = Math.floor(s.w / 7);
    for (let i = 0; i < trees; i++) {
      if (rand() < 0.22) continue;
      const tx = s.x - s.w / 2 + 1.6 + rand() * (s.w - 3.2);
      if (Math.abs(tx - course.goal.x) < 3 || Math.abs(tx - course.start.x) < 2.5) continue;
      const tz = -2.05;
      const h = 1.7 + rand() * 1.1;
      put(trunks, tx, s.y + h / 2, tz, 0.27, h, 0.27, 0, rand() * 3, (rand() - 0.5) * 0.06);
      put(flares, tx, s.y - 0.04, tz, 0.85, 0.42, 0.85, 0, rand() * 3, 0, tint(t.trunk, 0.82));
      // Galhos inclinados rumo à copa
      for (const side of [-1, 1]) {
        if (rand() < 0.25) continue;
        const bl = 0.75 + rand() * 0.4;
        put(trunks, tx + side * bl * 0.3, s.y + h * 0.86, tz + 0.08,
          0.09, bl, 0.09, 0.15, 0, side * (0.65 + rand() * 0.25));
      }
      const crownR = 0.95 + rand() * 0.55;
      const cy = s.y + h + crownR * 0.72;
      const baseTint = 0.92 + rand() * 0.16;
      put(crowns, tx, cy, tz, crownR, crownR * 0.92, crownR * 0.95, 0, rand() * 3, 0,
        tint(t.tree, baseTint));
      put(crowns, tx + crownR * 0.74, cy - crownR * 0.34, tz + 0.22,
        crownR * 0.62, crownR * 0.56, crownR * 0.6, 0, rand() * 3, 0, tint(t.tree, baseTint * 0.94));
      put(crowns, tx - crownR * 0.7, cy - crownR * 0.26, tz + 0.1,
        crownR * 0.55, crownR * 0.5, crownR * 0.54, 0, rand() * 3, 0, tint(t.tree, baseTint * 0.9));
      // Brilho discreto no topo + sombra leve embaixo: volume sem mancha pálida
      put(crowns, tx - crownR * 0.2, cy + crownR * 0.5, tz + crownR * 0.22,
        crownR * 0.36, crownR * 0.28, crownR * 0.34, 0, rand() * 3, 0, tint(t.tree, 1.13));
      put(crowns, tx + crownR * 0.15, cy - crownR * 0.62, tz + crownR * 0.42,
        crownR * 0.6, crownR * 0.42, crownR * 0.5, 0, rand() * 3, 0, tint(t.tree, 0.84));
      for (let j = 0; j < 5; j++) {
        put(fruits, tx + (rand() - 0.5) * crownR * 1.6,
          cy + (rand() - 0.5) * crownR * 1.1, tz + crownR * 0.82,
          0.1, 0.1, 0.1, 0, 0, 0, rand() < 0.6 ? tint(t.accent, 1.05) : C('#e05252'));
      }
      put(blobs, tx, s.y + 0.045, -1.28, crownR * 1.2, 1, 0.58);
      // Barril ao lado de algumas árvores
      if (rand() < 0.34) {
        const bx = tx + (rand() < 0.5 ? -1 : 1) * (1 + rand() * 0.5);
        put(barrels, bx, s.y + 0.3, -1.22, 0.34, 0.62, 0.34, 0, rand() * 3, 0,
          tint(t.trunk, 1.08));
        for (const ry of [0.14, 0.46]) {
          put(barrelRings, bx, s.y + ry, -1.22, 0.72, 1, 0.72, 0, 0, 0, tint(t.trunk, 0.55));
        }
        put(blobs, bx, s.y + 0.045, -1.18, 0.42, 1, 0.34);
      }
    }

    // Arbustos com frutinhas, pedras e cogumelos
    const nBush = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < nBush; i++) {
      const bx = s.x - s.w / 2 + 0.8 + rand() * (s.w - 1.6);
      if (Math.abs(bx - course.goal.x) < 2.2) continue;
      const bz = -1.32 + rand() * 0.25;
      for (let j = 0; j < 3; j++) {
        const br3 = 0.3 + rand() * 0.26;
        put(bushes, bx + (j - 1) * 0.34, s.y + br3 * 0.62, bz + (rand() - 0.5) * 0.2,
          br3, br3 * 0.82, br3 * 0.9, 0, rand() * 3, 0,
          tint(rand() < 0.5 ? t.tree : t.grassDark, 0.88 + rand() * 0.3));
      }
      for (let j = 0; j < 3; j++) {
        put(fruits, bx + (rand() - 0.5) * 0.8, s.y + 0.3 + rand() * 0.3, bz + 0.34,
          0.065, 0.065, 0.065, 0, 0, 0, C('#e05252'));
      }
      put(blobs, bx, s.y + 0.045, bz + 0.12, 0.72, 1, 0.42);
    }
    const nRock = 1 + Math.floor(rand() * 2);
    for (let i = 0; i < nRock; i++) {
      const rs = 0.16 + rand() * 0.24;
      const rx2 = s.x - s.w / 2 + 0.7 + rand() * (s.w - 1.4);
      const rz2 = rand() < 0.6 ? -1.25 : 1.42;
      put(rocks, rx2, s.y + rs * 0.42, rz2, rs * 1.25, rs * 0.8, rs,
        rand() * 0.7, rand() * 3, rand() * 0.7, tint('#9aa3ad', 0.82 + rand() * 0.36));
      put(blobs, rx2, s.y + 0.045, rz2 + 0.06, rs * 1.35, 1, rs * 0.9);
    }
    if (rand() < 0.65) {
      const mx = s.x - s.w / 2 + 1 + rand() * (s.w - 2);
      const nM = 2 + Math.floor(rand() * 3);
      for (let i = 0; i < nM; i++) {
        const ms = 0.7 + rand() * 0.7;
        const px = mx + (rand() - 0.5) * 0.7, pz = -1.15 + rand() * 0.35;
        put(mushStems, px, s.y + 0.09 * ms, pz, 0.075 * ms, 0.19 * ms, 0.075 * ms,
          0, 0, (rand() - 0.5) * 0.18, tint('#f5ead6', 0.95));
        put(mushCaps, px, s.y + 0.2 * ms, pz, 0.17 * ms, 0.11 * ms, 0.17 * ms,
          0, rand() * 3, 0, rand() < 0.6 ? C('#e05252') : tint(t.accent, 1.02));
      }
    }

    // Flores espalhadas em profundidade (frente e fundo), sem fileira na borda
    const flowers = Math.floor(s.w * 0.8);
    for (let i = 0; i < flowers; i++) {
      const fx = s.x - s.w / 2 + 0.3 + rand() * (s.w - 0.6);
      const fz = rand() < 0.58 ? 0.82 + rand() * 0.62 : -1.28 + rand() * 0.55;
      const fh = 0.24 + rand() * 0.26;
      const fs = 0.8 + rand() * 0.4;
      put(stems, fx, s.y + fh / 2, fz, 0.028, fh, 0.028,
        (rand() - 0.5) * 0.22, 0, (rand() - 0.5) * 0.22, tint(t.grassDark, 1.05));
      put(leaves, fx + 0.09, s.y + fh * 0.42, fz, 0.11, 0.045, 0.06,
        0, rand() * 0.8, -0.5, tint(t.grass, 1.02));
      const col = flowerCols[Math.floor(rand() * flowerCols.length)];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + rand() * 0.2;
        put(petals, fx + Math.cos(a) * 0.105 * fs, s.y + fh + Math.sin(a) * 0.105 * fs, fz,
          0.095 * fs, 0.062 * fs, 0.04, 0, 0, a, col);
      }
      put(centers, fx, s.y + fh, fz + 0.035, 0.062 * fs, 0.062 * fs, 0.05, 0, 0, 0, C('#fbbf24'));
    }
  }

  // Monta todos os coletores globais (1 draw call cada)
  const plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const add = (m: THREE.InstancedMesh | null) => { if (m) group.add(m); };
  add(buildInst(scallops, sphereLo, vcMat));
  add(buildInst(pebbles, sphereLo, vcMat));
  add(buildInst(roots, cylUnit, vcMat));
  add(buildInst(tufts, coneUnit, vcMat));
  add(buildInst(crowns, sphereHi, vcMat, true));
  add(buildInst(trunks, cylUnit, trunkMat, true));
  add(buildInst(flares, coneUnit, vcMat));
  add(buildInst(fruits, sphereLo, plainMat));
  add(buildInst(bushes, sphereHi, vcMat, true));
  add(buildInst(rocks, rockGeo, vcMat, true));
  add(buildInst(fencePosts, boxUnit, vcMat, true));
  add(buildInst(fenceRails,
    roundedSlab(1, 0.09, 0.09, 0.045,
      new THREE.Color(1.12, 1.1, 1.05), new THREE.Color(0.68, 0.62, 0.58)), vcMat, true));
  add(buildInst(stems, cylUnit, vcMat));
  add(buildInst(petals, sphereLo, plainMat));
  add(buildInst(centers, sphereLo, plainMat));
  add(buildInst(leaves, sphereLo, vcMat));
  add(buildInst(mushStems, cylUnit, vcMat));
  add(buildInst(mushCaps, sphereLo, plainMat, true));
  add(buildInst(barrels, cylUnit, vcMat, true));
  add(buildInst(barrelRings, ringGeo, vcMat));
  const blobMesh = buildInst(blobs, blobGeo, blobMat);
  if (blobMesh) { blobMesh.renderOrder = 1; group.add(blobMesh); }

  // Primeiro plano bem baixo e discreto: só uma franja no rodapé do retrato,
  // sem espinhos gigantes nem faixa reta parecendo água
  const fg = new THREE.Group();
  const fgSwells = newCol(), fgTufts = newCol(), fgDots = newCol();
  for (let i = 0; i < Math.ceil(L / 6); i++) {
    put(fgSwells, -10 + i * 6 + rand() * 3.4, -4.55 - rand() * 0.55, 5.2 + rand() * 0.7,
      3.8 + rand() * 2.6, 1.05 + rand() * 0.45, 1.5, 0, 0, (rand() - 0.5) * 0.06,
      tint(t.grassDark, 0.58 + rand() * 0.14));
  }
  for (let i = 0; i < Math.ceil(L / 1.15); i++) {
    if (rand() < 0.25) continue;
    const bx = -8 + i * 1.15 + rand() * 0.7;
    const baseY = -3.72 - rand() * 0.3;
    const blades = 3;
    for (let b = 0; b < blades; b++) {
      put(fgTufts, bx + (b - 1) * 0.2, baseY, 4.6 + (rand() - 0.5) * 0.5,
        0.3 + rand() * 0.14, 0.3 + rand() * 0.28, 0.3,
        (rand() - 0.5) * 0.45, rand() * 3, (b - 1) * 0.34,
        tint(t.grassDark, 0.66 + rand() * 0.3));
    }
    if (rand() < 0.22) {
      put(fgDots, bx, baseY + 0.42 + rand() * 0.25, 4.75, 0.07, 0.07, 0.07, 0, 0, 0,
        flowerCols[Math.floor(rand() * flowerCols.length)]);
    }
  }
  const fgAdd = (m: THREE.InstancedMesh | null) => { if (m) fg.add(m); };
  fgAdd(buildInst(fgSwells, sphereHi, vcMat));
  fgAdd(buildInst(fgTufts, coneUnit, vcMat));
  fgAdd(buildInst(fgDots, sphereLo, plainMat));
  fg.name = 'foreground';
  group.add(fg);

  return { group, background, clouds, platformMeshes };
}
