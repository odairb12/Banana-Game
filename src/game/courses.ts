// Fases do Banana Game (rebuild): percursos longos esquerda → direita,
// desenhados como plataforma de console: ensina, testa, recompensa.
// Cada fase é montada por segmentos com cursor; gaps ≤3,6 e degraus
// ≤2,0 para o pulo (altura ~2,6) sempre vencer com folga.

import type { Solid } from './physics';

export interface Theme {
  skyTop: string; skyBottom: string; sun: string;
  hillFar: string; hillNear: string; tree: string; trunk: string;
  grass: string; grassDark: string; soil: string; soilDark: string;
  accent: string; cloud: string;
}

export interface EnemySpawn { x: number; y: number; kind: number; patrol: number; fly?: boolean; hop?: boolean }
export interface Crate { x: number; y: number; gift: 'bananas' | 'heart' | 'star' | 'wings' | 'magnet' | 'triple' | 'shield' }
export interface Spring { x: number; y: number }
export interface Door { x: number; y: number }

export interface Course {
  level: number; name: string; subtitle: string; theme: Theme;
  solids: Solid[]; coins: { x: number; y: number }[];
  enemies: EnemySpawn[]; crates: Crate[]; springs: Spring[];
  start: { x: number; y: number };
  checkpoint: { x: number; y: number };
  goal: { x: number; y: number };
  robot?: { x: number; y: number };
  doors: Door[];
  boss?: { x: number; y: number; hp: number; scale: number; kind: number };
  length: number; killY: number; mood: 'dia' | 'tarde' | 'noite' | 'chefe';
}

const T = (t: Theme): Theme => t;
export const THEMES: Theme[] = [
  T({ skyTop: '#1d9bf0', skyBottom: '#bfeaff', sun: '#fff3b0', hillFar: '#8fd8a8', hillNear: '#4caf6d', tree: '#2e9e5b', trunk: '#8a5a33', grass: '#3ecf5e', grassDark: '#27a848', soil: '#a06a3b', soilDark: '#7c4f27', accent: '#ffd23f', cloud: '#ffffff' }),
  T({ skyTop: '#0ea5a4', skyBottom: '#ccfbf1', sun: '#fef9c3', hillFar: '#5eead4', hillNear: '#14b8a6', tree: '#0f766e', trunk: '#6b4226', grass: '#34d399', grassDark: '#059669', soil: '#8a5a33', soilDark: '#65401f', accent: '#fbbf24', cloud: '#f0fdfa' }),
  T({ skyTop: '#38bdf8', skyBottom: '#e0f2fe', sun: '#ffffff', hillFar: '#a5d8a7', hillNear: '#66bb6a', tree: '#43a047', trunk: '#795548', grass: '#66d95e', grassDark: '#43a047', soil: '#9c6644', soilDark: '#6f4518', accent: '#ff8a65', cloud: '#ffffff' }),
  T({ skyTop: '#2563eb', skyBottom: '#bfdbfe', sun: '#e0f2fe', hillFar: '#7dd3fc', hillNear: '#0284c7', tree: '#0369a1', trunk: '#57534e', grass: '#2dd4bf', grassDark: '#0d9488', soil: '#64748b', soilDark: '#475569', accent: '#fde68a', cloud: '#eff6ff' }),
  T({ skyTop: '#f59e0b', skyBottom: '#fde68a', sun: '#fff7ed', hillFar: '#fbbf24', hillNear: '#d97706', tree: '#92400e', trunk: '#78350f', grass: '#a3e635', grassDark: '#65a30d', soil: '#b45309', soilDark: '#92400e', accent: '#ef4444', cloud: '#fffbeb' }),
  T({ skyTop: '#7c2d12', skyBottom: '#fb923c', sun: '#ffedd5', hillFar: '#9a3412', hillNear: '#7c2d12', tree: '#431407', trunk: '#292524', grass: '#f97316', grassDark: '#c2410c', soil: '#44403c', soilDark: '#292524', accent: '#facc15', cloud: '#fed7aa' }),
  T({ skyTop: '#6366f1', skyBottom: '#c7d2fe', sun: '#eef2ff', hillFar: '#a5b4fc', hillNear: '#818cf8', tree: '#4f46e5', trunk: '#5b4a3f', grass: '#6ee7b7', grassDark: '#10b981', soil: '#8d6e63', soilDark: '#5d4037', accent: '#f472b6', cloud: '#eef2ff' }),
  T({ skyTop: '#312e81', skyBottom: '#7c3aed', sun: '#ede9fe', hillFar: '#5b21b6', hillNear: '#4c1d95', tree: '#2e1065', trunk: '#3b2f2f', grass: '#8b5cf6', grassDark: '#6d28d9', soil: '#57534e', soilDark: '#44403c', accent: '#e879f9', cloud: '#ddd6fe' }),
  T({ skyTop: '#831843', skyBottom: '#f472b6', sun: '#fdf2f8', hillFar: '#be185d', hillNear: '#9d174d', tree: '#500724', trunk: '#44403c', grass: '#4ade80', grassDark: '#16a34a', soil: '#78716c', soilDark: '#57534e', accent: '#fde047', cloud: '#fce7f3' }),
  T({ skyTop: '#450a0a', skyBottom: '#b91c1c', sun: '#fee2e2', hillFar: '#7f1d1d', hillNear: '#450a0a', tree: '#1c1917', trunk: '#292524', grass: '#65a30d', grassDark: '#3f6212', soil: '#57534e', soilDark: '#292524', accent: '#ef4444', cloud: '#fecaca' }),
];

interface Builder {
  solids: Solid[]; coins: { x: number; y: number }[]; enemies: EnemySpawn[];
  crates: Crate[]; springs: Spring[]; doors: Door[];
  x: number; y: number; // cursor: borda direita e topo do último chão
  enemyKind: number;
}

function ground(b: Builder, w: number, dy = 0): Builder {
  b.y += dy;
  b.solids.push({ x: b.x + w / 2, y: b.y, w, h: 3.2 });
  b.x += w;
  return b;
}
function gap(b: Builder, w: number, dy = 0, coinsArc = true): Builder {
  if (coinsArc) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      b.coins.push({ x: b.x + w * t, y: b.y + 0.9 + Math.sin(t * Math.PI) * 1.5 + dy * t });
    }
  }
  b.x += w; b.y += dy;
  return b;
}
function floatPlat(b: Builder, dx: number, dy: number, w = 3.2): Builder {
  b.solids.push({ x: b.x + dx, y: b.y + dy, w, h: 0.45, oneWay: true });
  coinLine(b, b.x + dx - w / 2 + 0.5, b.y + dy + 0.85, Math.max(2, Math.floor(w / 0.9)));
  return b;
}
function coinLine(b: Builder, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) b.coins.push({ x: x + i * 0.9, y });
}
function stairs(b: Builder, steps: number, up = true): Builder {
  for (let i = 0; i < steps; i++) {
    b.y += up ? 0.85 : -0.85;
    b.solids.push({ x: b.x + 1.1, y: b.y, w: 2.2, h: 3.2 });
    b.x += 2.2;
  }
  return b;
}
function enemy(b: Builder, back = 3, patrol = 2.4, opts: Partial<EnemySpawn> = {}): Builder {
  b.enemies.push({ x: b.x - back, y: b.y, kind: b.enemyKind++, patrol, ...opts });
  return b;
}
function crate(b: Builder, back: number, gift: Crate['gift'] = 'bananas', lift = 2.1): Builder {
  b.crates.push({ x: b.x - back, y: b.y + lift, gift });
  return b;
}
function spring(b: Builder, back = 1.2): Builder {
  b.springs.push({ x: b.x - back, y: b.y });
  return b;
}
function door(b: Builder, back = 2): Builder {
  b.doors.push({ x: b.x - back, y: b.y });
  return b;
}
function moving(b: Builder, gapW: number, axis: 'x' | 'y' = 'x', dy = 0): Builder {
  // Plataforma móvel sobre o vão; cursor pousa do outro lado.
  b.solids.push({
    x: b.x + gapW / 2, y: b.y + 0.1, w: 3, h: 0.45, oneWay: true,
    moving: { axis, range: axis === 'x' ? gapW / 2 - 1.4 : 1.5, speed: 0.9, phase: b.x },
  });
  coinLine(b, b.x + 0.6, b.y + 1.6, Math.floor(gapW / 0.9));
  b.x += gapW; b.y += dy;
  return b;
}

function makeBuilder(startY = 0): Builder {
  const b: Builder = { solids: [], coins: [], enemies: [], crates: [], springs: [], doors: [], x: -6, y: startY, enemyKind: 0 };
  ground(b, 12); // área inicial segura, cursor em x=6
  coinLine(b, 0.5, startY + 0.9, 4);
  return b;
}

interface Spec { name: string; subtitle: string; mood: Course['mood']; build: (b: Builder) => Partial<Course> }

const SPECS: Spec[] = [
  {
    name: 'Entrada da Selva', subtitle: 'O abacaxi fugiu por aqui', mood: 'dia',
    build: (b) => {
      ground(b, 10); enemy(b, 4); crate(b, 7, 'wings');
      gap(b, 3); ground(b, 9); enemy(b, 4);
      floatPlat(b, -5, 2.2, 4);
      gap(b, 3.4); ground(b, 8); crate(b, 4, 'heart');
      stairs(b, 3); ground(b, 7); enemy(b, 3.5);
      gap(b, 3, -1.2); ground(b, 10); enemy(b, 6); enemy(b, 3);
      const checkpoint = { x: b.x - 8, y: b.y }; door(b, 4.5);
      floatPlat(b, -4, 2.4, 3.6);
      gap(b, 3.6); ground(b, 9); spring(b, 2);
      floatPlat(b, 1.5, 4.6, 4); // recompensa do trampolim
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3); ground(b, 12); enemy(b, 8); crate(b, 5);
      return { checkpoint };
    },
  },
  {
    name: 'Copa das Árvores', subtitle: 'O robô B.O.L.A. mora aqui', mood: 'dia',
    build: (b) => {
      ground(b, 8); enemy(b, 3.5);
      stairs(b, 3); ground(b, 7); crate(b, 3.5);
      gap(b, 3.4); ground(b, 8); enemy(b, 4, 2, { fly: true });
      const robot = { x: b.x - 2.5, y: b.y };
      gap(b, 3); ground(b, 9); enemy(b, 5); enemy(b, 2.5, 1.6, { hop: true });
      const checkpoint = { x: b.x - 7.5, y: b.y }; door(b, 3.5);
      moving(b, 8); ground(b, 8); crate(b, 4, 'magnet');
      floatPlat(b, -4.5, 2.3, 4);
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.6, -1); ground(b, 11); enemy(b, 7); enemy(b, 3.5, 2, { fly: true });
      return { checkpoint, robot };
    },
  },
  {
    name: 'Pontes do Dossel', subtitle: 'Não olhe para baixo', mood: 'dia',
    build: (b) => {
      ground(b, 7); gap(b, 3.2); ground(b, 6); enemy(b, 3);
      gap(b, 3.6); ground(b, 6); crate(b, 3);
      floatPlat(b, 2.2, 1.6, 3); gap(b, 5.4, 0, false); ground(b, 7); enemy(b, 3.5, 2, { fly: true });
      const checkpoint = { x: b.x - 5.5, y: b.y }; door(b, 2.5);
      stairs(b, 2); gap(b, 3.4); ground(b, 8); enemy(b, 4); enemy(b, 6.5, 1.8, { hop: true });
      moving(b, 9, 'y'); ground(b, 7); crate(b, 3.5, 'heart');
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.8, -1.4); ground(b, 12); enemy(b, 8); enemy(b, 4);
      return { checkpoint };
    },
  },
  {
    name: 'Cachoeiras da Névoa', subtitle: 'Pedra molhada, pé firme', mood: 'tarde',
    build: (b) => {
      ground(b, 9); enemy(b, 4, 2, { hop: true }); crate(b, 6.5);
      gap(b, 3.4, 0.8); ground(b, 7); enemy(b, 3.5, 2.2, { fly: true });
      stairs(b, 3); ground(b, 6); spring(b, 1.5);
      floatPlat(b, 1, 4.8, 4.4);
      gap(b, 3.2, -2.4); ground(b, 9); enemy(b, 6); enemy(b, 3);
      const checkpoint = { x: b.x - 7.5, y: b.y }; door(b, 3.5);
      moving(b, 9); ground(b, 8); crate(b, 4, 'triple');
      gap(b, 3.6); ground(b, 7); enemy(b, 3.5, 2.6);
      floatPlat(b, -3.5, 2.4, 3.6);
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.4, -0.8); ground(b, 12); enemy(b, 8, 2, { fly: true }); enemy(b, 4);
      return { checkpoint, robot: { x: b.x - 10, y: b.y } };
    },
  },
  {
    name: 'Ruínas Antigas', subtitle: 'Algo ruge entre os pilares', mood: 'tarde',
    build: (b) => {
      ground(b, 9); enemy(b, 4); crate(b, 6.5);
      gap(b, 3.4); ground(b, 8); enemy(b, 4, 2, { hop: true });
      stairs(b, 2); ground(b, 7); enemy(b, 3.5);
      const checkpoint = { x: b.x - 5.5, y: b.y };
      gap(b, 3.6, -1.7); ground(b, 10); crate(b, 7, 'heart'); enemy(b, 4); door(b, 1.8);
      floatPlat(b, -4, 2.4, 4);
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.2); ground(b, 16); // arena do chefão
      return { checkpoint, boss: { x: b.x - 5, y: b.y, hp: 6, scale: 1.9, kind: 11 } };
    },
  },
  {
    name: 'Encosta do Vulcão', subtitle: 'O chão está quente', mood: 'tarde',
    build: (b) => {
      ground(b, 8); enemy(b, 3.5, 2.6); crate(b, 6);
      gap(b, 3.6); ground(b, 7); enemy(b, 3.5);
      stairs(b, 3); gap(b, 3.4, -1); ground(b, 8); enemy(b, 5, 2, { fly: true }); enemy(b, 2.5);
      const checkpoint = { x: b.x - 6.5, y: b.y }; door(b, 3);
      moving(b, 9); ground(b, 7); spring(b, 1.5);
      floatPlat(b, 1, 4.8, 4);
      gap(b, 3.6, -2.2); ground(b, 9); enemy(b, 6, 2.8); crate(b, 3.5, 'shield');
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.8); ground(b, 12); enemy(b, 8); enemy(b, 4, 2, { hop: true });
      return { checkpoint };
    },
  },
  {
    name: 'Ilhas do Céu', subtitle: 'Nuvens como trampolim', mood: 'dia',
    build: (b) => {
      ground(b, 7); gap(b, 3.4, 0.6); ground(b, 6); enemy(b, 3, 2, { fly: true });
      floatPlat(b, 2, 1.8, 3); gap(b, 5.6, 0, false); ground(b, 7); crate(b, 3.5);
      const checkpoint = { x: b.x - 5.5, y: b.y }; door(b, 2.5);
      moving(b, 10, 'y'); ground(b, 7); enemy(b, 3.5, 2, { hop: true });
      spring(b, 1.2); floatPlat(b, 1.2, 5, 4.4);
      gap(b, 3.4, -2.6); ground(b, 9); enemy(b, 6, 2.4); enemy(b, 3, 2, { fly: true });
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.8); ground(b, 12); crate(b, 9, 'heart'); enemy(b, 5);
      return { checkpoint, robot: { x: b.x - 10.5, y: b.y } };
    },
  },
  {
    name: 'Caverna do Crepúsculo', subtitle: 'Asas no escuro', mood: 'noite',
    build: (b) => {
      ground(b, 9); enemy(b, 4, 2.2, { fly: true }); crate(b, 6.5);
      gap(b, 3.4); ground(b, 8); enemy(b, 4);
      floatPlat(b, -4, 2.3, 4);
      gap(b, 3.6); ground(b, 8); enemy(b, 5, 2, { hop: true }); enemy(b, 2.5, 2, { fly: true });
      const checkpoint = { x: b.x - 6.5, y: b.y }; door(b, 3);
      moving(b, 9); ground(b, 7); crate(b, 3.5, 'heart');
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.4); ground(b, 17); // arena
      return { checkpoint, boss: { x: b.x - 5.5, y: b.y, hp: 8, scale: 1.8, kind: 7 } };
    },
  },
  {
    name: 'Fortaleza do Gorila', subtitle: 'Quase lá, banana', mood: 'noite',
    build: (b) => {
      ground(b, 8); enemy(b, 3.5, 2.8); enemy(b, 6, 2, { fly: true });
      stairs(b, 3); ground(b, 7); crate(b, 3.5, 'star');
      gap(b, 3.8); ground(b, 8); enemy(b, 5, 2.6); enemy(b, 2.5, 2, { hop: true });
      const checkpoint = { x: b.x - 6.5, y: b.y }; door(b, 3);
      moving(b, 10); ground(b, 7); spring(b, 1.4);
      floatPlat(b, 1, 4.9, 4.2);
      gap(b, 3.6, -2.4); ground(b, 10); enemy(b, 7, 2.8); enemy(b, 3.5);
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.8); ground(b, 12); crate(b, 9.5, 'heart'); enemy(b, 5, 2, { fly: true });
      return { checkpoint, robot: { x: b.x - 11, y: b.y } };
    },
  },
  {
    name: 'Covil do Rei Gorila', subtitle: 'O abacaxi podre espera', mood: 'chefe',
    build: (b) => {
      ground(b, 9); enemy(b, 4, 2.6); crate(b, 6.5, 'heart');
      gap(b, 3.6); ground(b, 8); enemy(b, 4, 2, { fly: true }); enemy(b, 6.5, 2.4);
      stairs(b, 2); ground(b, 7); crate(b, 3.5, 'star');
      const checkpoint = { x: b.x - 5.5, y: b.y }; door(b, 2.5);
      gap(b, 3.4); ground(b, 9); enemy(b, 5); crate(b, 2.8, 'star');
      floatPlat(b, -4.5, 2.3, 4);
      stairs(b, 2); gap(b, 3.4, -1.7); ground(b, 9); enemy(b, 5.5, 2.2, { fly: true }); enemy(b, 2.6);
      moving(b, 8); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.6, -1.7); ground(b, 19); // arena final
      return { checkpoint, boss: { x: b.x - 6, y: b.y, hp: 10, scale: 2.1, kind: 12 } };
    },
  },
];

export function buildCourse(level: number): Course {
  level = Number.isFinite(level) ? Math.max(1, Math.min(10, Math.round(level))) : 1;
  const spec = SPECS[level - 1];
  const b = makeBuilder(0);
  const extra = spec.build(b);
  const goal = { x: b.x - 2.2, y: b.y };
  return {
    level, name: spec.name, subtitle: spec.subtitle, theme: THEMES[level - 1],
    solids: b.solids, coins: b.coins, enemies: b.enemies, crates: b.crates, springs: b.springs,
    start: { x: 0, y: 0 },
    checkpoint: extra.checkpoint ?? { x: b.x / 2, y: 0 },
    goal, robot: extra.robot, boss: extra.boss, doors: b.doors,
    length: b.x + 4, killY: -7, mood: spec.mood,
  };
}

/** Bônus lunar: gravidade baixa, coletar estrelas, sem inimigos. */
export function buildMoonCourse(): Course {
  const b = makeBuilder(0);
  ground(b, 10); gap(b, 4); ground(b, 9);
  floatPlat(b, -4.5, 2.6, 4);
  gap(b, 4.4); ground(b, 10);
  stairs(b, 2); ground(b, 12);
  const theme: Theme = {
    skyTop: '#0b1026', skyBottom: '#2b3a67', sun: '#e2e8f0',
    hillFar: '#475569', hillNear: '#334155', tree: '#64748b', trunk: '#475569',
    grass: '#cbd5e1', grassDark: '#94a3b8', soil: '#64748b', soilDark: '#475569',
    accent: '#fde047', cloud: '#1e293b',
  };
  return {
    level: 0, name: 'Superfície da Lua', subtitle: 'Colete as bananas lunares', theme,
    solids: b.solids, coins: b.coins, enemies: [], crates: [], springs: b.springs,
    start: { x: 0, y: 0 }, checkpoint: { x: 0, y: 0 },
    goal: { x: b.x - 2.2, y: b.y }, doors: [], length: b.x + 4, killY: -7, mood: 'noite',
  };
}

/** Sala bônus atrás da porta: interior curto, cheio de bananas e um poder. */
export function buildInteriorCourse(level: number): Course {
  const base = buildCourse(level);
  const b = makeBuilder(0);
  ground(b, 8); crate(b, 4, 'star');
  floatPlat(b, -4, 2.2, 4);
  stairs(b, 2); ground(b, 7); crate(b, 3.5, 'heart');
  floatPlat(b, -3.5, 2.4, 3.6);
  gap(b, 3); ground(b, 10);
  coinLine(b, b.x - 8, b.y + 1, 7);
  return {
    level: -level, name: 'Sala Secreta', subtitle: 'Atrás da porta', theme: base.theme,
    solids: b.solids, coins: b.coins, enemies: [], crates: b.crates, springs: b.springs,
    start: { x: 0, y: 0 }, checkpoint: { x: 0, y: 0 },
    goal: { x: b.x - 2.2, y: b.y }, doors: [{ x: b.x - 2.2, y: b.y }],
    length: b.x + 4, killY: -7, mood: base.mood,
  };
}
