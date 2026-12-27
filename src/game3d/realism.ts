// Realismo procedural do Banana Chase 3D (pedido do Odair: monstros,
// animais e objetos mais reais). Sem assets externos: cada superfície é
// uma textura de canvas gerada por código (escamas, pelo, casca de
// árvore, grama, terra, pedra, folha, asa translúcida...), em tons de
// cinza para a cor do material tingir, e reusada como bumpMap — é o
// relevo + sombreamento suave que tira o aspecto de "plástico chapado".
// Nada aqui toca o DOM na importação: as texturas nascem sob demanda,
// então o módulo continua importável fora do navegador (testes).

import * as THREE from 'three';
import type { BodyKind, HeadKind, MonsterInfo } from './monsters';

export type SurfaceKind =
  | 'scales' | 'fur' | 'feathers' | 'spots' | 'shell' | 'wet' | 'pineapple'
  | 'bark' | 'grass' | 'dirt' | 'stone' | 'leaf' | 'cloth' | 'metal'
  | 'wing' | 'gloss' | 'micro';

interface SurfaceSpec { roughness: number; bump: number; flat: boolean; repeat: number }

export const SURFACE_SPECS: Record<SurfaceKind, SurfaceSpec> = {
  scales:    { roughness: 0.55, bump: 0.9,  flat: false, repeat: 3 },
  fur:       { roughness: 0.95, bump: 0.55, flat: false, repeat: 2 },
  feathers:  { roughness: 0.9,  bump: 0.7,  flat: false, repeat: 2 },
  spots:     { roughness: 0.9,  bump: 0.4,  flat: false, repeat: 2 },
  shell:     { roughness: 0.38, bump: 0.8,  flat: false, repeat: 2 },
  wet:       { roughness: 0.22, bump: 0.35, flat: false, repeat: 2 },
  pineapple: { roughness: 0.6,  bump: 1.0,  flat: false, repeat: 3 },
  bark:      { roughness: 0.95, bump: 1.1,  flat: false, repeat: 2 },
  grass:     { roughness: 0.95, bump: 0.7,  flat: false, repeat: 4 },
  dirt:      { roughness: 1.0,  bump: 0.9,  flat: true,  repeat: 3 },
  stone:     { roughness: 0.92, bump: 0.8,  flat: true,  repeat: 2 },
  leaf:      { roughness: 0.75, bump: 0.45, flat: false, repeat: 2 },
  cloth:     { roughness: 0.9,  bump: 0.3,  flat: false, repeat: 3 },
  metal:     { roughness: 0.35, bump: 0.18, flat: false, repeat: 1 },
  wing:      { roughness: 0.25, bump: 0.25, flat: false, repeat: 1 },
  gloss:     { roughness: 0.12, bump: 0.05, flat: false, repeat: 1 },
  micro:     { roughness: 0.85, bump: 0.35, flat: false, repeat: 3 },
};

const BODY_SURFACE: Record<BodyKind, SurfaceKind> = {
  lagartixa: 'scales', cobra: 'scales', jacare: 'scales',
  aranha: 'shell', escorpiao: 'shell', mosca: 'shell', mosquito: 'shell',
  larva: 'wet', sapo: 'wet',
  morcego: 'fur', macaco: 'fur', gorila: 'fur', onca: 'spots',
};
const HEAD_SURFACE: Record<HeadKind, SurfaceKind> = {
  mosca: 'shell', mosquito: 'shell', aranha: 'shell',
  lagartixa: 'scales', cobra: 'scales',
  larva: 'wet', sapo: 'wet',
  leao: 'fur', macaco: 'fur', morcego: 'fur', coruja: 'feathers',
  'abacaxi-podre': 'pineapple',
};
export const surfaceForBody = (b: BodyKind): SurfaceKind => BODY_SURFACE[b];
export const surfaceForHead = (h: HeadKind): SurfaceKind => HEAD_SURFACE[h];

/** Superfície de um objeto do cenário pela cor/geometria que ele já tem. */
export function surfaceForObject(colorHex: string, geoType: string): SurfaceKind {
  const c = colorHex.toLowerCase();
  if (geoType === 'DodecahedronGeometry') return 'stone';
  if (['#15803d', '#16a34a', '#166534', '#22c55e'].includes(c)) {
    return geoType === 'BoxGeometry' || geoType === 'CircleGeometry' || geoType === 'SphereGeometry' ? 'grass' : 'leaf';
  }
  if (['#713f12', '#92400e', '#7c2d12'].includes(c)) return geoType === 'CylinderGeometry' ? 'bark' : 'dirt';
  if (['#4a3f2a', '#5d4f35', '#78716c', '#57534e'].includes(c)) return geoType === 'DodecahedronGeometry' ? 'stone' : 'dirt';
  if (['#e2e8f0', '#cbd5e1', '#94a3b8', '#334155'].includes(c)) return 'metal';
  if (c === '#facc15' && geoType === 'BoxGeometry') return 'cloth';
  if (geoType === 'BoxGeometry') return 'dirt';
  return 'micro';
}

// ---- Texturas procedurais (determinísticas, cacheadas por superfície) ----
const textureCache = new Map<SurfaceKind, THREE.CanvasTexture>();

function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
const gray = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;

function paint(kind: SurfaceKind, ctx: CanvasRenderingContext2D, S: number) {
  const rnd = seeded(kind.length * 7919 + kind.charCodeAt(0) * 131);
  ctx.fillStyle = gray(215); ctx.fillRect(0, 0, S, S);
  const blotch = (n: number, rMin: number, rMax: number, lo: number, hi: number) => {
    for (let i = 0; i < n; i++) {
      const v = Math.round(lo + rnd() * (hi - lo));
      ctx.fillStyle = gray(v, 0.55);
      ctx.beginPath();
      ctx.ellipse(rnd() * S, rnd() * S, rMin + rnd() * (rMax - rMin), (rMin + rnd() * (rMax - rMin)) * 0.7, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  switch (kind) {
    case 'scales': case 'feathers': {
      const row = kind === 'scales' ? 22 : 30, col = kind === 'scales' ? 26 : 34;
      for (let y = -1; y < S / row + 1; y++) for (let x = -1; x < S / col + 1; x++) {
        const cx = x * col + (y % 2 ? col / 2 : 0), cy = y * row;
        const v = 175 + Math.round(rnd() * 70);
        ctx.fillStyle = gray(v);
        ctx.beginPath(); ctx.ellipse(cx, cy, col * 0.62, row * 0.95, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = gray(105, 0.8); ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = gray(245, 0.5);
        ctx.beginPath(); ctx.ellipse(cx - col * 0.18, cy - row * 0.3, col * 0.2, row * 0.28, -0.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'fur': {
      blotch(26, 18, 46, 185, 235);
      for (let i = 0; i < 2600; i++) {
        const x = rnd() * S, y = rnd() * S, len = 9 + rnd() * 17, lean = (rnd() - 0.5) * 7;
        ctx.strokeStyle = gray(115 + Math.round(rnd() * 135), 0.75); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean, y + len * 0.6, x + lean * 1.6, y + len); ctx.stroke();
      }
      break;
    }
    case 'spots': {
      blotch(20, 16, 40, 200, 240);
      for (let i = 0; i < 46; i++) {
        const x = rnd() * S, y = rnd() * S, r = 7 + rnd() * 11;
        ctx.strokeStyle = gray(58, 0.92); ctx.lineWidth = 4.5;
        for (let k = 0; k < 5; k++) {
          const a0 = (k / 5) * Math.PI * 2 + rnd() * 0.5;
          ctx.beginPath(); ctx.arc(x, y, r, a0, a0 + 0.85); ctx.stroke();
        }
        ctx.fillStyle = gray(150, 0.8);
        ctx.beginPath(); ctx.arc(x, y, r * 0.34, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'shell': {
      blotch(18, 20, 52, 190, 238);
      for (let y = 0; y < 6; y++) {
        ctx.strokeStyle = gray(96, 0.85); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, (y + 0.5) * (S / 6) + Math.sin(y * 2.1) * 5);
        ctx.bezierCurveTo(S * 0.3, y * (S / 6), S * 0.7, (y + 1) * (S / 6), S, (y + 0.5) * (S / 6)); ctx.stroke();
      }
      blotch(120, 2, 6, 120, 250);
      break;
    }
    case 'wet': {
      blotch(42, 14, 44, 185, 242);
      blotch(90, 3, 9, 140, 255);
      break;
    }
    case 'pineapple': {
      const step = 34;
      ctx.lineWidth = 5;
      for (let i = -S; i < S * 2; i += step) {
        ctx.strokeStyle = gray(112, 0.9);
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + S, 0); ctx.lineTo(i, S); ctx.stroke();
      }
      for (let y = 0; y < S / step; y++) for (let x = 0; x < S / step; x++) {
        ctx.fillStyle = gray(84, 0.95);
        ctx.beginPath(); ctx.arc(x * step + step / 2, y * step + step / 2, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = gray(248, 0.55);
        ctx.beginPath(); ctx.arc(x * step + step / 2 - 6, y * step + step / 2 - 7, 5, 0, Math.PI * 2); ctx.fill();
      }
      blotch(16, 12, 34, 120, 190); // manchas de podridão
      break;
    }
    case 'bark': {
      for (let i = 0; i < 90; i++) {
        const x = rnd() * S, w = 3 + rnd() * 9;
        ctx.strokeStyle = gray(88 + Math.round(rnd() * 110), 0.9); ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x, -10);
        ctx.bezierCurveTo(x + (rnd() - 0.5) * 26, S * 0.33, x + (rnd() - 0.5) * 26, S * 0.66, x + (rnd() - 0.5) * 18, S + 10);
        ctx.stroke();
      }
      blotch(24, 4, 12, 96, 170);
      break;
    }
    case 'grass': {
      blotch(30, 18, 48, 180, 232);
      for (let i = 0; i < 3400; i++) {
        const x = rnd() * S, y = rnd() * S, len = 7 + rnd() * 13, lean = (rnd() - 0.5) * 8;
        ctx.strokeStyle = gray(105 + Math.round(rnd() * 145), 0.85); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.4, y - len * 0.6, x + lean, y - len); ctx.stroke();
      }
      break;
    }
    case 'dirt': {
      blotch(70, 8, 30, 150, 225);
      blotch(320, 1.5, 5, 90, 245);
      for (let i = 0; i < 26; i++) { // pedrinhas e torrões
        const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 7;
        ctx.fillStyle = gray(120 + Math.round(rnd() * 90));
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, rnd() * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = gray(250, 0.5);
        ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.26, -0.4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'stone': {
      blotch(36, 16, 52, 165, 232);
      for (let i = 0; i < 22; i++) { // rachaduras
        let x = rnd() * S, y = rnd() * S;
        ctx.strokeStyle = gray(82, 0.8); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 52; y += (rnd() - 0.5) * 52; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      blotch(200, 1.5, 4.5, 110, 248);
      break;
    }
    case 'leaf': {
      blotch(22, 16, 42, 190, 238);
      ctx.strokeStyle = gray(120, 0.85); ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(S / 2, S); ctx.lineTo(S / 2, 0); ctx.stroke();
      ctx.lineWidth = 1.7;
      for (let i = 0; i < 12; i++) {
        const y = (i / 12) * S;
        for (const sd of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(S / 2, y);
          ctx.quadraticCurveTo(S / 2 + sd * S * 0.28, y - S * 0.05, S / 2 + sd * S * 0.5, y - S * 0.13); ctx.stroke();
        }
      }
      break;
    }
    case 'cloth': {
      for (let i = 0; i < S; i += 5) {
        ctx.fillStyle = gray(i % 10 ? 198 : 228, 0.8); ctx.fillRect(i, 0, 2.4, S); ctx.fillRect(0, i, S, 2.4);
      }
      blotch(10, 14, 36, 190, 235);
      break;
    }
    case 'metal': {
      for (let i = 0; i < 420; i++) {
        const y = rnd() * S;
        ctx.strokeStyle = gray(150 + Math.round(rnd() * 100), 0.5); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y + (rnd() - 0.5) * 4); ctx.stroke();
      }
      break;
    }
    case 'wing': {
      ctx.fillStyle = gray(238); ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = gray(105, 0.9);
      for (let i = 0; i < 9; i++) {
        ctx.lineWidth = 3.4 - i * 0.24;
        ctx.beginPath(); ctx.moveTo(0, S);
        ctx.quadraticCurveTo(S * (0.25 + i * 0.07), S * (0.72 - i * 0.08), S * (0.14 + i * 0.11), S * (0.05 + i * 0.045)); ctx.stroke();
      }
      for (let i = 1; i < 6; i++) {
        ctx.lineWidth = 1.4; ctx.strokeStyle = gray(140, 0.7);
        ctx.beginPath(); ctx.arc(0, S, i * S * 0.19, -Math.PI / 2, 0); ctx.stroke();
      }
      break;
    }
    default: { // micro / gloss: grão fino, só para quebrar o chapado
      blotch(60, 6, 22, 196, 240);
      blotch(700, 0.8, 2.6, 150, 250);
    }
  }
}

export function surfaceTexture(kind: SurfaceKind): THREE.CanvasTexture {
  const cached = textureCache.get(kind);
  if (cached) return cached;
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  paint(kind, ctx, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const rep = SURFACE_SPECS[kind].repeat;
  tex.repeat.set(rep, rep);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2; // 4 custava banda de textura no celular sem ganho visível
  textureCache.set(kind, tex);
  return tex;
}

// Cache de materiais por superfície+cor: o cenário tem centenas de
// meshes, mas só dezenas de combinações — material único por mesh era
// centenas de trocas de estado por frame no celular.
const surfMatCache = new Map<string, THREE.MeshStandardMaterial>();
const cachedMats = new Set<THREE.MeshStandardMaterial>();

/** Material realista de uma superfície, tingido pela cor dada (cacheado). */
export function surfMat(kind: SurfaceKind, color: string): THREE.MeshStandardMaterial {
  const key = `${kind}|${color.toLowerCase()}`;
  const hit = surfMatCache.get(key);
  if (hit) return hit;
  const spec = SURFACE_SPECS[kind];
  const tex = surfaceTexture(kind);
  const m = new THREE.MeshStandardMaterial({
    color, map: tex, bumpMap: tex, bumpScale: spec.bump * 0.06,
    roughness: spec.roughness, metalness: kind === 'metal' ? 0.72 : 0.02,
    flatShading: spec.flat, envMapIntensity: 0.55,
  });
  surfMatCache.set(key, m);
  cachedMats.add(m);
  return m;
}

/** true se o material é compartilhado do cache (não pode ser descartado/mutado). */
export const isCachedMat = (m: THREE.Material) => cachedMats.has(m as THREE.MeshStandardMaterial);

const hexOf = (m: THREE.MeshStandardMaterial) => `#${m.color.getHexString()}`.toLowerCase();
// emissiveIntensity nasce 1 mesmo com emissivo preto: só é brilho de
// verdade quando a cor do emissivo não é preta.
const isGlowing = (m: THREE.MeshStandardMaterial) =>
  m.emissive.getHex() !== 0 && m.emissiveIntensity > 0;

function replaceMaterial(mesh: THREE.Mesh, kind: SurfaceKind, keepColor?: string) {
  const old = mesh.material as THREE.MeshStandardMaterial;
  // Já vestido com esta superfície/cor (reaplicação): nada a trocar,
  // sem clone nem dispose à toa.
  if (isCachedMat(old) && old.map === surfaceTexture(kind)
    && hexOf(old) === (keepColor ?? hexOf(old)).toLowerCase()) return;
  let next = surfMat(kind, keepColor ?? hexOf(old));
  const needsOwn = old.emissive.getHex() !== 0 || old.transparent || old.opacity !== 1;
  if (needsOwn) {
    next = next.clone();
    next.emissive.copy(old.emissive); next.emissiveIntensity = old.emissiveIntensity;
    next.transparent = old.transparent; next.opacity = old.opacity;
  }
  mesh.material = next;
  if (!isCachedMat(old)) old.dispose();
}

/**
 * Veste um monstro híbrido: textura do corpo/cabeça pela espécie,
 * olhos com brilho e reflexo, asas translúcidas com veias, língua
 * úmida, presas de marfim e bigodes nos felinos/macacos.
 */
export function applyMonsterRealism(group: THREE.Group, info: MonsterInfo) {
  const bodyKind = surfaceForBody(info.body);
  const headKind = surfaceForHead(info.head);
  const bodyHex = info.bodyColor.toLowerCase();
  const headHex = info.headColor.toLowerCase();
  const headGroup = group.getObjectByName('head');
  const inHead = (o: THREE.Object3D) => {
    let p: THREE.Object3D | null = o;
    while (p) { if (p === headGroup) return true; p = p.parent; }
    return false;
  };
  const eyeMeshes: THREE.Mesh[] = [];
  // Asas duplicadas (cone original + membrana do animalRealism, ambas
  // wingL/wingR): fica a membrana translúcida, sai o cone debaixo —
  // senão são 2 draws por asa e a animação gira a errada (a primeira
  // da árvore). Coleta antes e remove depois do traverse.
  const wingsByName = new Map<string, THREE.Mesh[]>();
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && (o.name === 'wingL' || o.name === 'wingR')) {
      const list = wingsByName.get(o.name) ?? [];
      list.push(o); wingsByName.set(o.name, list);
    }
  });
  for (const list of wingsByName.values()) {
    if (list.length < 2) continue;
    const keeper = list.find((x) => (x.material as THREE.MeshStandardMaterial)?.transparent)
      ?? list.find((x) => x.geometry.type === 'CircleGeometry') ?? list[0];
    for (const dup of list) {
      if (dup === keeper) continue;
      dup.removeFromParent();
      dup.geometry.dispose();
      const dm = dup.material as THREE.MeshStandardMaterial;
      if (dm && !Array.isArray(dm) && !isCachedMat(dm)) dm.dispose();
    }
  }
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (!m || Array.isArray(m)) return;
    // Asa ANTES do skip de transparente: a membrana já nasce
    // transparente e o check antigo a pulava — ela nunca recebia a
    // textura de asa com veias.
    if (o.name === 'wingL' || o.name === 'wingR') {
      if (m.map === surfaceTexture('wing')) return; // já vestida
      const wing = surfMat('wing', '#dbeafe').clone();
      wing.transparent = true;
      wing.opacity = m.transparent ? m.opacity : (info.body === 'morcego' ? 0.82 : 0.5);
      wing.side = THREE.DoubleSide; wing.depthWrite = false;
      o.material = wing; if (!isCachedMat(m)) m.dispose(); return;
    }
    if (m.transparent || m.vertexColors || isGlowing(m)) return;
    if (o.name === 'eye') { replaceMaterial(o, 'gloss'); eyeMeshes.push(o); return; }
    if (o.name === 'tongue') { replaceMaterial(o, 'wet'); return; }
    const hex = hexOf(m);
    if (hex === '#f8fafc' || hex === '#ffffff') { replaceMaterial(o, 'gloss'); return; } // presas/garras
    if (inHead(o) && hex === headHex) { replaceMaterial(o, headKind); return; }
    if (!inHead(o) && hex === bodyHex) { replaceMaterial(o, bodyKind); return; }
    if (inHead(o)) { replaceMaterial(o, headKind === 'fur' ? 'fur' : 'micro'); return; }
    replaceMaterial(o, 'micro');
  });
  // Reflexo branco no olho: o detalhe que mais vende "bicho de verdade".
  // Nomeado e conferido: reaplicar o realismo não empilha reflexos.
  for (const eye of eyeMeshes) {
    if (eye.children.some((c) => c.name === 'eyeGlint')) continue;
    const geo = eye.geometry as THREE.SphereGeometry;
    const r = geo.parameters?.radius ?? 0.06;
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.34, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    glint.name = 'eyeGlint';
    glint.position.set(r * 0.62, r * 0.58, r * 0.34);
    glint.castShadow = false;
    eye.add(glint);
  }
  // Bigodes do leão/macaco e focinho úmido (uma vez só, mesmo reaplicando).
  if (headGroup && (info.head === 'leao' || info.head === 'macaco')
    && !headGroup.children.some((c) => c.name === 'whisker')) {
    const whiskerMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.75 });
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.62, 4), whiskerMat);
      w.name = 'whisker';
      w.position.set(0.52, -0.1 + i * 0.07, sd * 0.3);
      w.rotation.set(sd * (1.25 - i * 0.16), 0, -1.25);
      w.castShadow = false;
      headGroup.add(w);
    }
  }
}

/**
 * Veste o cenário: grama/terra nas plataformas, casca nos troncos,
 * folha nas copas, pedra nas rochas, tecido na bandeira e metal no
 * mastro/robô. Pula monstros, coletáveis e qualquer coisa brilhante
 * ou transparente (auras, nuvens, sombras de contato).
 */
export function applyObjectRealism(world: THREE.Group) {
  const skip = new Set(['monster', 'pickup']);
  const walk = (o: THREE.Object3D, skipped: boolean) => {
    const nowSkipped = skipped || skip.has(o.name);
    if (!nowSkipped && o instanceof THREE.Mesh) {
      const m = o.material as THREE.MeshStandardMaterial;
      if (m && !Array.isArray(m) && m.isMeshStandardMaterial && !m.transparent && !m.vertexColors && !isGlowing(m)) {
        const kind = o.name === 'goalFlag' ? 'cloth' : surfaceForObject(hexOf(m), o.geometry.type);
        replaceMaterial(o, kind);
      }
    }
    for (const child of o.children) walk(child, nowSkipped);
  };
  walk(world, false);
}
