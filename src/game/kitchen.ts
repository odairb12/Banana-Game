// Os cenários: cada fase é um canto de uma cozinha gigante, com parede que
// recebe as sombras, janelas para o céu e objetos próprios em camadas.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Course, WorldKind } from './courses.ts';
import type { Solid } from './physics.ts';
import { compact } from './optimize';
import { waterBox } from './toys3d';

export interface Palette {
  sky: string; dusk: string; wall: string[]; top: string; front: string; trim: string; accent: string;
  sun: string; hemi: string; bounce: string; sunI: number; hemiI: number;
}

const P = (p: Partial<Palette> & Pick<Palette, 'sky' | 'wall' | 'top' | 'front' | 'trim' | 'accent'>): Palette => ({
  dusk: '#a3568a', sun: '#fff0cc', hemi: '#eaf7ff', bounce: '#a8703c', sunI: 2.5, hemiI: 1.05, ...p,
});

export const PALETTES: Record<WorldKind, Palette> = {
  fruteira: P({ sky: '#8fd8ff', wall: ['#ffffff', '#e8fbff', '#fff6cf', '#ffe9ef', '#e6ffe9'], top: '#e3a45a', front: '#b8732f', trim: '#ffd89a', accent: '#f97316' }),
  feira: P({ sky: '#6fd0ff', wall: ['#fff1c2', '#ffe08a', '#fff8de', '#ffd5a8'], top: '#d98f46', front: '#9c5f2a', trim: '#ffcf7a', accent: '#e11d48' }),
  pia: P({ sky: '#a8e6ff', wall: ['#d7f3ff', '#bfe9fb', '#ffffff', '#c9f7ef'], top: '#f1f5f9', front: '#93a8bd', trim: '#ffffff', accent: '#0ea5e9' }),
  geladeira: P({ sky: '#cfefff', dusk: '#5b7bd6', wall: ['#f4fbff', '#e3f4ff', '#d5ecff'], top: '#e8f7ff', front: '#7fa8c9', trim: '#ffffff', accent: '#38bdf8', sun: '#e3f1ff', hemi: '#dbeeff', bounce: '#6f92b5' }),
  liquidificador: P({ sky: '#ffc9de', dusk: '#7c2d5a', wall: ['#ffe4ef', '#ffd0e3', '#fff5f9'], top: '#f6c9dc', front: '#a8466f', trim: '#ffffff', accent: '#e11d48' }),
  frigideira: P({ sky: '#ffcf8a', dusk: '#7f1d1d', wall: ['#5b5f6b', '#4d515c', '#676c79'], top: '#8a8f9c', front: '#3a3d46', trim: '#c3c8d4', accent: '#f97316', sun: '#ffd9a8', bounce: '#5a2f1f', hemiI: 0.95 }),
  varal: P({ sky: '#7cc8ff', wall: [], top: '#d6a96b', front: '#8f6636', trim: '#fff0c9', accent: '#8b5cf6' }),
  lixeira: P({ sky: '#33345e', dusk: '#1b1030', wall: ['#3d4a3a', '#34402f', '#465340'], top: '#6f7f5b', front: '#39432f', trim: '#a3b07c', accent: '#a3e635', sun: '#b9c6ff', hemi: '#8b98d9', bounce: '#1f2618', sunI: 1.2, hemiI: 0.7 }),
  mercado: P({ sky: '#b7e4ff', wall: ['#fdfdfd', '#e9eef5', '#fff3d6'], top: '#cbd5e1', front: '#64748b', trim: '#facc15', accent: '#16a34a' }),
  fabrica: P({ sky: '#ffd6a5', dusk: '#581c52', wall: ['#a7b4c7', '#98a6bb', '#b8c4d6'], top: '#b9c2d0', front: '#5b6577', trim: '#f59e0b', accent: '#db2777' }),
  lua: P({ sky: '#0b1026', dusk: '#0b1026', wall: [], top: '#cbd5e1', front: '#64748b', trim: '#e2e8f0', accent: '#fde047', sun: '#e2e8f0', hemi: '#93a7e8', bounce: '#2e2a4a', sunI: 1.8, hemiI: 0.7 }),
  despensa: P({ sky: '#3a2414', dusk: '#3a2414', wall: ['#8a5a33', '#7c4f2b', '#96653a'], top: '#d2a05f', front: '#7a4a22', trim: '#ffdc9e', accent: '#fbbf24', sun: '#ffd79a', hemi: '#ffe4bd', bounce: '#4a2c16', sunI: 1.7, hemiI: 0.8 }),
};

export interface Kitchen {
  group: THREE.Group;
  platforms: Map<Solid, THREE.Group>;
  hot: Map<Solid, THREE.MeshLambertMaterial>;
  belts: { tex: THREE.Texture; speed: number }[];
  spinners: THREE.Object3D[];
  clouds: THREE.Object3D[];
  water: THREE.Mesh | null;
  palette: Palette;
  dispose: () => void;
}

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Turno da noite (fases 11 a 20): a mesma cozinha com luz de madrugada. */
function night(day: Palette): Palette {
  const blend = (color: string, into: string, amount: number) => `#${new THREE.Color(color).lerp(new THREE.Color(into), amount).getHexString()}`;
  return {
    ...day,
    sky: blend(day.sky, '#1e2a5a', 0.7), dusk: blend(day.dusk, '#160f33', 0.5),
    wall: day.wall.map((c) => blend(c, '#3b4a86', 0.5)),
    top: blend(day.top, '#4b5aa0', 0.22), front: blend(day.front, '#2c3566', 0.3),
    sun: blend(day.sun, '#b9c8ff', 0.5), hemi: blend(day.hemi, '#a5b4fc', 0.45),
    sunI: day.sunI * 0.85, hemiI: day.hemiI * 0.92,
  };
}

export function buildKitchen(course: Course): Kitchen {
  const pal = course.level >= 11 && course.level <= 20 ? night(PALETTES[course.kind]) : PALETTES[course.kind];
  const group = new THREE.Group();
  const platforms = new Map<Solid, THREE.Group>();
  const hot = new Map<Solid, THREE.MeshLambertMaterial>();
  const belts: Kitchen['belts'] = [];
  const spinners: THREE.Object3D[] = [];
  const clouds: THREE.Object3D[] = [];
  const owned: { dispose: () => void }[] = [];
  const rand = rng(Math.abs(course.level) * 977 + 31);
  const L = course.length;

  // Cenário ocupa quase a tela toda: material fosco (Lambert) custa bem menos por
  // ponto que o físico. `rough` e `metalness` ficam só nos modelos.
  const mats = new Map<string, THREE.MeshLambertMaterial>();
  const mat = (color: string, rough = 0.5, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshLambertMaterial => {
    const key = `${color}|${rough}|${JSON.stringify(extra)}`;
    let m = mats.get(key);
    if (!m) {
      const { metalness: _metal, roughness: _rough, ...rest } = extra;
      m = new THREE.MeshLambertMaterial({ color, ...(rest as THREE.MeshLambertMaterialParameters) });
      mats.set(key, m);
      owned.push(m);
    }
    return m;
  };
  const geos = new Map<string, THREE.BufferGeometry>();
  const geo = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
    let g = geos.get(key);
    if (!g) { g = make(); geos.set(key, g); owned.push(g); }
    return g;
  };
  const box = (w: number, h: number, d: number, r = 0.14) =>
    geo(`b${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)},${r}`, () => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w * 0.45, h * 0.45, d * 0.45)));
  const ball = (r: number) => geo(`s${r.toFixed(2)}`, () => new THREE.SphereGeometry(r, 14, 10));
  const cyl = (rt: number, rb: number, h: number, seg = 14) => geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cast = true, receive = true) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  // Peças lisas de cada bancada e enfeite viram uma malha só, com material barato.
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  owned.push(paint);
  const mergedCache = new Map<string, THREE.BufferGeometry>();
  const bake = (g: THREE.Object3D, keep?: Set<THREE.Object3D>) => compact(g, { paint, keep, cache: mergedCache });

  // ---------- parede, janelas e céu
  const windows: number[] = [];
  if (pal.wall.length && course.kind !== 'despensa' && course.kind !== 'lixeira') for (let x = 13; x < L; x += 24) windows.push(x);
  if (pal.wall.length) {
    // Azulejos desenhados numa textura: a parede inteira são poucos retângulos,
    // em vez de mais de um milhão de triângulos de azulejos soltos.
    const SPAN = 7; // uma textura cobre 4 × 4 azulejos de 1,75
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    // Rejunte claro e fino e azulejo com brilho suave: linhas escuras viravam um quadriculado.
    ctx.fillStyle = pal.wall[0];
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(60,70,90,0.13)';
    ctx.fillRect(0, 0, 512, 512);
    const rounded = (x: number, y: number, size: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + size, y, x + size, y + size, r);
      ctx.arcTo(x + size, y + size, x, y + size, r);
      ctx.arcTo(x, y + size, x, y, r);
      ctx.arcTo(x, y, x + size, y, r);
      ctx.closePath();
    };
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const x = i * 128 + 2, y = j * 128 + 2;
        rounded(x, y, 124, 14);
        ctx.fillStyle = pal.wall[Math.floor(rand() * pal.wall.length)];
        ctx.fill();
        const shine = ctx.createLinearGradient(x, y, x + 124, y + 124);
        shine.addColorStop(0, 'rgba(255,255,255,0.34)');
        shine.addColorStop(0.45, 'rgba(255,255,255,0.04)');
        shine.addColorStop(1, 'rgba(40,50,80,0.09)');
        ctx.fillStyle = shine;
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const wallMat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true });
    owned.push(tex, wallMat);
    // Luz na altura do jogo, sombreado em cima e embaixo: dá profundidade sem custo.
    const shade = (y: number) => (y < 2 ? 0.74 + 0.26 * Math.max(0, (y + 3) / 5) : y < 7 ? 1 : 1 - 0.3 * Math.min(1, (y - 7) / 9));
    const panel = (x1: number, x2: number, y1: number, y2: number) => {
      if (x2 - x1 <= 0.01) return;
      const g = new THREE.PlaneGeometry(x2 - x1, y2 - y1, 1, 6);
      const uv = g.getAttribute('uv');
      const position = g.getAttribute('position');
      const tones = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) tones.fill(shade(position.getY(i) + (y1 + y2) / 2), i * 3, i * 3 + 3);
      g.setAttribute('color', new THREE.BufferAttribute(tones, 3));
      // UV em coordenadas do mundo: os retângulos se emendam sem costura.
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (x1 + uv.getX(i) * (x2 - x1)) / SPAN, (y1 + uv.getY(i) * (y2 - y1)) / SPAN);
      }
      owned.push(g);
      add(group, g, wallMat, (x1 + x2) / 2, (y1 + y2) / 2, -5.45, false, true);
    };
    // Pedaços de no máximo 14 de largura: o que está fora da tela não é desenhado.
    const strip = (x1: number, x2: number, y1: number, y2: number) => {
      for (let x = x1; x < x2; x += 14) panel(x, Math.min(x2, x + 14), y1, y2);
    };
    let from = -28;
    for (const wx of windows) {
      strip(from, wx - 3.6, -9, 19);
      panel(wx - 3.6, wx + 3.6, -9, 2.4);
      panel(wx - 3.6, wx + 3.6, 8.6, 19);
      from = wx + 3.6;
    }
    strip(from, L + 28, -9, 19);
    // Rodapé de armário atrás dos vãos: separa o buraco da parede.
    const low = new THREE.MeshLambertMaterial({ color: new THREE.Color(pal.front).multiplyScalar(0.55) });
    const rail = mat(pal.trim, 0.4);
    owned.push(low);
    for (let x = -28; x < L + 28; x += 14) {
      const g = new THREE.PlaneGeometry(14, 7.6);
      owned.push(g);
      add(group, g, low, x + 7, -5.2, -5.35, false, true);
      add(group, box(14, 0.28, 0.4, 0.1), rail, x + 7, -1.4, -5.25, false, true);
    }
    const frame = mat('#ffffff', 0.3);
    for (const wx of windows) {
      const sill = new THREE.Group();
      for (const [w, h, x, y] of [[7.6, 0.5, 0, 8.9], [8, 0.6, 0, 2.2], [0.5, 7, -3.65, 5.55], [0.5, 7, 3.65, 5.55], [0.22, 7, 0, 5.55]]) {
        add(sill, box(w, h, 0.7, 0.1), frame, x, y, 0, true, true);
      }
      sill.position.set(wx, 0, -5.2);
      bake(sill);
      group.add(sill);
    }
  }
  const outside = windows.length ? windows : course.kind === 'varal' ? [6, 24, 42, 60, 78, 96, 114, 132, 150] : [];
  for (const x of outside) {
    const z = pal.wall.length ? -11 : -14;
    const hills = new THREE.Group();
    for (const [dx, y, r, c] of [[-3.5, -0.6, 4.4, '#5fd068'], [1.2, -1.4, 4.6, '#3fbf6f'], [5, 0, 3.8, '#79d95b']] as const) {
      add(hills, ball(r), mat(c, 0.85), dx, y, 0, false, false).scale.z = 0.25;
    }
    hills.position.set(x, 0, z);
    bake(hills);
    group.add(hills);
    const cloud = new THREE.Group();
    for (const [dx, dy, r] of [[-0.8, 0, 0.6], [0, 0.3, 0.9], [0.9, 0, 0.65]]) {
      const puff = new THREE.Mesh(ball(r), mat('#ffffff', 1, { emissive: '#ffffff', emissiveIntensity: 0.55, fog: false }));
      puff.position.set(dx, dy, 0);
      cloud.add(puff);
    }
    cloud.position.set(x + rand() * 2 - 1, 6.6 + rand(), z + 2);
    cloud.scale.set(0.85, 0.65, 0.35);
    bake(cloud);
    group.add(cloud);
    clouds.push(cloud);
  }
  if (course.kind === 'lua') {
    const star = mat('#ffffff', 1, { emissive: '#ffffff', emissiveIntensity: 1, fog: false });
    const stars = new THREE.InstancedMesh(geo('star', () => new THREE.OctahedronGeometry(0.09)), star, 160);
    const at = new THREE.Matrix4();
    for (let i = 0; i < 160; i++) stars.setMatrixAt(i, at.makeTranslation(-20 + rand() * (L + 40), -4 + rand() * 24, -12 - rand() * 6));
    group.add(stars);
    owned.push(stars);
    add(group, ball(2.6), mat('#3b82f6', 0.6, { emissive: '#1d4ed8', emissiveIntensity: 0.3 }), L * 0.4, 11, -14, false, false);
  }

  // ---------- objetos de cada cozinha
  const shelfWood = mat('#a4602c', 0.55);
  const steel = mat('#cbd5e1', 0.25, { metalness: 0.5 });
  const prop = (g: THREE.Group, i: number) => {
    const colors = ['#ff6b6b', '#4dd4ac', '#ffd166', '#8b5cf6', '#38bdf8'];
    const c = (k: number) => colors[(i + k) % colors.length];
    switch (course.kind) {
      case 'fruteira':
        add(g, geo('bowl', () => new THREE.SphereGeometry(1.2, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), mat('#3b82f6', 0.2, { side: THREE.DoubleSide }), 0, 1.35, 0);
        [['#ef4444', -0.55, 1.4], ['#fb923c', 0.5, 1.45], ['#a3e635', 0, 1.8]].forEach(([col, x, y]) => add(g, ball(0.5), mat(col as string, 0.3), x as number, y as number, 0.1));
        break;
      case 'feira':
        for (const x of [-1.5, 1.5]) add(g, cyl(0.12, 0.12, 3.4), shelfWood, x, 1.7, 0);
        for (let k = 0; k < 6; k++) add(g, box(0.62, 0.22, 1.5, 0.08), mat(k % 2 ? '#ffffff' : '#e11d48', 0.6), -1.55 + k * 0.62, 3.45, 0.2).rotation.x = 0.35;
        for (let k = 0; k < 5; k++) add(g, ball(0.36), mat(c(k % 3), 0.35), -1.1 + k * 0.55, 0.45, 0.4);
        break;
      case 'pia':
        add(g, cyl(0.22, 0.22, 3.2), steel, 0, 1.6, 0);
        add(g, geo('spout', () => new THREE.TorusGeometry(0.8, 0.2, 8, 14, Math.PI)), steel, 0.8, 3.2, 0);
        add(g, cyl(0.45, 0.45, 0.3), mat(c(0), 0.3), 0, 2.1, 0.35).rotation.x = Math.PI / 2;
        add(g, ball(0.16), mat('#38bdf8', 0.05, { transparent: true, opacity: 0.8 }), 1.6, 2.5, 0, false, false);
        break;
      case 'geladeira':
        add(g, box(1, 2, 0.9, 0.12), mat('#ffffff', 0.35), -0.8, 1.15, 0);
        add(g, box(1.02, 0.6, 0.92, 0.05), mat('#3b82f6', 0.4), -0.8, 1.0, 0);
        for (let k = 0; k < 3; k++) add(g, ball(0.38), mat('#fff3dd', 0.3), 0.35 + k * 0.6, 0.55, 0.1).scale.y = 1.3;
        break;
      case 'liquidificador':
        add(g, cyl(0.7, 0.55, 2, 24), mat('#ffffff', 0.05, { transparent: true, opacity: 0.4 }), 0, 1.15, 0, false, false);
        add(g, cyl(0.62, 0.55, 1.2, 24), mat(c(0), 0.3), 0, 0.8, 0);
        add(g, cyl(0.07, 0.07, 2.2, 10), mat(c(1), 0.3), 0.25, 2.1, 0).rotation.z = -0.25;
        break;
      case 'frigideira':
        add(g, cyl(1.05, 1.05, 0.4, 18), steel, 0, 2.4, 0).rotation.x = Math.PI / 2;
        add(g, box(0.24, 1.8, 0.24, 0.1), mat('#1f2430', 0.4), 0, 4, 0);
        add(g, cyl(0.4, 0.4, 0.35), mat('#1f2430', 0.35), -1.5, 0.9, 0).rotation.x = Math.PI / 2;
        add(g, box(0.1, 0.45, 0.1, 0.04), mat('#f97316', 0.4), -1.5, 1.1, 0.24);
        break;
      case 'varal':
        for (const x of [-2.6, 2.6]) add(g, cyl(0.13, 0.16, 4.6), shelfWood, x, 2.3, 0);
        add(g, cyl(0.035, 0.035, 5.2, 8), mat('#fff7e0', 0.8), 0, 4.4, 0).rotation.z = Math.PI / 2;
        for (let k = 0; k < 3; k++) {
          const cloth = add(g, box(1.1, 1.5 - k * 0.15, 0.12, 0.05), mat(c(k), 0.85), -1.55 + k * 1.55, 3.55 + k * 0.08, 0);
          cloth.userData.sway = k + i;
          spinners.push(cloth);
        }
        break;
      case 'lixeira':
        add(g, cyl(0.8, 0.7, 1.9, 24), mat('#64748b', 0.4, { metalness: 0.4 }), -0.6, 1.1, 0);
        add(g, cyl(0.88, 0.88, 0.18, 24), steel, -0.6, 2.15, 0.1).rotation.z = 0.25;
        add(g, ball(0.8), mat('#1f2937', 0.35), 0.9, 0.6, 0.2).scale.set(1.1, 0.85, 1);
        add(g, box(0.5, 0.2, 0.5, 0.08), mat('#fde047', 0.5), 0.2, 2.9, 0).rotation.z = 0.5;
        break;
      case 'mercado':
        add(g, box(1.5, 1.2, 1, 0.08), mat('#d9a05b', 0.8), -0.75, 0.75, 0);
        add(g, box(1.1, 1.7, 1, 0.08), mat(c(0), 0.5), 0.75, 1.0, 0);
        add(g, box(0.9, 0.9, 0.9, 0.08), mat(c(2), 0.5), -0.6, 1.85, 0);
        add(g, box(0.8, 0.3, 0.05, 0.02), mat('#ffffff', 0.5), 0.75, 1.1, 0.53);
        break;
      case 'fabrica': {
        add(g, cyl(0.9, 0.9, 2.8, 18), mat('#dbeafe', 0.1, { transparent: true, opacity: 0.45 }), -0.9, 1.7, 0, false, false);
        add(g, cyl(0.82, 0.82, 1.8, 18), mat(c(0), 0.3), -0.9, 1.2, 0);
        const gear = new THREE.Group();
        add(gear, cyl(0.75, 0.75, 0.28, 10), mat('#f59e0b', 0.35, { metalness: 0.4 }), 0, 0, 0).rotation.x = Math.PI / 2;
        for (let k = 0; k < 8; k++) add(gear, box(0.3, 0.3, 0.28, 0.05), mat('#f59e0b', 0.35, { metalness: 0.4 }), Math.cos((k / 8) * 6.283) * 0.86, Math.sin((k / 8) * 6.283) * 0.86, 0);
        gear.position.set(1.1, 2.4, 0.2);
        gear.userData.spin = i % 2 ? 1 : -1;
        spinners.push(gear);
        g.add(gear);
        break;
      }
      case 'despensa':
        for (let k = 0; k < 3; k++) {
          add(g, cyl(0.45, 0.45, 1.1, 20), mat(c(k), 0.15), -1.1 + k * 1.1, 0.7, 0);
          add(g, cyl(0.5, 0.5, 0.18, 20), shelfWood, -1.1 + k * 1.1, 1.33, 0);
        }
        break;
      default:
        add(g, ball(0.7 + rand() * 0.5), mat('#94a3b8', 0.9), 0, 0.2, 0);
    }
  };
  for (let i = 0, x = 2; x < L; i++, x += 8 + rand() * 3) {
    const g = new THREE.Group();
    const high = i % 2 === 1;
    const onShelf = course.kind !== 'feira' && course.kind !== 'varal' && course.kind !== 'lua';
    if (onShelf) add(g, box(3.8, 0.3, 1.6, 0.1), shelfWood, 0, 0, 0);
    prop(g, i);
    g.position.set(x, onShelf ? (high ? 5.2 : 1.6) : -0.6, -4.1);
    bake(g, new Set(spinners));
    group.add(g);
  }

  // Fileira alta: potes e utensílios pendurados, para a parede de cima não ficar vazia.
  if (pal.wall.length && course.kind !== 'despensa') {
    const tones = ['#f97316', '#0ea5e9', '#84cc16', '#ec4899', '#facc15'];
    const dark = mat('#3f4756', 0.35);
    for (let i = 0, x = 7; x < L; i++, x += 10 + rand() * 4) {
      if (windows.some((wx) => Math.abs(x - wx) < 6)) continue;
      const g = new THREE.Group();
      if (i % 2) {
        add(g, box(3.4, 0.24, 1, 0.1), shelfWood, 0, 0, 0);
        for (let n = 0; n < 3; n++) {
          const h = 0.7 + ((i + n) % 3) * 0.22;
          add(g, cyl(0.4, 0.4, h), mat(tones[(i + n) % tones.length], 0.3), -1.05 + n * 1.05, 0.12 + h / 2, 0);
          add(g, cyl(0.44, 0.44, 0.14), shelfWood, -1.05 + n * 1.05, 0.19 + h, 0);
        }
      } else {
        add(g, cyl(0.07, 0.07, 3.6, 8), steel, 0, 1.5, 0).rotation.z = Math.PI / 2;
        for (let n = 0; n < 3; n++) {
          const px = -1.2 + n * 1.2;
          add(g, box(0.14, 0.9, 0.12, 0.05), dark, px, 1, 0.05);
          add(g, cyl(0.44 - n * 0.06, 0.44 - n * 0.06, 0.16), n === 1 ? mat(tones[i % tones.length], 0.3) : dark, px, 0.3, 0.05).rotation.x = Math.PI / 2;
        }
      }
      g.position.set(x, 8.4, -4.6);
      bake(g);
      group.add(g);
    }
  }

  // ---------- bancadas, prateleiras, gelo, esteira e chapa
  const stripes = (a: string, b: string): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = a; ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = b;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(40, 32); ctx.lineTo(8, 64); ctx.lineTo(24, 64); ctx.lineTo(56, 32); ctx.lineTo(24, 0); ctx.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    owned.push(t);
    return t;
  };
  for (const s of course.solids) {
    const g = new THREE.Group();
    if (s.oneWay) {
      add(g, box(s.w, 0.36, 2.3, 0.16), mat(pal.top, 0.45), 0, -0.18, 0);
      add(g, box(s.w * 0.92, 0.18, 2.1, 0.08), mat(pal.front, 0.6), 0, -0.43, 0);
      if (s.moving) {
        add(g, box(s.w * 0.7, 0.12, 0.12, 0.05), mat(pal.accent, 0.3, { emissive: pal.accent, emissiveIntensity: 0.6 }), 0, -0.3, 1.2, false, false);
      } else {
        for (const side of [-1, 1]) add(g, box(0.16, 0.8, 0.16, 0.06), steel, side * (s.w / 2 - 0.35), -0.85, -0.7);
      }
    } else {
      add(g, box(s.w, s.h - 0.3, 3.2, 0.2), mat(pal.front, 0.72), 0, -(s.h - 0.3) / 2 - 0.3, 0, false, true);
      let topMat: THREE.MeshLambertMaterial = mat(pal.top, 0.4);
      if (s.ice) topMat = mat('#c8f1ff', 0.04, { metalness: 0.15, emissive: '#5cc8ee', emissiveIntensity: 0.18 });
      if (s.hot) {
        topMat = new THREE.MeshLambertMaterial({ color: '#3b3f49', emissive: '#ff3b0f', emissiveIntensity: 0 });
        topMat.userData.live = true; // acende e apaga durante o jogo
        owned.push(topMat);
        hot.set(s, topMat);
      }
      if (s.belt) {
        const t = stripes('#3f4756', '#facc15');
        t.repeat.set((Math.sign(s.belt) * s.w) / 1.6, 2);
        topMat = new THREE.MeshLambertMaterial({ map: t });
        owned.push(topMat);
        belts.push({ tex: t, speed: Math.abs(s.belt) / 1.6 });
      }
      add(g, box(s.w + 0.1, 0.38, 3.45, 0.16), topMat, 0, -0.18, 0, true, true);
      add(g, box(s.w + 0.16, 0.2, 0.22, 0.1), mat(s.hot ? '#6b7280' : pal.trim, 0.3), 0, -0.36, 1.72, false, true);
      // portas de armário / detalhe da frente
      const n = Math.floor(s.w / 2.6);
      for (let i = 0; i < n; i++) {
        const x = -s.w / 2 + (s.w / n) * (i + 0.5);
        add(g, box(Math.min(2, s.w / n - 0.4), 1.7, 0.12, 0.06), mat(pal.front, 0.5), x, -1.55, 1.62, false, true);
        add(g, ball(0.1), steel, x, -0.95, 1.76, false, false);
      }
    }
    g.position.set(s.x, s.y, 0);
    bake(g);
    group.add(g);
    platforms.set(s, g);
  }

  let water: THREE.Mesh | null = null;
  if (course.water) {
    const w = course.water.x2 - course.water.x1;
    water = add(group, geo('water', () => waterBox(w, 14, 4)), mat('#22b8e6', 0.06, { transparent: true, opacity: 0.62 }), course.water.x1 + w / 2, course.water.from - 7, 0.2, false, true);
  }

  return {
    group, platforms, hot, belts, spinners, clouds, water, palette: pal,
    dispose: () => { for (const o of owned) o.dispose(); for (const g of mergedCache.values()) g.dispose(); },
  };
}
