// Personagens procedurais do Banana Game (rebuild) — silhueta primeiro,
// acabamento premium: curvas suaves (segmentos altos), formas arredondadas
// (capsule/sphere/lathe/tube/extrude com bevel — nada de box cru visível),
// detalhes legíveis (bochechas, brilho no olho, sulcos, costuras, cadarços)
// e materiais foscos. Zero assets; geometrias e materiais em cache para
// segurar a performance no celular mesmo com muitos coletáveis/monstros.
//
// CONTRATO com Game.tsx (não quebrar): exports, HeroRig/MonsterRig e os
// nomes de partes animadas — 'armL'/'armR' (abacaxi e robô, rotation.z),
// 'antennaBall' (scale), 'pad' (position.y em torno de 0.34), 'flag'
// (material.color muda no checkpoint — material exclusivo, fora do cache)
// e 'panel' (rotation.y).

import * as THREE from 'three';

// ---------------------------------------------------------------- materiais
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.62, flat = false): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${flat}`;
  let m = matCache.get(key);
  if (!m) {
    // Fosco premium: sem metal, rugosidade alta, resposta suave à luz do céu.
    m = new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: 0, flatShading: flat, envMapIntensity: 0.55,
    });
    matCache.set(key, m);
  }
  return m;
}

const glowCache = new Map<string, THREE.MeshStandardMaterial>();
function glowMat(color: string, intensity = 1): THREE.MeshStandardMaterial {
  const key = `${color}|${intensity}`;
  let m = glowCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, metalness: 0,
    });
    glowCache.set(key, m);
  }
  return m;
}

// ---------------------------------------------------------------- geometrias
// Cache por parâmetros: dezenas de moedas/monstros reusam a mesma geometria.
const geoCache = new Map<string, THREE.BufferGeometry>();
function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
const r3 = (n: number) => Math.round(n * 1000) / 1000;

// Poucos segmentos: na tela do celular a diferença não aparece, o travamento sim.
const sphere = (r: number, w = 28, h = 22) => {
  const ws = Math.min(w, r < 0.06 ? 8 : r < 0.2 ? 12 : 18);
  const hs = Math.min(h, r < 0.06 ? 6 : r < 0.2 ? 9 : 13);
  return cached(`s|${r3(r)}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
};
const capsule = (r: number, len: number) =>
  cached(`c|${r3(r)}|${r3(len)}`, () => new THREE.CapsuleGeometry(r, len, 3, 10));
const cylinder = (rt: number, rb: number, h: number, seg = 24) =>
  cached(`y|${r3(rt)}|${r3(rb)}|${r3(h)}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, Math.min(seg, 16)));
const torus = (r: number, tube: number, arc = Math.PI * 2) =>
  cached(`t|${r3(r)}|${r3(tube)}|${r3(arc)}`, () => new THREE.TorusGeometry(r, tube, 6, 18, arc));

/** Caixa de cantos redondos (extrude com bevel) — substitui o box cru. */
function roundedBox(w: number, h: number, d: number, radius = 0.08): THREE.BufferGeometry {
  return cached(`rb|${r3(w)}|${r3(h)}|${r3(d)}|${r3(radius)}`, () => {
    const bev = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
    const sw = w - bev * 2, sh = h - bev * 2;
    const cr = Math.max(0.01, radius - bev);
    const x = -sw / 2, y = -sh / 2;
    const s = new THREE.Shape();
    s.moveTo(x + cr, y);
    s.lineTo(x + sw - cr, y); s.quadraticCurveTo(x + sw, y, x + sw, y + cr);
    s.lineTo(x + sw, y + sh - cr); s.quadraticCurveTo(x + sw, y + sh, x + sw - cr, y + sh);
    s.lineTo(x + cr, y + sh); s.quadraticCurveTo(x, y + sh, x, y + sh - cr);
    s.lineTo(x, y + cr); s.quadraticCurveTo(x, y, x + cr, y);
    const depth = Math.max(0.01, d - bev * 2);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.92,
      bevelSegments: 1, curveSegments: 3,
    });
    geo.translate(0, 0, -depth / 2);
    return geo;
  });
}

/** Perfil girado (lathe) — bases, discos e tampas com borda suave. */
function lathe(points: ReadonlyArray<readonly [number, number]>, segments = 32): THREE.BufferGeometry {
  const seg = Math.min(segments, 18);
  const key = `l|${seg}|${points.map((p) => `${r3(p[0])},${r3(p[1])}`).join(';')}`;
  return cached(key, () => new THREE.LatheGeometry(
    points.map((p) => new THREE.Vector2(Math.max(0.001, p[0]), p[1])), seg,
  ));
}

/** Tubo ao longo de uma curva — sulcos da casca, rabo, mola em hélice. */
function tube(points: THREE.Vector3[], radius: number, seg = 28, radial = 10): THREE.BufferGeometry {
  const key = `u|${r3(radius)}|${seg}|${radial}|${points.map((p) => `${r3(p.x)},${r3(p.y)},${r3(p.z)}`).join(';')}`;
  return cached(key, () => new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points), Math.min(seg, Math.ceil(seg / 2)), radius, Math.min(radial, 5), false,
  ));
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}
/** Peça principal: projeta sombra (detalhes pequenos ficam fora, por custo). */
function shadowed(m: THREE.Mesh): THREE.Mesh { m.castShadow = true; return m; }
/** Esfera achatada (bochecha, mancha, barriga, ponta de tênis...). */
function blob(r: number, material: THREE.Material, x: number, y: number, z: number,
  sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const m = mesh(sphere(r), material, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

// ---------------------------------------------------------------- rosto
function eye(r: number, iris = '#1f2937'): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(sphere(r), mat('#ffffff', 0.32)));
  // Íris + pupila + dois brilhos: olhar vivo de longe.
  g.add(mesh(sphere(r * 0.58, 22, 18), mat(iris, 0.28), 0, 0, r * 0.68));
  g.add(mesh(sphere(r * 0.34, 18, 14), mat('#111827', 0.25), 0, 0, r * 1.02));
  g.add(mesh(sphere(r * 0.2, 12, 10), mat('#ffffff', 0.15), r * 0.24, r * 0.32, r * 1.28));
  g.add(mesh(sphere(r * 0.1, 10, 8), mat('#ffffff', 0.15), -r * 0.2, -r * 0.22, r * 1.3));
  return g;
}

/** Sobrancelha curta e arredondada (cápsula achatada). */
function brow(len: number, color: string, x: number, y: number, z: number, tilt: number): THREE.Mesh {
  const b = mesh(capsule(len * 0.16, len), mat(color, 0.7), x, y, z);
  b.rotation.z = Math.PI / 2 + tilt;
  b.scale.z = 0.55;
  return b;
}

/** Bochecha rosada com pontinho de luz. */
function cheek(r: number, x: number, y: number, z: number, color = '#fda4af'): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(blob(r, mat(color, 0.85), 0, 0, 0, 1, 0.68, 0.38));
  g.add(blob(r * 0.32, mat('#fff1f2', 0.6), -r * 0.3, r * 0.25, r * 0.3, 1, 0.7, 0.4));
  return g;
}

/** Boca sorridente: arco suave + língua discreta. */
function smile(r: number, x: number, y: number, z: number, tongue = true): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const arc = mesh(torus(r, r * 0.3, Math.PI), mat('#7c2d12', 0.55));
  arc.rotation.z = Math.PI;
  g.add(arc);
  if (tongue) g.add(blob(r * 0.52, mat('#fb7185', 0.7), 0, -r * 0.72, -r * 0.1, 1, 0.55, 0.45));
  return g;
}

// ---------------------------------------------------------------- banana
/** Silhueta crescente de banana extrudada — lê de longe, de lado. Em cache:
 *  herói, moedas, emblemas e placa da porta reusam a mesma geometria. */
export function bananaBodyGeometry(scale = 1): THREE.BufferGeometry {
  return cached(`banana|${r3(scale)}`, () => {
    const s = new THREE.Shape();
    // Crescente: curva externa e interna encontrando nas pontas.
    s.moveTo(-0.34, 0.62);
    s.bezierCurveTo(-0.52, 0.18, -0.46, -0.42, -0.08, -0.66);
    s.bezierCurveTo(0.12, -0.78, 0.34, -0.72, 0.4, -0.52);
    s.bezierCurveTo(0.18, -0.44, 0.02, -0.1, 0.02, 0.3);
    s.bezierCurveTo(0.02, 0.52, 0.1, 0.66, 0.2, 0.74);
    s.bezierCurveTo(0.02, 0.8, -0.2, 0.76, -0.34, 0.62);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.4, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.09,
      bevelSegments: 2, curveSegments: 8,
    });
    geo.translate(0, 0, -0.2);
    geo.scale(scale, scale, scale);
    return geo;
  });
}

/** Sulcos longitudinais da casca seguindo o crescente (tubos finos). */
function bananaGrooves(scale: number, z: number, color: string, radius: number): THREE.Group {
  const g = new THREE.Group();
  const lines: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[-0.3, 0.52], [-0.42, 0.05], [-0.34, -0.42], [-0.05, -0.62]], // quina externa
    [[-0.12, 0.58], [-0.2, 0.05], [-0.14, -0.4], [0.1, -0.6]],    // sulco do meio
    [[0.08, 0.6], [0.0, 0.15], [0.04, -0.28], [0.26, -0.5]],      // sulco interno
  ];
  for (const line of lines) {
    const pts = line.map(([x, y]) => new THREE.Vector3(x * scale, y * scale, z));
    g.add(mesh(tube(pts, radius, 24, 8), mat(color, 0.5)));
  }
  return g;
}

export interface HeroRig {
  group: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group; armR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  eyes: THREE.Group;
  /** Quantas cascas restam (0 = pelada). */
  setPeel: (layers: number) => void;
  /** Cor da casca conforme amadurece; pintas só no último estágio. */
  setRipe: (color: string, spots: boolean) => void;
}

const SPINE = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(0.02, -0.52, 0), new THREE.Vector3(0.6, 0.14, 0), new THREE.Vector3(-0.16, 0.92, 0),
);

/** Crescente em volta da espinha. `upTo` corta a casca (com borda rasgada). */
function crescent(upTo: number, fat: number): THREE.BufferGeometry {
  return cached(`cr|${r3(upTo)}|${r3(fat)}`, () => {
    const rings = 20, seg = 16;
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= rings; i++) {
      const u = (i / rings) * upTo;
      const p = SPINE.getPoint(u), tg = SPINE.getTangent(u);
      const n = new THREE.Vector3(tg.y, -tg.x, 0).normalize();
      const r = (0.07 + 0.27 * Math.pow(Math.sin(Math.PI * (0.05 + u * 0.9)), 0.65)) * fat;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        const tear = upTo < 1 && i === rings ? Math.abs(Math.sin(a * 2.5)) * 0.12 : 0;
        pos.push(p.x + n.x * Math.cos(a) * r + tg.x * tear, p.y + n.y * Math.cos(a) * r + tg.y * tear, Math.sin(a) * r);
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < seg; j++) {
        const a = i * (seg + 1) + j, b = a + seg + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    // tampas nas pontas
    for (const ring of [0, rings]) {
      const u = (ring / rings) * upTo;
      const c = SPINE.getPoint(u);
      const centre = pos.length / 3;
      pos.push(c.x, c.y, 0);
      for (let j = 0; j < seg; j++) {
        const a = ring * (seg + 1) + j;
        if (ring === 0) idx.push(centre, a + 1, a); else idx.push(centre, a, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

export function makeHero(accent = '#ef4444'): HeroRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.78;
  group.add(body);

  // Materiais exclusivos do herói: a cor muda com o amadurecimento.
  const skin = new THREE.MeshStandardMaterial({ color: '#b6e23a', roughness: 0.38, side: THREE.DoubleSide });
  skin.userData.live = true; // muda de cor conforme amadurece
  body.add(shadowed(mesh(crescent(1, 0.86), mat('#fff0b8', 0.6))));
  const coatGeo = [crescent(1, 1), crescent(0.32, 1), crescent(0.58, 1), crescent(1, 1)];
  const coat = shadowed(mesh(coatGeo[3], skin));
  coat.userData.keep = true; // troca de forma quando perde casca
  body.add(coat);

  const stem = mesh(capsule(0.065, 0.16), mat('#5f8a1e', 0.65), -0.2, 1.0, 0);
  stem.rotation.z = 0.55;
  body.add(stem);

  const eyes = new THREE.Group();
  const eL = eye(0.105); eL.position.set(0.0, 0.34, 0.31);
  const eR = eye(0.105); eR.position.set(0.24, 0.34, 0.29);
  eyes.add(eL, eR);
  body.add(eyes);
  body.add(brow(0.09, '#7c4a0a', 0.0, 0.52, 0.34, 0.2), brow(0.09, '#7c4a0a', 0.25, 0.52, 0.32, -0.2));
  body.add(cheek(0.07, -0.02, 0.16, 0.34), cheek(0.07, 0.33, 0.15, 0.28));
  body.add(smile(0.09, 0.15, 0.18, 0.37));

  // Abas de casca abertas: só aparecem quando já perdeu alguma.
  const flaps = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    const flap = shadowed(mesh(capsule(0.1, 0.3), skin, 0, 0.18, 0));
    flap.scale.set(1.2, 1, 0.34);
    pivot.add(flap);
    pivot.userData.side = side;
    pivot.userData.keep = true;
    body.add(pivot);
    return pivot;
  });

  // Lenço do visual escolhido.
  const scarf = mesh(torus(0.29, 0.07), mat(accent, 0.75), 0.24, -0.06, 0);
  scarf.rotation.x = Math.PI / 2.15;
  body.add(scarf, mesh(capsule(0.06, 0.18), mat(accent, 0.75), 0.5, -0.2, 0.14));

  const limb = (x: number, y: number, z: number, len: number, tip: THREE.Object3D): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.add(shadowed(mesh(capsule(0.065, len), mat('#7c4a0a', 0.6), 0, -len / 2, 0)));
    tip.position.y = -len - 0.08;
    pivot.add(tip);
    group.add(pivot);
    return pivot;
  };
  const shoe = () => {
    const g = new THREE.Group();
    g.add(shadowed(blob(0.15, mat(accent, 0.45), 0.06, 0, 0, 1.35, 0.72, 1)));
    g.add(mesh(roundedBox(0.4, 0.07, 0.26, 0.035), mat('#ffffff', 0.55), 0.07, -0.09, 0));
    return g;
  };
  const glove = () => {
    const g = new THREE.Group();
    g.add(shadowed(blob(0.12, mat('#ffffff', 0.45), 0, 0, 0)));
    return g;
  };
  const legL = limb(-0.06, 0.4, 0.16, 0.24, shoe());
  const legR = limb(0.28, 0.4, -0.12, 0.24, shoe());
  const armL = limb(-0.04, 0.86, 0.36, 0.32, glove());
  const armR = limb(0.5, 0.86, -0.16, 0.32, glove());

  let layersNow = 3;
  const setPeel = (layers: number) => {
    layersNow = Math.max(0, Math.min(3, layers));
    coat.visible = layersNow > 0;
    coat.geometry = coatGeo[layersNow];
    for (const f of flaps) {
      const side = f.userData.side as number;
      f.visible = layersNow > 0 && layersNow < 3;
      f.position.set(layersNow === 2 ? 0.2 : 0.22, layersNow === 2 ? 0.16 : -0.22, side * 0.24);
      f.rotation.set(side * 1.25, 0, -0.5 * side);
    }
  };
  setPeel(3);
  const setRipe = (color: string, spots: boolean) => {
    skin.color.set(color);
    freckles.visible = spots && layersNow === 3;
  };
  const freckles = new THREE.Group();
  for (const [x, y, r] of [[0.28, -0.08, 0.045], [0.16, -0.3, 0.035], [0.38, 0.12, 0.03], [0.04, 0.66, 0.035]]) {
    freckles.add(blob(r, mat('#7c4a0a', 0.8), x, y, 0.33, 1, 1.2, 0.35));
  }
  freckles.userData.keep = true;
  freckles.visible = false;
  body.add(freckles);

  return { group, body, armL, armR, legL, legR, eyes, setPeel, setRipe };
}

// ---------------------------------------------------------------- abacaxi
let pineappleMat: THREE.MeshStandardMaterial | null = null;
function pineappleMaterial(): THREE.MeshStandardMaterial {
  if (pineappleMat) return pineappleMat;
  // Casca xadrez em canvas: losangos com centro claro e sulco escuro,
  // reusada como bump para o relevo acompanhar o desenho.
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fbbf24'); grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
  const cell = 64;
  for (let row = -1; row < 5; row++) {
    for (let col = -1; col < 5; col++) {
      const cx = col * cell + (row % 2 ? cell / 2 : 0);
      const cy = row * cell;
      ctx.beginPath();
      ctx.moveTo(cx, cy - cell / 2); ctx.lineTo(cx + cell / 2, cy);
      ctx.lineTo(cx, cy + cell / 2); ctx.lineTo(cx - cell / 2, cy);
      ctx.closePath();
      ctx.fillStyle = (row + col) % 2 ? '#f59e0b' : '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 7; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#92400e'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx - 10, cy - 12, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,247,214,0.75)'; ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2.4, 1.7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  pineappleMat = new THREE.MeshStandardMaterial({
    map: tex, bumpMap: tex, bumpScale: 0.25, roughness: 0.62, metalness: 0, envMapIntensity: 0.5,
  });
  return pineappleMat;
}

export function makePineapple(): THREE.Group {
  const g = new THREE.Group();
  const body = shadowed(mesh(sphere(0.52, 36, 28), pineappleMaterial(), 0, 0.62, 0));
  body.scale.set(0.88, 1.18, 0.88);
  g.add(body);
  // Base da coroa
  const crownBase = mesh(torus(0.16, 0.05), mat('#15803d', 0.65), 0, 1.17, 0);
  crownBase.rotation.x = Math.PI / 2;
  g.add(crownBase);
  // Coroa de folhas CURTAS e arredondadas (cápsula achatada, sem cone),
  // abertura modesta e inclinadas para trás — coroa legível, sem virar
  // estrela/catavento maior que o corpo.
  for (let i = 0; i < 7; i++) {
    const leafColor = i % 2 ? '#16a34a' : '#22c55e';
    const leaf = shadowed(mesh(capsule(0.055, 0.26), mat(leafColor, 0.58), 0, 0.17, 0));
    leaf.scale.set(1.45, 1, 0.42);
    const vein = mesh(capsule(0.013, 0.24), mat('#bbf7d0', 0.6), 0, 0.17, 0.028);
    vein.scale.z = 0.5;
    const pivot = new THREE.Group();
    pivot.position.y = 1.15;
    pivot.rotation.z = (i - 3) * 0.21;
    pivot.rotation.x = -0.22;
    pivot.rotation.y = (i % 3 - 1) * 0.22;
    pivot.add(leaf, vein);
    g.add(pivot);
  }
  const eL = eye(0.085); eL.position.set(-0.17, 0.84, 0.42);
  const eR = eye(0.085); eR.position.set(0.17, 0.84, 0.42);
  g.add(eL, eR);
  g.add(brow(0.07, '#92400e', -0.17, 0.99, 0.45, 0.15));
  g.add(brow(0.07, '#92400e', 0.17, 0.99, 0.45, -0.15));
  g.add(cheek(0.07, -0.3, 0.66, 0.35));
  g.add(cheek(0.07, 0.3, 0.66, 0.35));
  g.add(smile(0.08, 0, 0.64, 0.45));
  for (const side of [-1, 1] as const) {
    // Braço com pivô no ombro apontando para FORA e para cima: Game.tsx
    // anima rotation.z do 'armR' em torno de -0.9 (acenando); o esquerdo
    // espelha em +0.9. (Antes o sinal cruzava os braços sobre o rosto.)
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 0.78, 0);
    arm.rotation.z = -side * 0.85;
    arm.name = side < 0 ? 'armL' : 'armR';
    const limb = shadowed(mesh(capsule(0.062, 0.26), mat('#d97706', 0.62), 0, 0.17, 0));
    const hand = shadowed(blob(0.095, mat('#f59e0b', 0.58), 0, 0.4, 0, 1, 1.1, 1));
    const thumb = blob(0.045, mat('#f59e0b', 0.58), -side * 0.08, 0.36, 0.04, 1, 1.3, 1);
    arm.add(limb, hand, thumb);
    g.add(arm);
    // Pé com solinha
    const foot = shadowed(blob(0.135, mat('#92400e', 0.62), side * 0.22, 0.08, 0.1, 1.35, 0.58, 1.05));
    const sole = mesh(roundedBox(0.36, 0.06, 0.26, 0.03), mat('#fff7e0', 0.65), side * 0.22 + 0.02, 0.03, 0.1);
    g.add(foot, sole);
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

// Asa translúcida compartilhada por todos os monstros.
const wingMaterial = new THREE.MeshStandardMaterial({
  color: '#bae6fd', roughness: 0.22, metalness: 0, transparent: true, opacity: 0.5,
  side: THREE.DoubleSide, envMapIntensity: 0.8,
});

export function makeMonster(kind: number, scale = 1): MonsterRig {
  const look = MONSTER_LOOKS[kind % MONSTER_LOOKS.length];
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.52;
  group.add(body);
  const limbs: THREE.Group[] = [];
  const wings: THREE.Group[] = [];

  const torso = shadowed(mesh(sphere(0.46, 34, 26), mat(look.body, 0.68)));
  torso.scale.set(1.15, 0.92, 0.9);
  body.add(torso);
  // Barriga creme com costurinhas (arcos finos)
  const belly = blob(0.34, mat('#fff7e0', 0.82), 0.08, -0.12, 0.22, 1, 0.9, 0.65);
  body.add(belly);
  for (let i = 0; i < 3; i++) {
    const stitch = mesh(torus(0.2 - i * 0.015, 0.014, Math.PI * 0.9), mat('#d6c9a8', 0.8),
      0.08, 0.02 - i * 0.14, 0.42 - i * 0.02);
    stitch.rotation.z = Math.PI * 1.05;
    stitch.scale.set(1, 0.55, 0.5);
    body.add(stitch);
  }
  // Manchinhas nas costas/lateral (accent achatado sobre a superfície)
  const spots: ReadonlyArray<readonly [number, number, number, number]> = [
    [-0.32, 0.24, 0.3, 0.09], [-0.05, 0.34, 0.26, 0.07], [0.18, 0.2, 0.34, 0.06],
    [-0.42, -0.05, 0.24, 0.07], [-0.2, 0.28, -0.3, 0.08],
  ];
  for (const [sx, sy, sz, sr] of spots) {
    body.add(blob(sr, mat(look.accent, 0.7), sx, sy, sz, 1, 0.85, 0.35));
  }
  // Rabo curvo em tubo com ponta arredondada (mais curto, sem dominar)
  const tailPts = [
    new THREE.Vector3(-0.44, 0.02, -0.05), new THREE.Vector3(-0.64, 0.06, -0.05),
    new THREE.Vector3(-0.76, 0.2, -0.05), new THREE.Vector3(-0.8, 0.36, -0.05),
  ];
  const tail = shadowed(mesh(tube(tailPts, 0.08, 20, 12), mat(look.body, 0.68)));
  const tailTip = blob(0.09, mat(look.accent, 0.62), -0.8, 0.4, -0.05, 0.9, 1.15, 0.9);
  body.add(tail, tailTip);
  // Espinhos CURTOS e arredondados nas costas, atrás (z negativo) e longe
  // da cabeça — cápsula, sem cone espetando ao lado do rosto.
  for (let i = 0; i < 3; i++) {
    const spike = new THREE.Group();
    spike.position.set(-0.34 + i * 0.26, 0.36 - Math.abs(i - 1) * 0.05, -0.1);
    spike.rotation.z = -0.2;
    const spikeBody = shadowed(mesh(capsule(0.058, 0.1), mat(look.accent, 0.58), 0, 0.06, 0));
    spikeBody.scale.z = 0.7;
    spike.add(spikeBody, blob(0.03, mat(look.accent, 0.58), 0, 0.16, 0));
    body.add(spike);
  }
  // Perninhas com pezinho e dedinhos
  for (const [lx, lz] of [[-0.3, 0.22], [0.3, 0.22], [-0.3, -0.22], [0.3, -0.22]] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.34, lz);
    const leg = shadowed(mesh(capsule(0.085, 0.2), mat(look.body, 0.68), 0, -0.16, 0));
    const foot = shadowed(blob(0.11, mat(look.accent, 0.62), 0.05, -0.29, 0, 1.4, 0.6, 1.05));
    pivot.add(leg, foot);
    for (const dz of [-0.055, 0.055]) {
      pivot.add(blob(0.042, mat('#fff7e0', 0.6), 0.18, -0.31, dz, 1.15, 0.7, 1));
    }
    group.add(pivot);
    limbs.push(pivot);
  }
  // Asas translúcidas MENORES, as duas ATRÁS do corpo (z negativo),
  // espiando pela lateral das costas em leque — a da frente não cobre mais
  // corpo/rosto como uma elipse gigante voltada para a câmera.
  for (const side of [-1, 1] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(-0.22, 0.8, -0.26);
    pivot.rotation.z = side * 0.38;
    const wing = mesh(sphere(0.25, 26, 20), wingMaterial, -0.2, 0.06, 0);
    wing.scale.set(1.25, 0.48, 0.12);
    const wingSmall = mesh(sphere(0.17, 22, 16), wingMaterial, -0.34, -0.06, 0.01);
    wingSmall.scale.set(1.15, 0.45, 0.11);
    const vein = mesh(capsule(0.013, 0.36), mat('#e0f2fe', 0.4), -0.22, 0.06, 0.035);
    vein.rotation.z = Math.PI / 2.2;
    pivot.add(wing, wingSmall, vein);
    group.add(pivot);
    wings.push(pivot);
  }

  // Cabeça do outro animal
  const head = new THREE.Group();
  head.position.set(0.48, 0.92, 0);
  group.add(head);
  const skull = shadowed(mesh(sphere(0.34, 34, 26), mat(look.head, 0.62)));
  head.add(skull);
  // Topete / franja accent (menor, atrás da linha dos olhos)
  head.add(blob(0.14, mat(look.accent, 0.65), -0.02, 0.29, -0.02, 1.1, 0.5, 0.95));
  // Rosto FRONTAL e alinhado (centro x≈0.04): focinho, nariz, boca e os
  // dois olhos no mesmo plano — nada escondido na lateral da cabeça.
  const muzzle = blob(0.18, mat('#fff7e0', 0.82), 0.04, -0.11, 0.22, 1.1, 0.75, 0.8);
  head.add(muzzle);
  const nose = blob(0.062, mat('#1f2937', 0.42), 0.04, -0.02, 0.4, 1, 0.85, 0.9);
  head.add(nose);
  head.add(blob(0.02, mat('#ffffff', 0.3), 0.07, 0.015, 0.45)); // brilho do focinho
  // Boca + dentinhos arredondados (cápsula, sem cone)
  const mouth = mesh(torus(0.09, 0.02, Math.PI * 0.9), mat('#7c2d12', 0.55), 0.04, -0.15, 0.38);
  mouth.rotation.set(0.15, 0, Math.PI * 1.02);
  head.add(mouth);
  for (const dx of [-0.06, 0.06]) {
    const tooth = mesh(capsule(0.032, 0.05), mat('#ffffff', 0.38), 0.04 + dx, -0.22, 0.36);
    tooth.scale.z = 0.7;
    head.add(tooth);
  }
  const eL = eye(0.088, '#7c2d12'); eL.position.set(-0.11, 0.13, 0.29);
  const eR = eye(0.088, '#7c2d12'); eR.position.set(0.19, 0.13, 0.27);
  head.add(eL, eR);
  // Sobrancelhas bravinhas (fofo, não assustador) + bochechas dos dois lados
  head.add(brow(0.075, look.accent, -0.12, 0.28, 0.31, -0.3));
  head.add(brow(0.075, look.accent, 0.2, 0.28, 0.29, 0.3));
  head.add(cheek(0.06, -0.2, -0.1, 0.25));
  head.add(cheek(0.06, 0.28, -0.1, 0.19));
  // Orelhas/chifres conforme o híbrido, sempre com miolo
  const earKind = kind % 3;
  for (const side of [-1, 1] as const) {
    if (earKind === 0) {
      // Orelha pontuda mas CURTA e arredondada (cápsula achatada, sem cone)
      const ear = new THREE.Group();
      ear.position.set(-0.04, 0.32, side * 0.19);
      ear.rotation.x = side * 0.3;
      const outer = shadowed(mesh(capsule(0.068, 0.13), mat(look.head, 0.62), 0, 0.07, 0));
      outer.scale.set(1, 1, 0.6);
      const inner = blob(0.045, mat('#fda4af', 0.7), 0, 0.07, side * 0.04, 0.7, 1.2, 0.35);
      ear.add(outer, inner, blob(0.03, mat(look.head, 0.62), 0, 0.19, 0));
      head.add(ear);
    } else if (earKind === 1) {
      const ear = shadowed(blob(0.12, mat(look.accent, 0.62), -0.06, 0.28, side * 0.22, 0.7, 1, 0.45));
      const inner = blob(0.075, mat('#fda4af', 0.72), -0.04, 0.28, side * 0.27, 0.6, 0.9, 0.3);
      head.add(ear, inner);
    } else {
      // Chifre curto e arredondado (cápsula + pontinha esfera, sem cone)
      const horn = new THREE.Group();
      horn.position.set(-0.02, 0.34, side * 0.17);
      horn.rotation.x = side * 0.45;
      const hornBody = shadowed(mesh(capsule(0.05, 0.16), mat('#fef3c7', 0.48), 0, 0.09, 0));
      const hornRing = mesh(torus(0.052, 0.015), mat('#f59e0b', 0.55), 0, 0.01, 0);
      hornRing.rotation.x = Math.PI / 2;
      horn.add(hornBody, hornRing, blob(0.032, mat('#fef3c7', 0.48), 0, 0.23, 0));
      head.add(horn);
    }
  }
  // Juba fofa para leões/chefões (kind 10, 11): anel de bolinhas ATRÁS da
  // cabeça (z negativo), menor — emoldura o rosto sem cobri-lo nem virar
  // massa maior que o corpo.
  if (kind === 10 || kind === 11) {
    const mane = new THREE.Group();
    mane.position.set(0.02, 0.02, -0.1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const puff = shadowed(blob(0.105, mat(i % 2 ? '#b45309' : '#d97706', 0.85),
        Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0, 1, 1, 0.8));
      mane.add(puff);
    }
    head.add(mane);
  }
  group.scale.setScalar(scale);
  return { group, body, head, limbs, wings };
}

// ---------------------------------------------------------------- robô lunar
export function makeRobot(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = mat('#e2e8f0', 0.34);
  const accent = mat('#38bdf8', 0.42);
  // Tronco ovoide em lathe (perfil suave, sem emenda de esfera achatada)
  const torso = shadowed(mesh(lathe([
    [0.02, -0.44], [0.26, -0.4], [0.4, -0.22], [0.45, 0.02], [0.42, 0.24], [0.3, 0.4], [0.12, 0.48],
  ]), bodyMat, 0, 0.85, 0));
  torso.scale.z = 0.9;
  g.add(torso);
  // Cinturão + luz da barriga com anel
  const belt = mesh(torus(0.4, 0.045), accent, 0, 0.58, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.9, 1);
  g.add(belt);
  const bellyRing = mesh(torus(0.17, 0.035), accent, 0, 0.82, 0.37);
  const bellyLight = mesh(sphere(0.145, 26, 20), glowMat('#38bdf8', 0.85), 0, 0.82, 0.36);
  bellyLight.scale.z = 0.55;
  g.add(bellyRing, bellyLight);
  // Botõezinhos do peito
  const buttonColors = ['#f87171', '#fde047', '#4ade80'];
  buttonColors.forEach((c, i) => {
    // z=0.4: sobre a superfície do tronco (antes ficavam embutidos/invisíveis)
    g.add(blob(0.038, glowMat(c, 0.7), -0.13 + i * 0.13, 1.08, 0.4, 1, 1, 0.6));
  });
  // Pescoço/colcolarinho
  const collar = mesh(torus(0.2, 0.06), accent, 0, 1.3, 0);
  collar.rotation.x = Math.PI / 2;
  g.add(collar);
  const head = shadowed(mesh(sphere(0.34, 36, 28), bodyMat, 0, 1.54, 0));
  g.add(head);
  // Faixa no topo da cabeça (mais alta e fina, sem cruzar os olhos do visor)
  const headStripe = mesh(torus(0.315, 0.028), accent, 0, 1.67, 0);
  headStripe.rotation.x = Math.PI / 2.15;
  g.add(headStripe);
  const visor = mesh(sphere(0.27, 32, 24), mat('#0f172a', 0.22), 0, 1.56, 0.14);
  visor.scale.set(1, 0.72, 0.72);
  g.add(visor);
  // Olhos-pílula brilhantes + boquinha de luz + bochechas holográficas
  for (const side of [-1, 1] as const) {
    const eyeDot = mesh(capsule(0.045, 0.055), glowMat('#67e8f9', 1.5), side * 0.12, 1.6, 0.37);
    g.add(eyeDot);
    g.add(blob(0.016, mat('#ffffff', 0.2), side * 0.12 + 0.018, 1.65, 0.415));
    g.add(blob(0.05, glowMat('#f9a8d4', 0.45), side * 0.21, 1.47, 0.31, 1, 0.65, 0.4));
  }
  const mouthLight = mesh(torus(0.055, 0.016, Math.PI), glowMat('#67e8f9', 1.2), 0, 1.47, 0.385);
  mouthLight.rotation.z = Math.PI;
  g.add(mouthLight);
  for (const side of [-1, 1] as const) {
    // Orelha-disco com miolo
    const ear = shadowed(mesh(cylinder(0.1, 0.1, 0.1), accent, side * 0.36, 1.54, 0));
    ear.rotation.z = Math.PI / 2;
    const earCore = blob(0.05, glowMat('#7dd3fc', 0.8), side * 0.42, 1.54, 0, 0.6, 1, 1);
    g.add(ear, earCore);
    // Braço articulado: Game.tsx anima rotation.z do 'armR' (acenando)
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 1.08, 0);
    arm.name = side < 0 ? 'armL' : 'armR';
    const shoulder = shadowed(blob(0.115, accent, 0, 0, 0));
    const limb = shadowed(mesh(capsule(0.078, 0.28), bodyMat, 0, -0.22, 0));
    const cuff = mesh(torus(0.082, 0.028), accent, 0, -0.4, 0);
    cuff.rotation.x = Math.PI / 2;
    const hand = shadowed(blob(0.11, accent, 0, -0.52, 0, 1, 1.08, 1));
    arm.add(shoulder, limb, cuff, hand);
    for (const dz of [-0.05, 0.05]) {
      const finger = mesh(capsule(0.028, 0.06), accent, 0, -0.64, dz);
      finger.rotation.x = dz > 0 ? 0.25 : -0.25;
      arm.add(finger);
    }
    arm.rotation.z = side * 0.4;
    g.add(arm);
  }
  // Antena com bolinha brilhante e halo — 'antennaBall' pulsa no Game.tsx
  const antenna = mesh(capsule(0.025, 0.24), accent, 0, 2.0, 0);
  const antennaBall = mesh(sphere(0.07, 24, 18), glowMat('#fde047', 1.15), 0, 2.18, 0);
  antennaBall.name = 'antennaBall';
  const halo = mesh(torus(0.11, 0.014), glowMat('#fde047', 0.7), 0, 2.18, 0);
  halo.rotation.x = Math.PI / 2.6;
  g.add(antenna, antennaBall, halo);
  // Base flutuante em lathe + anel de propulsão + luzinhas
  const base = shadowed(mesh(lathe([
    [0.02, -0.12], [0.3, -0.12], [0.44, -0.04], [0.46, 0.05], [0.36, 0.13], [0.2, 0.17],
  ]), accent, 0, 0.34, 0));
  g.add(base);
  const thrust = mesh(torus(0.3, 0.04), glowMat('#38bdf8', 0.9), 0, 0.23, 0);
  thrust.rotation.x = Math.PI / 2;
  g.add(thrust);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    g.add(blob(0.035, glowMat('#bae6fd', 0.9), Math.cos(a) * 0.42, 0.36, Math.sin(a) * 0.42));
  }
  return g;
}

// ---------------------------------------------------------------- coletáveis
export function makeCoinBanana(): THREE.Group {
  const g = new THREE.Group();
  // Geometria e material compartilhados: moeda é o item mais repetido da fase.
  const b = mesh(bananaBodyGeometry(0.34), glowMat('#ffd23f', 0.22));
  g.add(b);
  g.add(bananaGrooves(0.34, 0.1, '#f5b301', 0.008));
  const stem = mesh(capsule(0.03, 0.07), mat('#65a30d', 0.65), -0.05, 0.28, 0);
  stem.rotation.z = -0.5;
  g.add(stem, blob(0.028, mat('#84cc16', 0.6), -0.085, 0.33, 0));
  // Brilhinho de coletável
  const sparkle = mesh(cached('octa', () => new THREE.OctahedronGeometry(0.045)),
    glowMat('#fff7d6', 0.9), 0.16, 0.18, 0.12);
  sparkle.scale.y = 1.7;
  g.add(sparkle);
  return g;
}

export function makeCrate(gift: string): THREE.Group {
  const g = new THREE.Group();
  const color = ({ casca: '#a3e635', star: '#fde047', wings: '#7dd3fc', magnet: '#f87171', endless: '#c084fc', shield: '#34d399' } as Record<string, string>)[gift] ?? '#fbbf24';
  const wood = mat('#92400e', 0.72);
  const bodyMesh = shadowed(mesh(roundedBox(0.85, 0.85, 0.85, 0.13), mat(color, 0.52)));
  g.add(bodyMesh);
  // Cintas de madeira arredondadas (topo/base) + postes nos cantos
  for (const fy of [0.35, -0.35]) {
    g.add(shadowed(mesh(roundedBox(0.92, 0.17, 0.92, 0.07), wood, 0, fy, 0)));
  }
  for (const cx of [-0.4, 0.4]) {
    for (const cz of [-0.4, 0.4]) {
      g.add(mesh(capsule(0.055, 0.62), wood, cx, 0, cz));
    }
  }
  // Fita do presente cruzando a tampa
  const ribbon = mat('#fff7e0', 0.6);
  g.add(mesh(roundedBox(0.2, 0.06, 0.88, 0.03), ribbon, 0, 0.45, 0));
  g.add(mesh(roundedBox(0.88, 0.06, 0.2, 0.03), ribbon, 0, 0.45, 0));
  // Emblema banana sobre medalhão, com rebites nos cantos da frente
  const medallion = mesh(cylinder(0.3, 0.3, 0.05), mat('#fff7e0', 0.55), 0, 0.02, 0.43);
  medallion.rotation.x = Math.PI / 2;
  const medallionRing = mesh(torus(0.3, 0.028), wood, 0, 0.02, 0.46);
  const emblem = mesh(bananaBodyGeometry(0.36), mat('#f59e0b', 0.5), 0, 0.02, 0.47);
  g.add(medallion, medallionRing, emblem);
  for (const rx of [-0.33, 0.33]) {
    for (const ry of [-0.33, 0.33]) {
      g.add(blob(0.035, mat('#fde047', 0.4), rx, ry, 0.44, 1, 1, 0.6));
    }
  }
  return g;
}

export function makeSpring(): THREE.Group {
  const g = new THREE.Group();
  // Base em lathe com borda suave
  const base = shadowed(mesh(lathe([
    [0.02, 0], [0.44, 0], [0.52, 0.06], [0.5, 0.14], [0.38, 0.2], [0.2, 0.22],
  ]), mat('#64748b', 0.48), 0, 0, 0));
  g.add(base);
  // Mola em hélice de verdade (tubo) entre base e almofada
  const helixPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * Math.PI * 6;
    helixPts.push(new THREE.Vector3(Math.cos(a) * 0.27, 0.14 + t * 0.16, Math.sin(a) * 0.27));
  }
  const coil = mesh(tube(helixPts, 0.035, 72, 10), mat('#94a3b8', 0.38));
  g.add(coil);
  // Almofada vermelha arredondada — 'pad' desce no squash (base y=0.34)
  const pad = shadowed(mesh(lathe([
    [0.02, -0.09], [0.34, -0.09], [0.46, -0.04], [0.48, 0.03], [0.4, 0.1], [0.2, 0.13], [0.02, 0.13],
  ]), mat('#ef4444', 0.44), 0, 0.34, 0));
  pad.name = 'pad';
  g.add(pad);
  const padRing = mesh(torus(0.3, 0.035), mat('#ffffff', 0.55), 0, 0.45, 0);
  padRing.rotation.x = Math.PI / 2;
  padRing.scale.set(1, 1, 0.55);
  const padCenter = blob(0.11, mat('#facc15', 0.45), 0, 0.46, 0, 1, 0.45, 1);
  g.add(padRing, padCenter);
  return g;
}

export function makeFlag(accent: string): THREE.Group {
  const g = new THREE.Group();
  // Basezinha + mastro com anéis + bolinha dourada
  const base = shadowed(mesh(lathe([
    [0.02, 0], [0.3, 0], [0.34, 0.07], [0.2, 0.16], [0.09, 0.2],
  ]), mat('#94a3b8', 0.45), 0, 0, 0));
  const pole = shadowed(mesh(cylinder(0.045, 0.055, 3.4, 20), mat('#e2e8f0', 0.38), 0, 1.7, 0));
  g.add(base, pole);
  for (const ry of [0.5, 3.28]) {
    const ring = mesh(torus(0.065, 0.02), mat('#facc15', 0.4), 0, ry, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  const ball = shadowed(mesh(sphere(0.12, 26, 20), mat('#ffd23f', 0.32), 0, 3.5, 0));
  g.add(ball, blob(0.035, mat('#fff7d6', 0.3), -0.04, 3.57, 0.09));
  // Bandeira ondulada extrudada com bevel — material EXCLUSIVO (fora do
  // cache): o checkpoint pinta a 'flag' de verde sem afetar as outras.
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.bezierCurveTo(0.42, 0.1, 0.85, -0.12, 1.28, -0.3);
  flagShape.bezierCurveTo(0.85, -0.42, 0.42, -0.58, 0, -0.68);
  flagShape.closePath();
  const flagGeo = cached('flagGeo', () => new THREE.ExtrudeGeometry(flagShape, {
    depth: 0.045, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018,
    bevelSegments: 1, curveSegments: 8,
  }));
  const flag = shadowed(mesh(flagGeo, new THREE.MeshStandardMaterial({
    color: accent, roughness: 0.58, metalness: 0, envMapIntensity: 0.5, side: THREE.DoubleSide,
  }), 0.05, 3.32, -0.02));
  flag.name = 'flag';
  g.add(flag);
  // Emblema banana costurado na bandeira
  const emblem = mesh(bananaBodyGeometry(0.3), mat('#fff7e0', 0.55), 0.42, 2.98, 0.06);
  g.add(emblem);
  return g;
}

/** Porta de madeira com arco — entrada da sala secreta. */
export function makeDoor(accent: string): THREE.Group {
  const g = new THREE.Group();
  const woodDark = mat('#92400e', 0.74);
  const wood = mat('#b45309', 0.68);
  // Brilho da fresta atrás da porta (cantos redondos, sem box cru)
  const glow = mesh(roundedBox(1.34, 2.42, 0.08, 0.16), new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 0.55, transparent: true, opacity: 0.5,
    roughness: 0.6, metalness: 0,
  }), 0, 1.2, -0.64);
  const frame = shadowed(mesh(roundedBox(1.52, 2.52, 0.3, 0.14), woodDark, 0, 1.26, -0.55));
  g.add(glow, frame);
  // Arco superior: meio-torus grosso + bolinhas nas pontas
  const arch = shadowed(mesh(torus(0.72, 0.16, Math.PI), woodDark, 0, 2.5, -0.5));
  g.add(arch);
  for (const side of [-1, 1] as const) {
    g.add(blob(0.15, woodDark, side * 0.72, 2.48, -0.5));
    // Coluninha lateral com capitel
    const column = shadowed(mesh(capsule(0.11, 2.1), woodDark, side * 0.72, 1.24, -0.44));
    const capital = blob(0.16, wood, side * 0.72, 2.32, -0.44, 1, 0.7, 1);
    g.add(column, capital);
  }
  g.add(blob(0.13, mat('#fde047', 0.4), 0, 3.24, -0.5)); // chave do arco
  // Painel com tábuas verticais — 'panel' balança rotation.y no Game.tsx
  const panel = shadowed(mesh(roundedBox(1.18, 2.26, 0.16, 0.09), wood, 0, 1.13, -0.42));
  panel.name = 'panel';
  g.add(panel);
  for (const gx of [-0.3, 0, 0.3]) {
    const groove = mesh(capsule(0.02, 1.95), mat('#7c2d12', 0.75), gx, 1.13, -0.33);
    groove.scale.z = 0.5;
    g.add(groove);
  }
  // Travessas horizontais com rebites
  for (const ty of [0.42, 1.84]) {
    g.add(mesh(roundedBox(1.06, 0.17, 0.07, 0.035), woodDark, 0, ty, -0.32));
    for (const rx of [-0.42, 0, 0.42]) {
      g.add(blob(0.032, mat('#fde047', 0.4), rx, ty, -0.28, 1, 1, 0.6));
    }
  }
  // Maçaneta com espelho + dobradiças
  const knobPlate = mesh(cylinder(0.1, 0.1, 0.045), mat('#f59e0b', 0.4), 0.42, 1.13, -0.31);
  knobPlate.rotation.x = Math.PI / 2;
  const knob = shadowed(mesh(sphere(0.09, 24, 18), mat('#fde047', 0.32), 0.42, 1.13, -0.24));
  g.add(knobPlate, knob, blob(0.026, mat('#fff7d6', 0.3), 0.39, 1.18, -0.17));
  for (const hy of [0.7, 1.6]) {
    const hinge = mesh(capsule(0.045, 0.16), mat('#78350f', 0.6), -0.56, hy, -0.33);
    g.add(hinge);
  }
  // Placa banana sobre medalhão + degrau de entrada
  const medallion = mesh(cylinder(0.27, 0.27, 0.05), mat('#fff7e0', 0.55), 0, 1.98, -0.33);
  medallion.rotation.x = Math.PI / 2;
  const sign = mesh(bananaBodyGeometry(0.34), mat('#f59e0b', 0.5), 0, 1.98, -0.29);
  const step = shadowed(mesh(roundedBox(1.5, 0.14, 0.55, 0.06), mat('#a8a29e', 0.8), 0, 0.07, -0.18));
  g.add(medallion, sign, step);
  return g;
}

// ---------------------------------------------------------------- Sem Casca
/** O liquidificador bravo que persegue. Base em y=0. */
export function makeBlender(): THREE.Group {
  const g = new THREE.Group();
  g.add(shadowed(mesh(roundedBox(2.4, 1.3, 1.8, 0.35), mat('#e11d48', 0.3), 0, 0.65, 0)));
  const glass = new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.08, transparent: true, opacity: 0.34, side: THREE.DoubleSide });
  g.add(mesh(new THREE.CylinderGeometry(1.3, 0.95, 3.2, 32, 1, true), glass, 0, 2.9, 0));
  g.add(shadowed(mesh(cylinder(1.12, 0.95, 1.5, 32), mat('#fb7cb8', 0.28), 0, 2.1, 0)));
  g.add(shadowed(mesh(cylinder(1.4, 1.4, 0.32, 32), mat('#1f2430', 0.35), 0, 4.65, 0)));
  const eL = eye(0.24, '#7f1d1d'); eL.position.set(-0.4, 3.5, 1.1);
  const eR = eye(0.24, '#7f1d1d'); eR.position.set(0.4, 3.5, 1.1);
  g.add(eL, eR, brow(0.3, '#111827', -0.4, 3.88, 1.28, -0.4), brow(0.3, '#111827', 0.4, 3.88, 1.28, 0.4));
  const blades = new THREE.Group();
  blades.name = 'blades';
  blades.position.y = 1.5;
  for (const a of [0, Math.PI / 2]) {
    const blade = mesh(roundedBox(1.7, 0.08, 0.2, 0.04), mat('#cbd5e1', 0.2));
    blade.rotation.y = a;
    blades.add(blade);
  }
  g.add(blades);
  return g;
}

/** Foguete da volta da Lua. */
export function makeRocket(): THREE.Group {
  const g = new THREE.Group();
  g.add(shadowed(mesh(capsule(0.55, 1.5), mat('#f8fafc', 0.3), 0, 1.6, 0)));
  g.add(shadowed(mesh(new THREE.ConeGeometry(0.5, 0.9, 28), mat('#e11d48', 0.35), 0, 3.25, 0)));
  const window_ = mesh(sphere(0.25), mat('#38bdf8', 0.12), 0, 2.0, 0.46);
  g.add(window_, mesh(torus(0.27, 0.05), mat('#64748b', 0.4), 0, 2.0, 0.52));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const fin = shadowed(mesh(roundedBox(0.14, 0.8, 0.5, 0.06), mat('#e11d48', 0.4), Math.cos(a) * 0.6, 0.65, Math.sin(a) * 0.6));
    fin.rotation.y = -a + Math.PI / 2;
    g.add(fin);
  }
  g.add(mesh(cylinder(0.3, 0.4, 0.3), mat('#475569', 0.5), 0, 0.42, 0));
  return g;
}

/** Casca solta: pétalas amarelas abertas (projétil, chão e bônus). */
export function makePeel(color = '#ffd23f'): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const petal = shadowed(mesh(capsule(0.09, 0.28), mat(color, 0.4), Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18));
    petal.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
    petal.scale.z = 0.5;
    g.add(petal);
  }
  g.add(blob(0.13, mat('#fff0b8', 0.5), 0, 0.08, 0));
  return g;
}

/** Caixa que o abacaxi joga: escura, com cara feia e um X vermelho. Base em y=0. */
export function makeTrapCrate(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat('#5b2a0c', 0.7);
  g.add(shadowed(mesh(roundedBox(0.8, 0.7, 0.8, 0.08), mat('#a4480f', 0.6), 0, 0.35, 0)));
  for (const y of [0.06, 0.64]) g.add(shadowed(mesh(roundedBox(0.88, 0.13, 0.88, 0.05), wood, 0, y, 0)));
  for (const t of [-1, 1]) {
    const bar = mesh(roundedBox(0.78, 0.11, 0.05, 0.02), mat('#ef4444', 0.45), 0, 0.35, 0.42);
    bar.rotation.z = t * 0.66;
    g.add(bar);
  }
  g.add(mesh(sphere(0.06), mat('#fde047', 0.3), -0.18, 0.5, 0.44), mesh(sphere(0.06), mat('#fde047', 0.3), 0.18, 0.5, 0.44));
  return g;
}
