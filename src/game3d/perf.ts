// Performance do Banana Chase 3D (relato do Odair: "muito lento" no
// celular). Lógica pura, sem DOM/Three: decide o nível de qualidade
// inicial pelo aparelho e ajusta em tempo real pelo FPS medido —
// aparelho fraco cai de resolução/sombra sozinho, aparelho forte sobe.
// Quem aplica (pixelRatio, shadowMap) é o Game3D.

export type QualityTier = 0 | 1 | 2; // 0 = leve, 1 = equilibrado, 2 = bonito

export interface DeviceHints {
  /** Largura CSS da tela (px). */
  width: number;
  /** Altura CSS da tela (px) — celular em paisagem tem largura grande. */
  height?: number;
  /** devicePixelRatio do aparelho. */
  dpr: number;
  /** Ponteiro grosso (dedo) em vez de mouse. */
  coarsePointer: boolean;
  /** navigator.hardwareConcurrency, se existir. */
  cores?: number;
  /** navigator.deviceMemory (GB), se existir. */
  memoryGb?: number;
}

/**
 * Nível inicial: celular (toque + tela estreita) começa no equilibrado
 * — pixelRatio 2 + sombra suave 2048 era o que derrubava o FPS — e o
 * governador sobe se sobrar fôlego. Desktop começa no bonito.
 */
export function initialTier(h: DeviceHints): QualityTier {
  const shortSide = Math.min(h.width, h.height ?? h.width);
  const phone = h.coarsePointer && shortSide < 600;
  if (phone) {
    if ((h.cores !== undefined && h.cores <= 4) || (h.memoryGb !== undefined && h.memoryGb <= 3)) return 0;
    return 1;
  }
  // Ponteiro grosso nunca nasce no bonito (tablet/celular em paisagem):
  // o governador pode subir depois se sobrar FPS — mas respeitando o teto.
  return h.coarsePointer ? 1 : 2;
}

/** Teto do governador: aparelho de toque fica no equilibrado. */
export function maxTierFor(h: DeviceHints): QualityTier {
  return h.coarsePointer ? 1 : 2;
}

/** Teto de pixelRatio por nível (o maior custo em GPU de celular). */
export function pixelRatioFor(tier: QualityTier, dpr: number): number {
  const cap = tier === 2 ? 1.75 : tier === 1 ? 1.25 : 1;
  return Math.min(Math.max(dpr, 1), cap);
}

/** Lado do mapa de sombra por nível (0 = sem sombra dinâmica). */
export function shadowSizeFor(tier: QualityTier): number {
  return tier === 2 ? 2048 : tier === 1 ? 1024 : 0; // 0 = sem sombra dinâmica (tier leve de verdade)
}

export interface GovernorState {
  tier: QualityTier;
  /** Média móvel do tempo de frame (ms). */
  emaMs: number;
  /** Segundos desde a última troca de nível (anti-oscilação). */
  sinceChange: number;
  /** Segundos acumulados de FPS bom/ruim para decidir. */
  badFor: number;
  goodFor: number;
  /** Teto que o governador nunca ultrapassa. */
  maxTier: QualityTier;
}

export function newGovernor(tier: QualityTier, maxTier: QualityTier = 2): GovernorState {
  // sinceChange nasce em 2,2: a primeira descida só espera o cooldown
  // inicial de 0,8 s (não 3 s sofrendo), as seguintes mantêm 3 s.
  return { tier, emaMs: 16.7, sinceChange: 2.2, badFor: 0, goodFor: 0, maxTier };
}

/**
 * Um passo do governador. Retorna o novo nível se trocou, senão null.
 * Desce rápido (1,2 s abaixo de ~42 FPS), sobe devagar (6 s acima de
 * ~57 FPS) e nunca troca duas vezes em menos de 3 s.
 */
export function governorStep(s: GovernorState, frameMs: number, dt: number): QualityTier | null {
  if (frameMs > 0 && frameMs < 250) {
    // EMA com peso maior no frame atual: reage em ~10 frames.
    s.emaMs += (frameMs - s.emaMs) * 0.1;
  }
  // Tempo real do frame (não o dt clampado do jogo): a 10 FPS o dt do
  // jogo é 0,05 mas o frame levou 0,1 — sem isso a descida atrasava 2x.
  const realDt = frameMs > 0 && frameMs < 250 ? Math.min(frameMs / 1000, 0.25) : dt;
  s.sinceChange += realDt;
  const fps = 1000 / Math.max(s.emaMs, 0.01);
  if (fps < 42) { s.badFor += realDt; s.goodFor = 0; }
  else if (fps > 57) { s.goodFor += realDt; s.badFor = 0; }
  else { s.badFor = 0; s.goodFor = 0; }

  if (s.sinceChange < 3) return null;
  if (s.badFor >= 1.2 && s.tier > 0) {
    s.tier = (s.tier - 1) as QualityTier;
    s.sinceChange = 0; s.badFor = 0;
    return s.tier;
  }
  if (s.goodFor >= 6 && s.tier < s.maxTier) {
    s.tier = (s.tier + 1) as QualityTier;
    s.sinceChange = 0; s.goodFor = 0;
    return s.tier;
  }
  return null;
}
