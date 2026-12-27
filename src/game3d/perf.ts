// Performance do Banana Chase 3D (relato do Odair: "muito lento" no
// celular). Lógica pura, sem DOM/Three: decide o nível de qualidade
// inicial pelo aparelho e ajusta em tempo real pelo FPS medido —
// aparelho fraco cai de resolução/sombra sozinho, aparelho forte sobe.
// Quem aplica (pixelRatio, shadowMap) é o Game3D.

export type QualityTier = 0 | 1 | 2; // 0 = leve, 1 = equilibrado, 2 = bonito

export interface DeviceHints {
  /** Largura CSS da tela (px). */
  width: number;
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
  const phone = h.coarsePointer && h.width < 900;
  if (phone) {
    if ((h.cores !== undefined && h.cores <= 4) || (h.memoryGb !== undefined && h.memoryGb <= 3)) return 0;
    return 1;
  }
  return 2;
}

/** Teto de pixelRatio por nível (o maior custo em GPU de celular). */
export function pixelRatioFor(tier: QualityTier, dpr: number): number {
  const cap = tier === 2 ? 1.75 : tier === 1 ? 1.25 : 1;
  return Math.min(Math.max(dpr, 1), cap);
}

/** Lado do mapa de sombra por nível (0 = sem sombra dinâmica). */
export function shadowSizeFor(tier: QualityTier): number {
  return tier === 2 ? 1536 : tier === 1 ? 1024 : 512;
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
}

export function newGovernor(tier: QualityTier): GovernorState {
  return { tier, emaMs: 16.7, sinceChange: 0, badFor: 0, goodFor: 0 };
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
  s.sinceChange += dt;
  const fps = 1000 / Math.max(s.emaMs, 0.01);
  if (fps < 42) { s.badFor += dt; s.goodFor = 0; }
  else if (fps > 57) { s.goodFor += dt; s.badFor = 0; }
  else { s.badFor = 0; s.goodFor = 0; }

  if (s.sinceChange < 3) return null;
  if (s.badFor >= 1.2 && s.tier > 0) {
    s.tier = (s.tier - 1) as QualityTier;
    s.sinceChange = 0; s.badFor = 0;
    return s.tier;
  }
  if (s.goodFor >= 6 && s.tier < 2) {
    s.tier = (s.tier + 1) as QualityTier;
    s.sinceChange = 0; s.goodFor = 0;
    return s.tier;
  }
  return null;
}
