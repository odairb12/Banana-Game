// Animais mais reais (pedido do Odair, 27/12): camada de detalhe
// anatômico procedural sobre os híbridos — sem assets externos e com
// teto de meshes por monstro para não pesar no celular.
//
// O que muda a leitura de "boneco" para "animal":
// - olhos com esclera/íris/pupila/brilho (não bolinha preta);
// - textura de superfície por espécie: escamas em fileira (jacaré,
//   lagartixa, cobra), rosetas (onça), pelo em tufos (macaco, gorila,
//   juba do leão), cerdas (aranha, mosca), segmentação (larva, escorpião);
// - focinho, narinas, dentes/presas e garras onde a espécie tem;
// - asas membranosas translúcidas com nervuras (mosca, mosquito, morcego);
// - materiais com sombreamento suave e rugosidade por superfície
//   (pele úmida brilha mais, pelo é fosco, olho é vítreo).

import * as THREE from 'three';
import type { MonsterInfo } from './monsters';

export type SurfaceKind = 'scales' | 'fur' | 'rosettes' | 'bristles' | 'segments' | 'wet-skin' | 'shell';

export interface RealismPlan {
  surface: SurfaceKind;
  eyeIris: string;
  pupil: 'round' | 'vertical' | 'horizontal' | 'compound';
  teeth: boolean;
  claws: boolean;
  wingVeins: boolean;
  detailBudget: number; // teto de meshes extras
}

const BODY_SURFACE: Record<string, SurfaceKind> = {
  jacare: 'scales', lagartixa: 'scales', cobra: 'scales',
  onca: 'rosettes', macaco: 'fur', gorila: 'fur', morcego: 'fur',
  aranha: 'bristles', mosca: 'bristles', mosquito: 'bristles',
  larva: 'segments', escorpiao: 'shell', sapo: 'wet-skin',
};
const HEAD_PUPIL: Record<string, RealismPlan['pupil']> = {
  mosca: 'compound', aranha: 'compound', cobra: 'vertical', lagartixa: 'vertical',
  leao: 'round', coruja: 'round', macaco: 'round', morcego: 'round',
  sapo: 'horizontal', mosquito: 'compound', larva: 'round', 'abacaxi-podre': 'round',
};
const HEAD_IRIS: Record<string, string> = {
  leao: '#b45309', coruja: '#f59e0b', cobra: '#eab308', lagartixa: '#a16207',
  sapo: '#ca8a04', macaco: '#78350f', morcego: '#facc15', mosca: '#991b1b',
  aranha: '#dc2626', mosquito: '#7f1d1d', larva: '#111827', 'abacaxi-podre': '#dc2626',
};

export function realismPlan(info: MonsterInfo): RealismPlan {
  return {
    surface: BODY_SURFACE[info.body] ?? 'fur',
    eyeIris: HEAD_IRIS[info.head] ?? '#111827',
    pupil: HEAD_PUPIL[info.head] ?? 'round',
    teeth: ['leao', 'morcego', 'aranha', 'cobra'].includes(info.head),
    claws: ['onca', 'jacare', 'lagartixa', 'aranha', 'escorpiao'].includes(info.body),
    wingVeins: ['mosca', 'mosquito', 'morcego'].includes(info.body),
    detailBudget: info.boss ? 90 : 72,
  };
}

const smooth = (color: string, rough: number) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, flatShading: false });

function part(geo: THREE.BufferGeometry, color: string, rough: number, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, smooth(color, rough));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  m.name = 'realism';
  return m;
}

/** Olho realista: esclera, íris, pupila (forma por espécie) e brilho. */
export function realisticEye(r: number, iris: string, pupil: RealismPlan['pupil']): THREE.Group {
  const g = new THREE.Group();
  if (pupil === 'compound') {
    // Olho composto de inseto: facetas hexagonais aproximadas por
    // esferas pequenas sobre a superfície.
    const base = part(new THREE.SphereGeometry(r, 18, 14), iris, 0.25);
    g.add(base);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const facet = part(new THREE.SphereGeometry(r * 0.22, 6, 6), '#450a0a', 0.15,
        r * 0.82, Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.62);
      facet.castShadow = false; g.add(facet);
    }
    return g;
  }
  const white = part(new THREE.SphereGeometry(r, 18, 14), '#fefce8', 0.18);
  white.scale.set(0.72, 1, 1); g.add(white);
  const irisMesh = part(new THREE.SphereGeometry(r * 0.62, 16, 12), iris, 0.12, r * 0.52, 0, 0);
  irisMesh.scale.set(0.45, 1, 1); g.add(irisMesh);
  const pupilMesh = part(new THREE.SphereGeometry(r * 0.34, 12, 10), '#09090b', 0.05, r * 0.78, 0, 0);
  if (pupil === 'vertical') pupilMesh.scale.set(0.35, 1.5, 0.45);
  else if (pupil === 'horizontal') pupilMesh.scale.set(0.35, 0.45, 1.5);
  else pupilMesh.scale.set(0.35, 1, 1);
  g.add(pupilMesh);
  const glint = part(new THREE.SphereGeometry(r * 0.16, 8, 8), '#ffffff', 0.05, r * 0.92, r * 0.38, r * 0.3);
  (glint.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#ffffff');
  (glint.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.9;
  glint.castShadow = false; g.add(glint);
  return g;
}

function darken(hex: string, f: number): string {
  const c = new THREE.Color(hex).multiplyScalar(f);
  return `#${c.getHexString()}`;
}

/**
 * Aplica a camada realista sobre o híbrido já montado por makeHybrid.
 * Posições são relativas ao corpo (frente = +x), casando com as
 * proporções atuais dos builders; tudo nomeado 'realism' para o
 * deep review poder ligar/desligar e medir custo.
 */
export function addAnimalRealism(g: THREE.Group, info: MonsterInfo): number {
  const plan = realismPlan(info);
  let added = 0;
  const add = (m: THREE.Object3D) => { if (added < plan.detailBudget) { g.add(m); added++; } };
  const body = info.bodyColor;

  // Sombreamento suave nos corpos (esferas/cápsulas lisas leem como
  // carne/pele; flatShading fica só onde o builder já é facetado).
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
      mesh.material.flatShading = false;
      mesh.material.roughness = plan.surface === 'wet-skin' ? 0.35
        : plan.surface === 'fur' || plan.surface === 'bristles' ? 0.95 : 0.7;
      mesh.material.needsUpdate = true;
    }
  });

  // Superfície por espécie ao longo do dorso.
  const rows = plan.surface === 'scales' ? 7 : plan.surface === 'segments' ? 5 : 6;
  for (let i = 0; i < rows; i++) {
    const x = 0.62 - i * 0.24;
    const y = info.body === 'macaco' || info.body === 'gorila' ? 1.28 : 0.78 - Math.abs(i - 3) * 0.03;
    if (plan.surface === 'scales') {
      for (const sd of [-1, 0, 1]) {
        const sc = part(new THREE.ConeGeometry(0.09, 0.16, 5), darken(body, sd === 0 ? 0.72 : 0.88), 0.55,
          x, y - Math.abs(sd) * 0.1, sd * 0.3);
        sc.rotation.z = -0.35; add(sc);
      }
    } else if (plan.surface === 'rosettes') {
      for (const sd of [-1, 1]) {
        const ring = part(new THREE.TorusGeometry(0.1, 0.035, 6, 12), '#451a03', 0.9,
          x, 0.72 + Math.sin(i * 2.1) * 0.16, sd * 0.42);
        ring.rotation.y = Math.PI / 2; ring.castShadow = false; add(ring);
      }
    } else if (plan.surface === 'fur' || plan.surface === 'bristles') {
      for (const sd of [-1, 0, 1]) {
        const tuft = part(new THREE.ConeGeometry(0.07, 0.3, 5), darken(body, 0.8), 0.98,
          x, y, sd * 0.3);
        tuft.rotation.z = 0.55; tuft.rotation.x = sd * 0.35; add(tuft);
      }
    } else if (plan.surface === 'segments' || plan.surface === 'shell') {
      const band = part(new THREE.TorusGeometry(0.34, 0.045, 6, 18), darken(body, 0.75), 0.5,
        0.5 - i * 0.3, info.body === 'larva' ? 0.34 : 0.44, 0);
      band.rotation.y = Math.PI / 2; add(band);
    } else if (plan.surface === 'wet-skin') {
      for (const sd of [-1, 1]) {
        const wart = part(new THREE.SphereGeometry(0.07, 8, 8), darken(body, 0.8), 0.3,
          x, 0.72, sd * (0.22 + (i % 2) * 0.16));
        wart.castShadow = false; add(wart);
      }
    }
  }

  // Garras nas patas dianteiras/traseiras.
  if (plan.claws) {
    for (const x of [0.62, -0.55]) for (const sd of [-1, 1]) for (let t = -1; t <= 1; t++) {
      const claw = part(new THREE.ConeGeometry(0.035, 0.18, 6), '#e7e5e4', 0.4,
        x + 0.16, 0.06, sd * 0.44 + t * 0.09);
      claw.rotation.z = -Math.PI / 2.2; add(claw);
    }
  }

  // Asas: membrana translúcida + nervuras (inseto/morcego).
  if (plan.wingVeins) {
    for (const sd of [-1, 1]) {
      const membrane = part(new THREE.CircleGeometry(0.62, 18), '#dbeafe', 0.15, -0.18, 0.42, sd * 0.72);
      const mm = membrane.material as THREE.MeshStandardMaterial;
      mm.transparent = true; mm.opacity = 0.38; mm.side = THREE.DoubleSide;
      membrane.rotation.set(sd * 1.15, 0, 0.35); membrane.scale.set(1.35, 0.72, 1);
      membrane.castShadow = false; membrane.name = sd < 0 ? 'wingL' : 'wingR';
      add(membrane);
      for (let v = 0; v < 3; v++) {
        const vein = part(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 4), '#64748b', 0.5,
          -0.18 - v * 0.14, 0.44, sd * (0.55 + v * 0.16));
        vein.rotation.x = sd * Math.PI / 2.4; vein.castShadow = false; add(vein);
      }
    }
  }

  // Cabeça: olhos realistas sobre os existentes + focinho/dentes.
  const head = g.getObjectByName('head');
  if (head) {
    const eyeR = plan.pupil === 'compound' ? 0.16 : 0.1;
    for (const sd of [-1, 1]) {
      const eye = realisticEye(eyeR, plan.eyeIris, plan.pupil);
      eye.position.set(0.3, 0.14, sd * 0.2);
      eye.name = 'realism';
      if (added < plan.detailBudget) { head.add(eye); added++; }
    }
    if (plan.teeth) {
      for (let i = 0; i < 5; i++) {
        const tooth = part(new THREE.ConeGeometry(0.035, i % 2 ? 0.16 : 0.24, 6), '#fefce8', 0.3,
          0.44, -0.3, -0.16 + i * 0.08);
        tooth.rotation.z = Math.PI; tooth.name = 'realism';
        if (added < plan.detailBudget) { head.add(tooth); added++; }
      }
    }
    if (info.head === 'leao') {
      // Juba em fios: cones longos e escuros ao redor do rosto.
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const strand = part(new THREE.ConeGeometry(0.07, 0.55, 5), i % 2 ? '#78350f' : '#92400e', 0.98,
          -0.14, Math.sin(a) * 0.52, Math.cos(a) * 0.52);
        strand.rotation.x = -a + Math.PI / 2; strand.name = 'realism';
        if (added < plan.detailBudget) { head.add(strand); added++; }
      }
    }
    if (info.head === 'macaco' || info.head === 'leao') {
      // Narinas no focinho.
      for (const sd of [-1, 1]) {
        const nostril = part(new THREE.SphereGeometry(0.035, 8, 8), '#292524', 0.6, 0.56, -0.08, sd * 0.09);
        nostril.name = 'realism';
        if (added < plan.detailBudget) { head.add(nostril); added++; }
      }
    }
  }
  return added;
}
