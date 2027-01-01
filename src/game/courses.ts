// As vinte cozinhas do Sem Casca (11 a 20: o turno da noite). Cada fase tem uma mecânica própria e nenhum
// trecho repetido. Medidas seguras: vãos ≤3,6 e degraus ≤0,85 (pulo ~2,6).

import type { Solid } from './physics.ts';

export type WorldKind =
  | 'fruteira' | 'feira' | 'pia' | 'geladeira' | 'liquidificador'
  | 'frigideira' | 'varal' | 'lixeira' | 'mercado' | 'fabrica' | 'lua' | 'despensa';

export type Gift = 'bananas' | 'casca' | 'star' | 'wings' | 'magnet' | 'endless' | 'shield';

export interface EnemySpawn { x: number; y: number; kind: number; patrol: number; hp: number; fly?: boolean; hop?: boolean }
export interface Crate { x: number; y: number; gift: Gift }
export interface Point { x: number; y: number }
export interface Tip { x: number; text: string }

export interface Pool { x1: number; x2: number; y: number }
export interface Vent { x: number; y: number; height: number; period: number; on: number; offset: number }

export interface Course {
  level: number; kind: WorldKind; name: string; subtitle: string;
  solids: Solid[]; coins: Point[]; enemies: EnemySpawn[]; crates: Crate[];
  springs: Point[]; peels: Point[]; doors: Point[]; tips: Tip[];
  start: Point; checkpoint: Point; goal: Point;
  robot?: Point;
  boss?: { x: number; y: number; hp: number; scale: number; kind: number };
  length: number; killY: number;
  /** Segundos até passar do ponto, e velocidade do amadurecimento. */
  ripeSeconds: number; ripeRate: number;
  gravity: number;
  /** Física e brinquedos (ver `toys.ts`). */
  pools?: Pool[]; vents?: Vent[];
  slips?: Point[]; melons?: Point[]; pans?: Point[]; peppers?: Point[];
  water?: { x1: number; x2: number; from: number; to: number; speed: number };
  wind?: { x1: number; x2: number; force: number; period: number }[];
  chaser?: { startX: number; speed: number };
  /** Depois do checkpoint o abacaxi foge junto com você. */
  partner?: boolean;
  /** O abacaxi joga caixas para trás. */
  throws: boolean;
  hasPineapple: boolean;
}

interface Builder {
  solids: Solid[]; coins: Point[]; enemies: EnemySpawn[]; crates: Crate[];
  springs: Point[]; peels: Point[]; doors: Point[]; tips: Tip[];
  x: number; y: number; level: number; n: number;
}

type SolidOpts = Partial<Pick<Solid, 'ice' | 'belt' | 'hot'>>;

function ground(b: Builder, w: number, dy = 0, opts: SolidOpts = {}): void {
  b.y += dy;
  b.solids.push({ x: b.x + w / 2, y: b.y, w, h: 3.2, ...opts });
  b.x += w;
}
function gap(b: Builder, w: number, dy = 0, coins = true): void {
  if (coins) {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      b.coins.push({ x: b.x + w * t, y: b.y + 0.9 + Math.sin(t * Math.PI) * 1.5 + dy * t });
    }
  }
  b.x += w;
  b.y += dy;
}
function coinLine(b: Builder, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) b.coins.push({ x: x + i * 0.9, y });
}
/** Prateleira flutuante, medida a partir da borda atual. */
function shelf(b: Builder, dx: number, dy: number, w = 3.2, coins = true): void {
  b.solids.push({ x: b.x + dx, y: b.y + dy, w, h: 0.45, oneWay: true });
  if (coins) coinLine(b, b.x + dx - w / 2 + 0.5, b.y + dy + 0.85, Math.max(2, Math.floor(w / 0.9)));
}
function stairs(b: Builder, steps: number, up = true, opts: SolidOpts = {}): void {
  for (let i = 0; i < steps; i++) ground(b, 2.2, up ? 0.85 : -0.85, opts);
}
/** Os bichos mudam a cada cozinha: três híbridos por fase. */
function enemy(b: Builder, back: number, extra: Partial<EnemySpawn> = {}): void {
  const kind = (b.level - 1 + (b.n % 3)) % 12;
  b.n += 1;
  b.enemies.push({ x: b.x - back, y: b.y, kind, patrol: 2, hp: b.level >= 4 && b.n % 4 === 0 ? 2 : 1, ...extra });
}
function crate(b: Builder, back: number, gift: Gift = 'bananas', lift = 2.1): void {
  b.crates.push({ x: b.x - back, y: b.y + lift, gift });
}
function spring(b: Builder, back: number): void { b.springs.push({ x: b.x - back, y: b.y }); }
function door(b: Builder, back: number): void { b.doors.push({ x: b.x - back, y: b.y }); }
function peel(b: Builder, back: number, lift = 1): void { b.peels.push({ x: b.x - back, y: b.y + lift }); }
function tip(b: Builder, back: number, text: string): void { b.tips.push({ x: b.x - back, text }); }
function moving(b: Builder, gapW: number, axis: 'x' | 'y' = 'x', dy = 0): void {
  b.solids.push({
    x: b.x + gapW / 2, y: b.y + 0.1, w: 3, h: 0.45, oneWay: true,
    moving: { axis, range: axis === 'x' ? gapW / 2 - 1.4 : 1.4, speed: 0.9, phase: b.x },
  });
  coinLine(b, b.x + 0.6, b.y + 1.6, Math.floor(gapW / 0.9));
  b.x += gapW;
  b.y += dy;
}
const mark = (b: Builder, back: number): Point => ({ x: b.x - back, y: b.y });

interface Spec {
  kind: WorldKind; name: string; subtitle: string;
  ripe?: number; ripeRate?: number;
  build: (b: Builder) => Partial<Course> & { checkpoint: Point };
}

const SPECS: Spec[] = [
  {
    kind: 'fruteira', name: 'A Fruteira', subtitle: 'Aprenda a descascar', ripe: 130,
    build: (b) => {
      tip(b, 7, 'O abacaxi fugiu! Corra atrás dele ▶');
      ground(b, 9); tip(b, 8.5, 'PULAR: segure para ir mais alto');
      gap(b, 2.6); ground(b, 10); enemy(b, 4); tip(b, 9.5, 'Pule em cima do bicho');
      crate(b, 1.6); tip(b, 3, 'Bata no caixote por baixo');
      gap(b, 3); ground(b, 11); enemy(b, 3.5); tip(b, 10.5, 'CASCA: derruba bicho, caixa e até o abacaxi');
      peel(b, 8);
      stairs(b, 2); ground(b, 8); shelf(b, -4, 3.9, 3.4); tip(b, 7, 'Casca no ar vira pulo duplo');
      const checkpoint = mark(b, 2.5);
      door(b, 5.5);
      gap(b, 3, -1.7); ground(b, 9); enemy(b, 4.5); peel(b, 7); tip(b, 8, 'Menos casca, mais rápido. Sem casca, um toque acaba');
      shelf(b, 1.4, 1.5, 2.4); gap(b, 3.4, 0, false); ground(b, 8); crate(b, 4, 'shield');
      moving(b, 7); ground(b, 11); enemy(b, 6); enemy(b, 3, { hop: true }); tip(b, 10.5, 'Alcance o abacaxi antes de passar do ponto');
      return { checkpoint };
    },
  },
  {
    kind: 'feira', name: 'A Feira', subtitle: 'Barraca é trampolim',
    build: (b) => {
      ground(b, 9); enemy(b, 3);
      spring(b, 1.2); shelf(b, 1.6, 4.6, 4.4);
      gap(b, 3.4); ground(b, 8); enemy(b, 4, { hop: true }); crate(b, 6, 'casca');
      gap(b, 3.2); ground(b, 7); spring(b, 3.5); shelf(b, -0.5, 4.8, 3.4); shelf(b, 4, 5.4, 3);
      const robot = mark(b, 5.5);
      stairs(b, 3); ground(b, 7); enemy(b, 3.5);
      const checkpoint = mark(b, 5.5);
      door(b, 1.6);
      gap(b, 3.6, -2.55); ground(b, 5); spring(b, 2.5);
      gap(b, 3); ground(b, 4); spring(b, 2); shelf(b, 1.8, 4.6, 3.6);
      gap(b, 3.4); ground(b, 5); enemy(b, 2.5, { patrol: 1.2 });
      gap(b, 3); ground(b, 6); crate(b, 3, 'magnet'); spring(b, 1.2); shelf(b, 2, 4.9, 4);
      gap(b, 3.6); ground(b, 12); enemy(b, 7); enemy(b, 3.5, { fly: true }); peel(b, 10);
      return { checkpoint, robot };
    },
  },
  {
    kind: 'pia', name: 'A Pia', subtitle: 'A água está subindo',
    build: (b) => {
      ground(b, 9); enemy(b, 3.5); crate(b, 6);
      gap(b, 3); ground(b, 7); enemy(b, 3.5, { fly: true });
      gap(b, 3.2); ground(b, 8); peel(b, 5);
      const checkpoint = mark(b, 5);
      door(b, 2.6);
      const x1 = b.x;
      stairs(b, 3); ground(b, 4); crate(b, 2, 'casca');
      stairs(b, 3); ground(b, 5); enemy(b, 2.5, { patrol: 1.2 });
      gap(b, 2.8); ground(b, 3.5, 0.6); gap(b, 2.6); ground(b, 3.5, 0.8);
      moving(b, 7); ground(b, 5); stairs(b, 2); ground(b, 7);
      const x2 = b.x;
      gap(b, 3, -2.55); ground(b, 7); enemy(b, 3.5);
      gap(b, 3, -2.55); ground(b, 7); crate(b, 3.5, 'star');
      gap(b, 3, -1.7); ground(b, 12); enemy(b, 7); enemy(b, 3.5, { hop: true });
      return { checkpoint, water: { x1, x2, from: -4, to: 6, speed: 0.34 } };
    },
  },
  {
    kind: 'geladeira', name: 'A Geladeira', subtitle: 'O frio segura o relógio. O chão escorrega', ripeRate: 0.4,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5);
      gap(b, 2.6); ground(b, 11, 0, { ice: true }); enemy(b, 5); crate(b, 8, 'casca');
      gap(b, 2.8); ground(b, 8); shelf(b, -4, 2.4, 3.6);
      gap(b, 3); ground(b, 10, 0, { ice: true }); enemy(b, 4, { hop: true });
      const robot = mark(b, 8);
      stairs(b, 3); ground(b, 7);
      const checkpoint = mark(b, 5);
      door(b, 2);
      stairs(b, 3, false, { ice: true }); ground(b, 9, 0, { ice: true }); enemy(b, 4, { patrol: 2.6 });
      gap(b, 3.2); ground(b, 5); peel(b, 2.5);
      moving(b, 8); ground(b, 6, 0, { ice: true }); crate(b, 3, 'wings');
      moving(b, 7, 'y'); ground(b, 5); enemy(b, 2.5, { fly: true });
      gap(b, 3.4); ground(b, 14, 0, { ice: true }); enemy(b, 9); enemy(b, 4);
      return { checkpoint, robot };
    },
  },
  {
    kind: 'liquidificador', name: 'O Liquidificador', subtitle: 'Ele ligou. Não pare', ripe: 90,
    build: (b) => {
      ground(b, 16); crate(b, 5, 'shield');
      gap(b, 2.6); ground(b, 9); enemy(b, 3, { patrol: 1.2 });
      stairs(b, 2); ground(b, 8); peel(b, 5);
      gap(b, 3); ground(b, 10); spring(b, 5); shelf(b, -2, 4.6, 4);
      gap(b, 3.2, -1.7); ground(b, 9); enemy(b, 4); crate(b, 6, 'casca');
      const checkpoint = mark(b, 3);
      gap(b, 3.4); ground(b, 7); stairs(b, 3); ground(b, 6);
      gap(b, 3, -2.55); ground(b, 10); crate(b, 6, 'star'); enemy(b, 3);
      moving(b, 7); ground(b, 8); peel(b, 4);
      gap(b, 3.4); ground(b, 8); stairs(b, 2); ground(b, 7);
      gap(b, 3.4, -1.7); ground(b, 16);
      return { checkpoint, chaser: { startX: 5, speed: 3.9 } };
    },
  },
  {
    kind: 'frigideira', name: 'A Frigideira', subtitle: 'Chapa vermelha queima',
    build: (b) => {
      const hot = (offset: number): SolidOpts => ({ hot: { period: 3.4, on: 1.2, offset } });
      ground(b, 9); enemy(b, 3.5); tip(b, 1, 'Espere a chapa apagar');
      ground(b, 3.4, 0, hot(0)); ground(b, 5); crate(b, 2.5, 'casca');
      ground(b, 3.4, 0, hot(1.1)); ground(b, 3); ground(b, 3.4, 0, hot(2.2)); ground(b, 6); enemy(b, 3, { patrol: 1.5 });
      gap(b, 3); ground(b, 4); gap(b, 2.4); ground(b, 3, 0, hot(0.5)); gap(b, 2.4); ground(b, 7);
      const checkpoint = mark(b, 5);
      door(b, 2);
      stairs(b, 3); ground(b, 5); peel(b, 2.5);
      moving(b, 8); ground(b, 5); ground(b, 3.4, 0, hot(1.7)); ground(b, 4); enemy(b, 2, { patrol: 1 });
      gap(b, 3, -2.55); ground(b, 5); spring(b, 2.5); shelf(b, 2, 4.6, 4);
      ground(b, 3.4, 0, hot(0)); ground(b, 3); ground(b, 3.4, 0, hot(1.1)); ground(b, 13); enemy(b, 7); enemy(b, 3.5, { hop: true });
      return { checkpoint };
    },
  },
  {
    kind: 'varal', name: 'O Varal', subtitle: 'O vento empurra quem está no ar',
    build: (b) => {
      ground(b, 9); enemy(b, 3.5);
      const w1 = b.x;
      gap(b, 2.6); ground(b, 5); gap(b, 2.8); ground(b, 5); crate(b, 2.5, 'casca');
      shelf(b, 2, 1.6, 2.6); gap(b, 4.6, 0, false); ground(b, 7);
      const w2 = b.x;
      const robot = mark(b, 5);
      stairs(b, 2); ground(b, 8); enemy(b, 4, { fly: true });
      const checkpoint = mark(b, 6);
      door(b, 1.8);
      const w3 = b.x;
      moving(b, 8); ground(b, 4); moving(b, 7, 'y'); ground(b, 5); peel(b, 2.5);
      shelf(b, 1.8, 1.5, 2.4); shelf(b, 5.4, 2.6, 2.4); gap(b, 7.4, 0, false); ground(b, 6);
      const w4 = b.x;
      gap(b, 2.8, -1.7); ground(b, 12); enemy(b, 7); enemy(b, 3.5, { fly: true });
      return { checkpoint, robot, wind: [{ x1: w1, x2: w2, force: -2.2, period: 5 }, { x1: w3, x2: w4, force: 2.4, period: 4 }] };
    },
  },
  {
    kind: 'lixeira', name: 'A Lixeira', subtitle: 'Escuro. O rei podre mora aqui', ripe: 100,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5, { fly: true }); crate(b, 6);
      gap(b, 3); ground(b, 8); enemy(b, 4, { hop: true });
      stairs(b, 2); ground(b, 6); peel(b, 3);
      gap(b, 3.2, -1.7); ground(b, 9); enemy(b, 5); enemy(b, 2.5);
      moving(b, 8); ground(b, 7); crate(b, 3.5, 'casca');
      const checkpoint = mark(b, 5);
      door(b, 1.8);
      gap(b, 3.4); ground(b, 8); enemy(b, 4, { hp: 2 }); shelf(b, -4, 2.4, 3);
      gap(b, 3); ground(b, 5); crate(b, 2.5, 'casca');
      ground(b, 19); crate(b, 16, 'casca'); peel(b, 12);
      return { checkpoint, boss: { x: b.x - 7, y: b.y, hp: 6, scale: 2, kind: 12 } };
    },
  },
  {
    kind: 'mercado', name: 'A Esteira do Mercado', subtitle: 'O chão não para quieto',
    build: (b) => {
      ground(b, 9); enemy(b, 3.5);
      ground(b, 10, 0, { belt: -2.4 }); enemy(b, 4); crate(b, 6, 'casca');
      gap(b, 2.6); ground(b, 8, 0, { belt: 2.6 });
      gap(b, 3.2); ground(b, 7); shelf(b, -3.5, 2.4, 3.4);
      ground(b, 9, 0, { belt: -2.8 }); enemy(b, 4, { patrol: 1.5 });
      stairs(b, 2); ground(b, 7);
      const robot = mark(b, 4.5);
      const checkpoint = mark(b, 3);
      door(b, 1.6);
      stairs(b, 2, false, { belt: -1.8 }); ground(b, 6, 0, { belt: 2.4 }); peel(b, 3);
      moving(b, 8); ground(b, 8, 0, { belt: -2.6 }); crate(b, 4, 'magnet'); enemy(b, 2.5, { fly: true });
      gap(b, 3); ground(b, 6, 0, { belt: 3 }); gap(b, 3.4); ground(b, 13); enemy(b, 8); enemy(b, 4, { hop: true });
      return { checkpoint, robot };
    },
  },
  {
    kind: 'fabrica', name: 'A Fábrica de Suco', subtitle: 'Alcance o abacaxi. Depois fujam', ripe: 110,
    build: (b) => {
      ground(b, 10); enemy(b, 3.5);
      gap(b, 3); ground(b, 8, 0, { belt: -2 }); crate(b, 4, 'casca');
      stairs(b, 3); ground(b, 7); enemy(b, 3.5, { fly: true });
      gap(b, 3.4, -2.55); ground(b, 10); spring(b, 5); shelf(b, -2, 4.6, 4); peel(b, 8);
      const checkpoint = mark(b, 2.5);
      gap(b, 3); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.4); ground(b, 6, 0, { belt: 2.4 }); stairs(b, 2); ground(b, 5);
      moving(b, 8); ground(b, 7); peel(b, 3.5); crate(b, 2, 'casca');
      gap(b, 3, -1.7); ground(b, 9); enemy(b, 4, { patrol: 1.2 });
      gap(b, 3.6); ground(b, 5); stairs(b, 3); ground(b, 8); crate(b, 4, 'star');
      gap(b, 3.4, -2.55); ground(b, 18);
      return { checkpoint, chaser: { startX: checkpoint.x, speed: 4.1 }, partner: true };
    },
  },
  // ---------- Turno da noite (11 a 20)
  {
    kind: 'feira', name: 'Feira da Madrugada', subtitle: 'Trampolim atrás de trampolim', ripe: 110,
    build: (b) => {
      ground(b, 9); enemy(b, 3); spring(b, 1.2); shelf(b, 1.8, 4.6, 4);
      gap(b, 3.4); ground(b, 7); crate(b, 3.5, 'casca'); spring(b, 1.2); shelf(b, 2, 4.8, 3.4); shelf(b, 6.4, 5.6, 3);
      gap(b, 3.6); ground(b, 8); enemy(b, 4, { hop: true });
      moving(b, 8); ground(b, 8); enemy(b, 4, { fly: true }); peel(b, 6);
      const checkpoint = mark(b, 2.5);
      stairs(b, 3); ground(b, 6); spring(b, 3); shelf(b, 0, 4.6, 4);
      gap(b, 3.4, -2.55); ground(b, 7); enemy(b, 3.5);
      moving(b, 7, 'y'); ground(b, 7); crate(b, 3.5, 'magnet');
      gap(b, 3.6); ground(b, 13); enemy(b, 8, { hop: true }); enemy(b, 3.5, { fly: true });
      return { checkpoint };
    },
  },
  {
    kind: 'pia', name: 'O Ralo', subtitle: 'Sabão no chão e a água subindo', ripe: 110,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5);
      gap(b, 3); ground(b, 9, 0, { ice: true }); enemy(b, 4);
      gap(b, 3.2); ground(b, 8); peel(b, 5); crate(b, 2, 'casca');
      const checkpoint = mark(b, 5);
      door(b, 2.6);
      const x1 = b.x;
      stairs(b, 3); ground(b, 4, 0, { ice: true }); stairs(b, 2); ground(b, 5); enemy(b, 2.5, { fly: true });
      gap(b, 2.8); ground(b, 3.5, 0.6); gap(b, 2.6); ground(b, 3.5, 0.8); crate(b, 1.75, 'wings');
      moving(b, 7); ground(b, 5, 0, { ice: true }); stairs(b, 2); ground(b, 7);
      const x2 = b.x;
      gap(b, 3, -2.55); ground(b, 7); enemy(b, 3.5, { hop: true });
      gap(b, 3, -2.55); ground(b, 7); crate(b, 3.5, 'star');
      gap(b, 3, -1.7); ground(b, 12); enemy(b, 7); enemy(b, 3.5);
      return { checkpoint, water: { x1, x2, from: -4, to: 7, speed: 0.36 } };
    },
  },
  {
    kind: 'geladeira', name: 'O Congelador', subtitle: 'Gelo e ventania', ripeRate: 0.4, ripe: 90,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5);
      const w1 = b.x;
      gap(b, 2.8); ground(b, 9, 0, { ice: true }); enemy(b, 4);
      gap(b, 3); ground(b, 7); crate(b, 3.5, 'casca'); shelf(b, -3.5, 2.4, 3.4);
      gap(b, 2.6); ground(b, 10, 0, { ice: true }); enemy(b, 5, { hop: true });
      const w2 = b.x;
      stairs(b, 2); ground(b, 7);
      const checkpoint = mark(b, 5);
      door(b, 2);
      moving(b, 8); ground(b, 6, 0, { ice: true });
      const w3 = b.x;
      gap(b, 2.8); ground(b, 7, 0, { ice: true }); enemy(b, 3.5);
      stairs(b, 2, false, { ice: true }); ground(b, 8); peel(b, 5);
      gap(b, 3); ground(b, 8, 0, { ice: true }); enemy(b, 4, { fly: true });
      const w4 = b.x;
      gap(b, 2.8); ground(b, 13); enemy(b, 8); enemy(b, 4);
      return { checkpoint, wind: [{ x1: w1, x2: w2, force: -1.8, period: 4.5 }, { x1: w3, x2: w4, force: 2.2, period: 4 }] };
    },
  },
  {
    kind: 'frigideira', name: 'A Churrasqueira', subtitle: 'Chapa quente e esteira', ripe: 110,
    build: (b) => {
      const hot = (offset: number): SolidOpts => ({ hot: { period: 3.6, on: 1.2, offset } });
      ground(b, 9); enemy(b, 3.5);
      ground(b, 3.4, 0, hot(0)); ground(b, 6, 0, { belt: -1.6 }); crate(b, 3, 'casca');
      ground(b, 3.4, 0, hot(1.2)); ground(b, 5); enemy(b, 2.5, { patrol: 1.2 });
      gap(b, 3); ground(b, 6, 0, { belt: 2 }); gap(b, 2.6); ground(b, 3, 0, hot(0.6)); gap(b, 2.4); ground(b, 8); peel(b, 4);
      const checkpoint = mark(b, 5);
      door(b, 2);
      stairs(b, 3); ground(b, 6, 0, { belt: -2 }); enemy(b, 3);
      moving(b, 8); ground(b, 5); ground(b, 3.4, 0, hot(1.8)); ground(b, 5); crate(b, 2.5, 'star');
      gap(b, 3, -2.55); ground(b, 6); spring(b, 3); shelf(b, 1.5, 4.6, 4);
      ground(b, 3.4, 0, hot(0)); ground(b, 4); ground(b, 3.4, 0, hot(1.2)); ground(b, 13); enemy(b, 7); enemy(b, 3.5, { hop: true });
      return { checkpoint };
    },
  },
  {
    kind: 'varal', name: 'Temporal no Varal', subtitle: 'Vento forte dos dois lados', ripe: 110,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5, { fly: true });
      const w1 = b.x;
      gap(b, 2.8); ground(b, 4.5); gap(b, 3); ground(b, 4.5); crate(b, 2, 'wings');
      gap(b, 2.6); ground(b, 6); enemy(b, 3);
      const w2 = b.x;
      moving(b, 8); ground(b, 6); peel(b, 3);
      const checkpoint = mark(b, 4);
      door(b, 1.8);
      const w3 = b.x;
      stairs(b, 3); ground(b, 5); moving(b, 7, 'y'); ground(b, 5); crate(b, 2.5, 'casca');
      gap(b, 3.4, -2.55); ground(b, 6); enemy(b, 3, { fly: true });
      shelf(b, 1.8, 1.5, 2.4); shelf(b, 5.4, 2.4, 2.4); gap(b, 7.4, 0, false); ground(b, 6);
      const w4 = b.x;
      gap(b, 3); ground(b, 14); enemy(b, 9); enemy(b, 4, { fly: true });
      return { checkpoint, wind: [{ x1: w1, x2: w2, force: -2.6, period: 4.2 }, { x1: w3, x2: w4, force: 2.8, period: 3.8 }] };
    },
  },
  {
    kind: 'liquidificador', name: 'Turbo no Liquidificador', subtitle: 'Fuga no gelo', ripe: 100,
    build: (b) => {
      ground(b, 16); crate(b, 5, 'shield');
      gap(b, 2.6); ground(b, 10, 0, { ice: true }); enemy(b, 4, { patrol: 1.2 });
      gap(b, 3); ground(b, 9); peel(b, 5); crate(b, 2, 'casca');
      stairs(b, 2); ground(b, 9, 0, { ice: true }); enemy(b, 4);
      gap(b, 3.2, -1.7); ground(b, 10); spring(b, 5); shelf(b, -2, 4.6, 4);
      const checkpoint = mark(b, 3);
      gap(b, 3.4); ground(b, 8, 0, { belt: 2.4 }); stairs(b, 3); ground(b, 7);
      gap(b, 3, -2.55); ground(b, 10, 0, { ice: true }); crate(b, 6, 'star'); enemy(b, 3);
      moving(b, 7); ground(b, 9); peel(b, 4);
      gap(b, 3.4); ground(b, 16);
      return { checkpoint, chaser: { startX: 5, speed: 4.05 } };
    },
  },
  {
    kind: 'mercado', name: 'A Esteira Maluca', subtitle: 'Para lá e para cá', ripe: 110,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5);
      ground(b, 7, 0, { belt: 3 }); ground(b, 7, 0, { belt: -3 }); enemy(b, 3.5); crate(b, 5, 'casca');
      gap(b, 3); ground(b, 6, 0, { belt: -2.4 }); gap(b, 2.8); ground(b, 8, 0, { belt: 2.8 }); enemy(b, 4, { hop: true });
      stairs(b, 3, true, { belt: -1.6 }); ground(b, 7);
      const checkpoint = mark(b, 3.5);
      door(b, 1.6);
      moving(b, 8); ground(b, 6, 0, { belt: 3 }); peel(b, 3);
      moving(b, 7, 'y'); ground(b, 6, 0, { belt: -3 }); crate(b, 3, 'magnet');
      gap(b, 3.2); ground(b, 7); stairs(b, 3, false, { belt: 2 }); ground(b, 13); enemy(b, 8); enemy(b, 4, { fly: true });
      return { checkpoint };
    },
  },
  {
    kind: 'fruteira', name: 'A Torre de Frutas', subtitle: 'Suba até o topo', ripe: 130,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5);
      stairs(b, 4); ground(b, 7); enemy(b, 3.5, { patrol: 1.5 }); crate(b, 5, 'casca');
      spring(b, 1.5); shelf(b, 1.8, 4.6, 3.6); gap(b, 3.4); ground(b, 6);
      stairs(b, 3); ground(b, 7); peel(b, 4);
      const checkpoint = mark(b, 3);
      door(b, 5);
      moving(b, 7, 'y'); ground(b, 5, 1.4); enemy(b, 2.5, { fly: true });
      moving(b, 8); ground(b, 6); crate(b, 3, 'wings');
      stairs(b, 3); ground(b, 7); enemy(b, 3.5, { hop: true });
      gap(b, 3.4, -2.55); ground(b, 6); gap(b, 3.2, -2.55); ground(b, 6);
      gap(b, 3, -2.55); ground(b, 14); enemy(b, 9); enemy(b, 4);
      return { checkpoint };
    },
  },
  {
    kind: 'lixeira', name: 'O Lixão', subtitle: 'O rei podre voltou maior', ripe: 130,
    build: (b) => {
      ground(b, 9); enemy(b, 3.5, { fly: true }); crate(b, 6, 'casca');
      gap(b, 3.2); ground(b, 8); enemy(b, 4, { hp: 2 });
      stairs(b, 3); ground(b, 6); peel(b, 3);
      moving(b, 8); ground(b, 7); enemy(b, 3.5, { hop: true });
      gap(b, 3.4, -2.55); ground(b, 9); enemy(b, 5); crate(b, 3, 'star');
      const checkpoint = mark(b, 2);
      door(b, 7);
      gap(b, 3.4); ground(b, 7); shelf(b, -3.5, 2.4, 3); moving(b, 7, 'y'); ground(b, 7); enemy(b, 3.5, { fly: true });
      gap(b, 3); ground(b, 6); crate(b, 3, 'casca');
      ground(b, 20); crate(b, 17, 'casca'); peel(b, 13);
      return { checkpoint, boss: { x: b.x - 7, y: b.y, hp: 8, scale: 2.4, kind: 12 } };
    },
  },
  {
    kind: 'fabrica', name: 'A Fábrica à Noite', subtitle: 'A última fuga', ripe: 130,
    build: (b) => {
      ground(b, 10); enemy(b, 3.5);
      gap(b, 3); ground(b, 7, 0, { belt: -2.2 }); gap(b, 2.8); ground(b, 7, 0, { ice: true }); enemy(b, 3.5);
      stairs(b, 3); ground(b, 7); enemy(b, 3.5, { fly: true }); crate(b, 5, 'casca');
      gap(b, 3.4, -2.55); ground(b, 10); spring(b, 5); shelf(b, -2, 4.6, 4); peel(b, 8);
      const checkpoint = mark(b, 2.5);
      gap(b, 3); ground(b, 8); crate(b, 4, 'shield');
      gap(b, 3.4); ground(b, 6, 0, { belt: 2.4 }); stairs(b, 2); ground(b, 6, 0, { ice: true });
      moving(b, 8); ground(b, 7); peel(b, 3.5); crate(b, 2, 'casca');
      gap(b, 3, -1.7); ground(b, 9); enemy(b, 4, { patrol: 1.2 });
      gap(b, 3.6); ground(b, 6); crate(b, 3, 'wings'); stairs(b, 3); ground(b, 8); crate(b, 4, 'star');
      gap(b, 3.4, -2.55); ground(b, 7, 0, { belt: -1.6 }); gap(b, 3); ground(b, 18);
      return { checkpoint, chaser: { startX: checkpoint.x, speed: 4.2 }, partner: true };
    },
  },
];

export const LEVELS = SPECS.map((s) => ({ name: s.name, subtitle: s.subtitle, kind: s.kind }));

function makeBuilder(level: number): Builder {
  const b: Builder = { solids: [], coins: [], enemies: [], crates: [], springs: [], peels: [], doors: [], tips: [], x: -6, y: 0, level, n: 0 };
  ground(b, 12); // área inicial segura
  coinLine(b, 0.5, 0.9, 4);
  return b;
}

function base(b: Builder) {
  return {
    solids: b.solids, coins: b.coins, enemies: b.enemies, crates: b.crates, springs: b.springs,
    peels: b.peels, doors: b.doors, tips: b.tips, start: { x: 0, y: 0 }, length: b.x + 4, killY: -7,
  };
}

export function buildCourse(level: number): Course {
  level = Number.isFinite(level) ? Math.max(1, Math.min(SPECS.length, Math.round(level))) : 1;
  const spec = SPECS[level - 1];
  const b = makeBuilder(level);
  const extra = spec.build(b);
  return {
    ...base(b), level, kind: spec.kind, name: spec.name, subtitle: spec.subtitle,
    goal: { x: b.x - 2.2, y: b.y },
    ripeSeconds: spec.ripe ?? 80, ripeRate: spec.ripeRate ?? 1, gravity: 1,
    throws: level >= 2 && !extra.boss, hasPineapple: true,
    ...extra,
  };
}

/** Bônus lunar: gravidade baixa, sem bichos; o foguete leva de volta. */
export function buildMoonCourse(level: number): Course {
  const b = makeBuilder(level);
  ground(b, 10); gap(b, 4); ground(b, 9);
  shelf(b, -4.5, 2.6, 4);
  gap(b, 4.4); ground(b, 10);
  stairs(b, 2); ground(b, 12);
  return {
    ...base(b), level: 0, kind: 'lua', name: 'A Lua', subtitle: 'Colete as bananas e volte de foguete',
    goal: { x: b.x - 2.2, y: b.y }, checkpoint: { x: 0, y: 0 },
    ripeSeconds: 999, ripeRate: 0, gravity: 0.42, throws: false, hasPineapple: false,
  };
}

/** Despensa escondida atrás da porta: curta, cheia de bananas e um poder. */
export function buildPantryCourse(level: number): Course {
  const b = makeBuilder(level);
  ground(b, 8); crate(b, 4, 'star');
  shelf(b, -4, 2.2, 4);
  stairs(b, 2); ground(b, 7); crate(b, 3.5, 'casca');
  shelf(b, -3.5, 2.4, 3.6);
  gap(b, 3); ground(b, 10); peel(b, 7);
  coinLine(b, b.x - 8, b.y + 1, 7);
  return {
    ...base(b), level: -level, kind: 'despensa', name: 'A Despensa', subtitle: 'Saia pela porta',
    goal: { x: b.x - 2.2, y: b.y }, doors: [{ x: b.x - 2.2, y: b.y }], checkpoint: { x: 0, y: 0 },
    ripeSeconds: 999, ripeRate: 0, gravity: 1, throws: false, hasPineapple: false,
  };
}

/** Número pseudoaleatório a partir de um texto: a mesma data monta a mesma cozinha. */
function seeded(text: string): () => number {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAILY_KINDS: { kind: WorldKind; floor: SolidOpts }[] = [
  { kind: 'fruteira', floor: {} },
  { kind: 'feira', floor: {} },
  { kind: 'geladeira', floor: { ice: true } },
  { kind: 'mercado', floor: { belt: -1.2 } },
  { kind: 'lixeira', floor: {} },
];

/** Cozinha do dia: trechos sorteados pela data, todos com medidas seguras. */
export function buildDailyCourse(date: string): Course {
  const rand = seeded(date);
  const pick = (a: number, b: number) => a + rand() * (b - a);
  const theme = DAILY_KINDS[Math.floor(rand() * DAILY_KINDS.length)];
  const b = makeBuilder(1 + Math.floor(rand() * 10));
  const floor = (w: number, dy = 0) => ground(b, w, dy, theme.floor);
  const pieces: (() => void)[] = [
    () => { floor(pick(6, 8)); enemy(b, 3); },
    () => { gap(b, pick(2.4, 3.2)); floor(pick(5, 7)); },
    () => { stairs(b, 2); floor(4); enemy(b, 2, { patrol: 1 }); stairs(b, 2, false); floor(3); },
    () => { floor(8); shelf(b, -4, 2.4, 3.6); crate(b, 4, rand() < 0.5 ? 'casca' : 'magnet', 4.4); },
    () => { floor(7); spring(b, 3.5); shelf(b, -1.5, 4.2, 3); },
    () => { gap(b, pick(3, 3.5)); floor(6); enemy(b, 2.5, { fly: true }); },
    () => { moving(b, 5.4); floor(5); },
    () => { floor(9); enemy(b, 6, { hop: true }); enemy(b, 2); peel(b, 4.5); },
  ];
  // Embaralha e monta nove trechos: nenhum dia repete a ordem do outro.
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  let checkpoint: Point = { x: 0, y: 0 };
  for (let i = 0; i < 9; i++) {
    pieces[i % pieces.length]();
    if (i === 4) { floor(6); checkpoint = mark(b, 3); }
  }
  floor(10);
  return {
    ...base(b), level: 99, kind: theme.kind, name: 'Desafio do dia', subtitle: 'A mesma cozinha para todo mundo hoje',
    goal: { x: b.x - 2.2, y: b.y }, checkpoint,
    ripeSeconds: 100, ripeRate: 1, gravity: 1, throws: false, hasPineapple: true,
  };
}
