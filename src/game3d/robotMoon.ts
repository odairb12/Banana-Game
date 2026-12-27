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
