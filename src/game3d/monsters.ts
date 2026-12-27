// Monstros híbridos do Banana Chase 3D — catálogo e escalação puros
// (sem Three.js), testáveis isolados. Pedido do Odair: pegar diversos
// animais e mesclar o corpo de um com a cabeça de outro; a banana mata
// os monstros (tiro ou pisada). Chefões: jacaré-leão gigante (fase 5),
// aranha-morcego da caverna (fase 8) e gorila com cabeça de abacaxi
// podre (fase 10, batalha final).

export type BodyKind =
  | 'lagartixa' | 'aranha' | 'larva' | 'mosca' | 'mosquito' | 'jacare'
  | 'sapo' | 'cobra' | 'morcego' | 'macaco' | 'onca' | 'escorpiao' | 'gorila';
export type HeadKind =
  | 'mosca' | 'mosquito' | 'aranha' | 'lagartixa' | 'larva' | 'leao'
  | 'coruja' | 'macaco' | 'sapo' | 'cobra' | 'morcego' | 'abacaxi-podre';

export type MoveKind = 'patrol' | 'dart' | 'crawl' | 'fly' | 'chase-fly' | 'hang' | 'hop' | 'slither' | 'boss-chase' | 'boss-fly';

export interface MonsterInfo {
  id: string;
  name: string;
  emoji: string;
  body: BodyKind;
  head: HeadKind;
  bodyColor: string;
  headColor: string;
  accent: string;
  fromLevel: number;
  hp: number;
  score: number;
  scale: number;
  centerY: number;
  radius: number;
  spawnLift: number;
  speed: number;
  move: MoveKind;
  boss?: boolean;
  behavior: string;
}

const M = (m: MonsterInfo): MonsterInfo => m;

export const MONSTERS: MonsterInfo[] = [
  M({ id: 'lagartixa-mosca', name: 'Lagartixa-Mosca', emoji: '🦎', body: 'lagartixa', head: 'mosca', bodyColor: '#65a30d', headColor: '#dc2626', accent: '#a3e635', fromLevel: 1, hp: 1, score: 250, scale: 1, centerY: 0.4, radius: 0.85, spawnLift: 0, speed: 2.4, move: 'dart', behavior: 'corre em disparadas curtas e para de repente' }),
  M({ id: 'larva-aranha', name: 'Larva-Aranha', emoji: '🐛', body: 'larva', head: 'aranha', bodyColor: '#f59e0b', headColor: '#1f2937', accent: '#fde68a', fromLevel: 1, hp: 2, score: 350, scale: 1, centerY: 0.45, radius: 0.9, spawnLift: 0, speed: 0.9, move: 'crawl', behavior: 'se arrasta em ondinhas; aguenta dois tiros' }),
  M({ id: 'mosca-lagartixa', name: 'Mosca-Lagartixa', emoji: '🪰', body: 'mosca', head: 'lagartixa', bodyColor: '#374151', headColor: '#65a30d', accent: '#93c5fd', fromLevel: 2, hp: 1, score: 300, scale: 1, centerY: 0, radius: 0.75, spawnLift: 1.8, speed: 2.2, move: 'fly', behavior: 'voa em círculos malucos' }),
  M({ id: 'sapo-coruja', name: 'Sapo-Coruja', emoji: '🦉', body: 'sapo', head: 'coruja', bodyColor: '#16a34a', headColor: '#92400e', accent: '#fde68a', fromLevel: 2, hp: 2, score: 400, scale: 1, centerY: 0.55, radius: 0.9, spawnLift: 0, speed: 1.6, move: 'hop', behavior: 'pula de um lado para o outro girando a cabeça' }),
  M({ id: 'mosquito-larva', name: 'Mosquito-Larva', emoji: '🦟', body: 'mosquito', head: 'larva', bodyColor: '#6b7280', headColor: '#f59e0b', accent: '#e5e7eb', fromLevel: 3, hp: 1, score: 400, scale: 1, centerY: 0, radius: 0.75, spawnLift: 1.6, speed: 2.0, move: 'chase-fly', behavior: 'fareja a banana e voa atrás do jogador' }),
  M({ id: 'cobra-macaco', name: 'Cobra-Macaco', emoji: '🐍', body: 'cobra', head: 'macaco', bodyColor: '#15803d', headColor: '#92400e', accent: '#facc15', fromLevel: 3, hp: 2, score: 450, scale: 1, centerY: 0.5, radius: 0.95, spawnLift: 0, speed: 1.7, move: 'slither', behavior: 'desliza em S gritando igual macaco' }),
  M({ id: 'aranha-mosquito', name: 'Aranha-Mosquito', emoji: '🕷️', body: 'aranha', head: 'mosquito', bodyColor: '#1f2937', headColor: '#6b7280', accent: '#a855f7', fromLevel: 4, hp: 2, score: 500, scale: 1.05, centerY: 0, radius: 0.95, spawnLift: 2.7, speed: 1.4, move: 'hang', behavior: 'desce e sobe pendurada no fio' }),
  M({ id: 'morcego-sapo', name: 'Morcego-Sapo', emoji: '🦇', body: 'morcego', head: 'sapo', bodyColor: '#4c1d95', headColor: '#16a34a', accent: '#c084fc', fromLevel: 4, hp: 1, score: 450, scale: 1, centerY: 0, radius: 0.8, spawnLift: 2.2, speed: 2.4, move: 'fly', behavior: 'voa mergulhando e coaxando' }),
  M({ id: 'macaco-cobra', name: 'Macaco-Cobra', emoji: '🐒', body: 'macaco', head: 'cobra', bodyColor: '#92400e', headColor: '#15803d', accent: '#f5d0a9', fromLevel: 5, hp: 2, score: 550, scale: 1, centerY: 0.9, radius: 0.9, spawnLift: 0, speed: 1.9, move: 'patrol', behavior: 'patrulha chiando com língua de cobra' }),
  M({ id: 'onca-aranha', name: 'Onça-Aranha', emoji: '🐆', body: 'onca', head: 'aranha', bodyColor: '#f59e0b', headColor: '#1f2937', accent: '#111827', fromLevel: 6, hp: 3, score: 700, scale: 1.1, centerY: 0.7, radius: 1.0, spawnLift: 0, speed: 2.5, move: 'patrol', behavior: 'rápida e com oito olhos; aguenta três tiros' }),
  M({ id: 'escorpiao-leao', name: 'Escorpião-Leão', emoji: '🦂', body: 'escorpiao', head: 'leao', bodyColor: '#7c2d12', headColor: '#d97706', accent: '#facc15', fromLevel: 7, hp: 3, score: 800, scale: 1.1, centerY: 0.6, radius: 1.0, spawnLift: 0, speed: 1.8, move: 'patrol', behavior: 'ruge e levanta o ferrão' }),
  M({ id: 'jacare-leao', name: 'Jacaré-Leão', emoji: '🐊', body: 'jacare', head: 'leao', bodyColor: '#166534', headColor: '#d97706', accent: '#facc15', fromLevel: 6, hp: 3, score: 900, scale: 1.25, centerY: 0.55, radius: 1.15, spawnLift: 0, speed: 1.9, move: 'patrol', behavior: 'o híbrido original do Odair, em tamanho normal' }),
];

export const BOSSES: MonsterInfo[] = [
  M({ id: 'chefao-jacare-leao', name: 'Jacaré-Leão Gigante', emoji: '🦁', body: 'jacare', head: 'leao', bodyColor: '#14532d', headColor: '#b45309', accent: '#facc15', fromLevel: 5, hp: 10, score: 2500, scale: 2.3, centerY: 0.55, radius: 2.4, spawnLift: 0, speed: 1.8, move: 'boss-chase', boss: true, behavior: 'chefão da fase 5: persegue rugindo' }),
  M({ id: 'chefao-aranha-morcego', name: 'Aranha-Morcego da Caverna', emoji: '🕸️', body: 'aranha', head: 'morcego', bodyColor: '#1f2937', headColor: '#6d28d9', accent: '#e879f9', fromLevel: 8, hp: 12, score: 3500, scale: 2.1, centerY: 0, radius: 1.8, spawnLift: 3.0, speed: 1.7, move: 'boss-fly', boss: true, behavior: 'chefão da fase 8: voa atrás da banana na caverna' }),
  M({ id: 'chefao-gorila-abacaxi', name: 'Gorila Abacaxi Podre', emoji: '🍍', body: 'gorila', head: 'abacaxi-podre', bodyColor: '#27272a', headColor: '#65a30d', accent: '#a16207', fromLevel: 10, hp: 15, score: 5000, scale: 2.15, centerY: 1.2, radius: 2.0, spawnLift: 0, speed: 1.7, move: 'boss-chase', boss: true, behavior: 'batalha final: o Gorilla King virou abacaxi podre' }),
];

export function bossForLevel(level: number): MonsterInfo | undefined {
  return BOSSES.find((b) => b.fromLevel === level);
}

export function monsterById(id: string): MonsterInfo {
  return [...MONSTERS, ...BOSSES].find((m) => m.id === id) ?? MONSTERS[0];
}

export function rosterForLevel(level: number, count: number): MonsterInfo[] {
  const boss = bossForLevel(level);
  if (level >= 10) return boss ? [boss] : [];
  const unlocked = MONSTERS.filter((m) => level >= m.fromLevel);
  const roster: MonsterInfo[] = [];
  const slots = Math.max(0, count - (boss ? 1 : 0));
  for (let i = 0; i < slots; i++) roster.push(unlocked[(i + level) % unlocked.length]);
  if (boss) roster.push(boss);
  return roster;
}
