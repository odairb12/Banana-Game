// Skins de combate do Banana Chase 3D — catálogo puro, sem Three.js.
// Cada skin muda o herói inteiro: corpo, membros, tênis, acessório,
// projétil, rastro e aura. Desbloqueio por progresso salvo no aparelho
// (bananas acumuladas, fase alcançada, vitória) — sem moeda paga.

export type Rarity = 'comum' | 'rara' | 'épica' | 'lendária';
export type Accessory = 'none' | 'bandana' | 'helmet' | 'pirate' | 'visor' | 'mohawk' | 'hood' | 'crown';
export type ShotShape = 'orb' | 'shuriken' | 'spike' | 'star';

export interface SkinColors {
  body: string; limb: string; shoe: string; accent: string;
  shot: string; shotGlow: string; trail: string; aura: string;
}
export interface UnlockRule { kind: 'free' | 'bananas' | 'level' | 'win'; amount: number; label: string }
export interface CombatSkin {
  id: string; name: string; emoji: string; rarity: Rarity; tagline: string;
  accessory: Accessory; shotShape: ShotShape; colors: SkinColors; unlock: UnlockRule;
}
export interface SkinProgress { totalBananas: number; bestLevel: number; wins: number }

export const EMPTY_PROGRESS: SkinProgress = { totalBananas: 0, bestLevel: 1, wins: 0 };

export const SKINS: CombatSkin[] = [
  {
    id: 'classica', name: 'Banana Clássica', emoji: '🍌', rarity: 'comum',
    tagline: 'A original da selva, tênis vermelho e coragem.',
    accessory: 'none', shotShape: 'orb',
    colors: { body: '#facc15', limb: '#eab308', shoe: '#dc2626', accent: '#65a30d', shot: '#fb923c', shotGlow: '#ea580c', trail: '#facc15', aura: '#facc15' },
    unlock: { kind: 'free', amount: 0, label: 'Liberada' },
  },
  {
    id: 'ninja', name: 'Ninja da Sombra', emoji: '🥷', rarity: 'rara',
    tagline: 'Bandana ao vento e shuriken de casca afiada.',
    accessory: 'bandana', shotShape: 'shuriken',
    colors: { body: '#292524', limb: '#1c1917', shoe: '#dc2626', accent: '#dc2626', shot: '#e7e5e4', shotGlow: '#dc2626', trail: '#a8a29e', aura: '#dc2626' },
    unlock: { kind: 'bananas', amount: 25, label: 'Colete 25 bananas no total' },
  },
  {
    id: 'soldado', name: 'Soldado da Selva', emoji: '🪖', rarity: 'rara',
    tagline: 'Capacete camuflado, pronto para a mata fechada.',
    accessory: 'helmet', shotShape: 'spike',
    colors: { body: '#84cc16', limb: '#4d7c0f', shoe: '#3f3f46', accent: '#365314', shot: '#a3e635', shotGlow: '#65a30d', trail: '#84cc16', aura: '#65a30d' },
    unlock: { kind: 'level', amount: 4, label: 'Alcance a fase 4' },
  },
  {
    id: 'pirata', name: 'Capitã Casca', emoji: '🏴‍☠️', rarity: 'épica',
    tagline: 'Chapéu de pirata e tiro de estrela do mar.',
    accessory: 'pirate', shotShape: 'star',
    colors: { body: '#f59e0b', limb: '#b45309', shoe: '#111827', accent: '#7c2d12', shot: '#38bdf8', shotGlow: '#0284c7', trail: '#38bdf8', aura: '#f59e0b' },
    unlock: { kind: 'bananas', amount: 60, label: 'Colete 60 bananas no total' },
  },
  {
    id: 'robo', name: 'Robô Neon', emoji: '🤖', rarity: 'épica',
    tagline: 'Visor ciano, plasma no tiro e rastro elétrico.',
    accessory: 'visor', shotShape: 'orb',
    colors: { body: '#94a3b8', limb: '#64748b', shoe: '#22d3ee', accent: '#22d3ee', shot: '#22d3ee', shotGlow: '#0891b2', trail: '#22d3ee', aura: '#22d3ee' },
    unlock: { kind: 'level', amount: 7, label: 'Alcance a fase 7' },
  },
  {
    id: 'fogo', name: 'Fúria Ígnea', emoji: '🔥', rarity: 'épica',
    tagline: 'Moicano de chamas e projétil incandescente.',
    accessory: 'mohawk', shotShape: 'spike',
    colors: { body: '#f97316', limb: '#c2410c', shoe: '#7f1d1d', accent: '#ef4444', shot: '#fbbf24', shotGlow: '#dc2626', trail: '#f97316', aura: '#ef4444' },
    unlock: { kind: 'bananas', amount: 110, label: 'Colete 110 bananas no total' },
  },
  {
    id: 'fantasma', name: 'Fantasma Macabro', emoji: '👻', rarity: 'lendária',
    tagline: 'Capuz roxo da floresta macabra, aura espectral.',
    accessory: 'hood', shotShape: 'star',
    colors: { body: '#c4b5fd', limb: '#8b5cf6', shoe: '#4c1d95', accent: '#a78bfa', shot: '#a78bfa', shotGlow: '#7c3aed', trail: '#c4b5fd', aura: '#8b5cf6' },
    unlock: { kind: 'bananas', amount: 180, label: 'Colete 180 bananas no total' },
  },
  {
    id: 'rei', name: 'Rei Banana', emoji: '👑', rarity: 'lendária',
    tagline: 'Coroa de ouro de quem derrubou o Gorilla King.',
    accessory: 'crown', shotShape: 'star',
    colors: { body: '#fde047', limb: '#facc15', shoe: '#7c2d12', accent: '#b45309', shot: '#fde047', shotGlow: '#d97706', trail: '#facc15', aura: '#f59e0b' },
    unlock: { kind: 'win', amount: 1, label: 'Derrote o Gorilla King' },
  },
];

export const RARITY_COLOR: Record<Rarity, string> = {
  comum: '#a8a29e', rara: '#38bdf8', 'épica': '#c084fc', 'lendária': '#facc15',
};

export function skinById(id: string | null | undefined): CombatSkin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export function isUnlocked(skin: CombatSkin, progress: SkinProgress): boolean {
  // Sanitiza antes de comparar: progresso corrompido com Infinity
  // desbloqueava tudo; NaN virava comparação sempre falsa.
  const p = sanitizeProgress(progress);
  switch (skin.unlock.kind) {
    case 'free': return true;
    case 'bananas': return p.totalBananas >= skin.unlock.amount;
    case 'level': return p.bestLevel >= skin.unlock.amount;
    case 'win': return p.wins >= skin.unlock.amount;
  }
}

export function unlockedSkins(progress: SkinProgress): CombatSkin[] {
  return SKINS.filter((s) => isUnlocked(s, progress));
}

/** Skins que um novo progresso acabou de liberar (para o aviso na tela). */
export function newlyUnlocked(before: SkinProgress, after: SkinProgress): CombatSkin[] {
  return SKINS.filter((s) => !isUnlocked(s, before) && isUnlocked(s, after));
}

// Teto são para contadores: acima disso é save corrompido/adulterado,
// não jogo real (e Infinity/1e308 desbloqueava o catálogo inteiro).
const MAX_COUNT = 1_000_000;

function saneCount(value: unknown, fallback: number, min: number, max: number): number {
  // Só número finito de verdade: NaN, ±Infinity, string, null, objeto
  // e afins caem no fallback em vez de envenenar o progresso.
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

/**
 * Progresso sempre são, venha de onde vier (localStorage corrompido,
 * outra aba, patch parcial): inteiros, sem NaN/Infinity, fase 1..10,
 * contadores não-negativos e com teto.
 */
export function sanitizeProgress(input: unknown): SkinProgress {
  const raw = (input && typeof input === 'object' && !Array.isArray(input))
    ? input as Partial<Record<keyof SkinProgress, unknown>>
    : {};
  return {
    totalBananas: saneCount(raw.totalBananas, 0, 0, MAX_COUNT),
    bestLevel: saneCount(raw.bestLevel, 1, 1, 10),
    wins: saneCount(raw.wins, 0, 0, MAX_COUNT),
  };
}

/** Merge monotônico: nunca regride, dos dois lados sanitizados. */
export function mergeProgress(a: SkinProgress, b: Partial<SkinProgress>): SkinProgress {
  const x = sanitizeProgress(a);
  const y = sanitizeProgress(b);
  return {
    totalBananas: Math.max(x.totalBananas, y.totalBananas),
    bestLevel: Math.max(x.bestLevel, y.bestLevel),
    wins: Math.max(x.wins, y.wins),
  };
}

const PROGRESS_KEY = 'banana-chase-3d-progress';
const SKIN_KEY = 'banana-chase-3d-skin';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
function defaultStorage(): StorageLike | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function loadProgress(storage: StorageLike | null = defaultStorage()): SkinProgress {
  if (!storage) return { ...EMPTY_PROGRESS };
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return { ...EMPTY_PROGRESS };
    return sanitizeProgress(JSON.parse(raw));
  } catch { return { ...EMPTY_PROGRESS }; }
}

/**
 * Salva sanitizado e mesclado com o que já está gravado: outra aba
 * pode ter avançado desde o load, e salvar por cima sem merge
 * regredia o progresso dela. Retorna o progresso efetivamente salvo.
 */
export function saveProgress(progress: SkinProgress, storage: StorageLike | null = defaultStorage()): SkinProgress {
  const merged = mergeProgress(loadProgress(storage), progress);
  try { storage?.setItem(PROGRESS_KEY, JSON.stringify(merged)); } catch { /* salvar é enfeite */ }
  return merged;
}

export function loadSkinId(progress: SkinProgress, storage: StorageLike | null = defaultStorage()): string {
  try {
    const id = storage?.getItem(SKIN_KEY);
    const skin = skinById(typeof id === 'string' ? id : null);
    return isUnlocked(skin, progress) ? skin.id : SKINS[0].id;
  } catch { return SKINS[0].id; }
}

export function saveSkinId(id: string, storage: StorageLike | null = defaultStorage()): void {
  // Id desconhecido não grava lixo que o load teria de descartar.
  if (!SKINS.some((s) => s.id === id)) return;
  try { storage?.setItem(SKIN_KEY, id); } catch { /* idem */ }
}
