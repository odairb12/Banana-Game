// Robô lunar + modo plataforma lateral (esquerda → direita, estilo Mario).
// Lógica pura, sem Three.js/React: testável isolada.
import type { Box3D } from './logic';

export type GameMode = 'plataforma' | 'livre';
export type RpsChoice = 'pedra' | 'papel' | 'tesoura';
export type RpsOutcome = 'vitoria' | 'derrota' | 'empate';

export const RPS_CHOICES: { id: RpsChoice; emoji: string; label: string }[] = [
  { id: 'pedra', emoji: '✊', label: 'Pedra' },
  { id: 'papel', emoji: '✋', label: 'Papel' },
  { id: 'tesoura', emoji: '✌️', label: 'Tesoura' },
];

const BEATS: Record<RpsChoice, RpsChoice> = {
  pedra: 'tesoura',
  papel: 'pedra',
  tesoura: 'papel',
};

export function rpsOutcome(player: RpsChoice, robot: RpsChoice): RpsOutcome {
  if (player === robot) return 'empate';
  return BEATS[player] === robot ? 'vitoria' : 'derrota';
}

/** Escolha do robô a partir de um número em [0,1) — determinística p/ teste. */
export function robotChoiceFor(roll: number): RpsChoice {
  const r = ((roll % 1) + 1) % 1;
  return RPS_CHOICES[Math.floor(r * 3)].id;
}

export function rpsLine(outcome: RpsOutcome, player: RpsChoice, robot: RpsChoice): string {
  const p = RPS_CHOICES.find((c) => c.id === player)!;
  const r = RPS_CHOICES.find((c) => c.id === robot)!;
  if (outcome === 'empate') return `${p.emoji} contra ${r.emoji} — empate! Minha CPU também pensou nisso.`;
  if (outcome === 'vitoria') return `${p.emoji} vence ${r.emoji}! Você ganhou 250 pontos lunares! 🌙`;
  return `${r.emoji} vence ${p.emoji}. Eu venci essa, banana. Tenta de novo!`;
}

/** Fases em que o robô aparece esperando conversa. */
export const ROBOT_LEVELS = [2, 4, 7, 9];
export function robotInLevel(level: number): boolean {
  return ROBOT_LEVELS.includes(level);
}

export const ROBOT_NAME = 'Robô B.O.L.A. (Banana Orbital Lunar Amigável)';

export const ROBOT_DIALOGUE: { ask: string; answer: string }[] = [
  {
    ask: 'Quem é você?',
    answer: 'Sou o B.O.L.A.! Vim da Lua procurar a banana mais corajosa da selva. Acho que achei. 🤖🍌',
  },
  {
    ask: 'O que você faz aqui?',
    answer: 'Coleto bananas lunares, conserto foguetes e desafio heróis para pedra, papel e tesoura. É meu esporte oficial.',
  },
  {
    ask: 'Como chego ao fim da fase?',
    answer: 'Sempre para a direita, como nos clássicos! Pule nas plataformas, pise nos monstros híbridos e alcance a bandeira com o abacaxi. 🏁',
  },
];

export const ROBOT_GREETING =
  'Bip bip! Olá, banana! Quer conversar, voar comigo até a Lua e jogar pedra, papel e tesoura? 🚀🌙';

/**
 * Modo plataforma: achata o mundo numa pista lateral única (Z = 0),
 * para avançar da esquerda para a direita pulando entre plataformas.
 */
export function sideBoxes(boxes: Box3D[]): Box3D[] {
  return boxes.map((b) => ({ ...b, cz: 0, d: 2.4 }));
}

/** Progresso 0..1 do início (x=-8.6) até a bandeira (x=9.3). */
export function sideProgress(playerX: number): number {
  return Math.max(0, Math.min(1, (playerX + 8.6) / 17.9));
}

export const FLAG_X = 9.3;
export const ROBOT_X = -3.5;

/**
 * Superfície lunar jogável: chão amplo + plataformas flutuantes de pedra.
 * O visual (moonScene.ts) é construído exatamente sobre estas caixas.
 */
export const MOON_BOXES: Box3D[] = [
  { cx: 0, top: 0, cz: 0, w: 22, d: 7, h: 1 },
  { cx: -6, top: 1.6, cz: 0, w: 3.4, d: 3, h: 0.7 },
  { cx: -1.5, top: 2.8, cz: 0, w: 3, d: 3, h: 0.7 },
  { cx: 3, top: 1.7, cz: 0, w: 3.4, d: 3, h: 0.7 },
  { cx: 7, top: 3, cz: 0, w: 3, d: 3, h: 0.7 },
];

/** Gravidade lunar: pulo alto e flutuante, andar mais leve. */
export const MOON_PHYSICS = { gravity: -11, jumpSpeed: 9.5, moveSpeed: 5.6, boundsX: 10.4, boundsZ: 3.1 };

export const MOON_SPAWN = { x: -8.6, y: 0, z: 0 };
export const MOON_ROBOT_POS = { x: 5.4, y: 0, z: 0 };

/** Bananas lunares coletáveis espalhadas pela cena (+100 cada). */
export const MOON_PICKUPS: { x: number; y: number; z: number }[] = [
  { x: -6, y: 2.35, z: 0 },
  { x: -1.5, y: 3.55, z: 0 },
  { x: 3, y: 2.45, z: 0 },
  { x: 7, y: 3.75, z: 0 },
  { x: -3.8, y: 0.75, z: 1.6 },
  { x: 0.8, y: 0.75, z: -1.6 },
  { x: 4.9, y: 0.75, z: 1.7 },
  { x: 9.2, y: 0.75, z: -1.2 },
];
