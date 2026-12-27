// Qualidade ultra adaptativa — lógica pura, integrável ao governador.
// Objetivo: máximo visual que o aparelho sustenta, sem travar no celular.

export type QualityMode = 'auto' | 'ultra' | 'balanced' | 'battery';
export type QualityTier = 0 | 1 | 2 | 3; // 0 leve … 3 ultra

export interface QualityProfile {
  tier: QualityTier;
  pixelRatioCap: number;
  shadowMapSize: number; // 0 = sem sombra dinâmica
  shadowEveryNFrames: number;
  antialias: boolean;
  particleScale: number;
  detailScale: number;
  postFx: boolean;
}

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  0: { tier: 0, pixelRatioCap: 1, shadowMapSize: 0, shadowEveryNFrames: 0, antialias: false, particleScale: 0.35, detailScale: 0.45, postFx: false },
  1: { tier: 1, pixelRatioCap: 1.15, shadowMapSize: 512, shadowEveryNFrames: 2, antialias: false, particleScale: 0.6, detailScale: 0.7, postFx: false },
  2: { tier: 2, pixelRatioCap: 1.4, shadowMapSize: 1024, shadowEveryNFrames: 1, antialias: true, particleScale: 0.85, detailScale: 0.9, postFx: true },
  3: { tier: 3, pixelRatioCap: 1.85, shadowMapSize: 2048, shadowEveryNFrames: 1, antialias: true, particleScale: 1, detailScale: 1, postFx: true },
};

export interface DeviceHints {
  width: number;
  height: number;
  devicePixelRatio: number;
  coarsePointer: boolean;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  saveData?: boolean;
  reducedMotion?: boolean;
}

/** Tier inicial: celular (menor lado < 600 ou ponteiro grosso) nunca nasce ultra. */
export function initialTier(h: DeviceHints, mode: QualityMode = 'auto'): QualityTier {
  if (mode === 'battery') return 0;
  if (mode === 'balanced') return 2;
  if (h.saveData) return 0;
  const smallSide = Math.min(h.width, h.height);
  const phone = smallSide < 600 || h.coarsePointer;
  if (mode === 'ultra') return phone ? 2 : 3; // ultra no celular sobe só com FPS provado
  if (phone) return (h.hardwareConcurrency ?? 4) >= 8 && (h.deviceMemoryGb ?? 4) >= 6 ? 2 : 1;
  return 3;
}

export function clampPixelRatio(h: DeviceHints, tier: QualityTier): number {
  return Math.max(1, Math.min(h.devicePixelRatio || 1, QUALITY_PROFILES[tier].pixelRatioCap));
}

export interface GovernorState {
  tier: QualityTier;
  emaFrameMs: number;
  framesSinceChange: number;
  goodStreak: number;
}

export function createGovernor(tier: QualityTier): GovernorState {
  return { tier, emaFrameMs: 16.7, framesSinceChange: 0, goodStreak: 0 };
}

/**
 * Alimente com o dt real (segundos, sem clamp agressivo) só durante o jogo.
 * Desce rápido quando trava (<42 FPS sustentado), sobe devagar com folga
 * (>57 FPS por ~4s) e respeita teto do modo/aparelho.
 */
export function stepGovernor(
  s: GovernorState,
  dtSeconds: number,
  ceiling: QualityTier = 3,
): GovernorState {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return s;
  const ms = Math.min(dtSeconds * 1000, 250); // aba suspensa não derruba o tier
  const ema = s.emaFrameMs * 0.92 + ms * 0.08;
  const since = s.framesSinceChange + 1;
  const fps = 1000 / ema;
  let { tier, goodStreak } = s;
  if (fps < 42 && since > 45 && tier > 0) {
    tier = (tier - 1) as QualityTier;
    return { tier, emaFrameMs: ema, framesSinceChange: 0, goodStreak: 0 };
  }
  if (fps > 57 && tier < ceiling) {
    goodStreak += 1;
    if (goodStreak > 240 && since > 240) {
      tier = (tier + 1) as QualityTier;
      return { tier, emaFrameMs: ema, framesSinceChange: 0, goodStreak: 0 };
    }
  } else {
    goodStreak = 0;
  }
  return { tier, emaFrameMs: ema, framesSinceChange: since, goodStreak };
}

const MODE_KEY = 'banana-quality-mode';
export function loadQualityMode(storage: Pick<Storage, 'getItem'> | null): QualityMode {
  try {
    const v = storage?.getItem(MODE_KEY);
    return v === 'ultra' || v === 'balanced' || v === 'battery' ? v : 'auto';
  } catch {
    return 'auto';
  }
}
export function saveQualityMode(storage: Pick<Storage, 'setItem'> | null, mode: QualityMode): void {
  try { storage?.setItem(MODE_KEY, mode); } catch { /* privado/sem espaço */ }
}

/** Sanitiza progresso salvo: NaN/Infinity/negativo nunca desbloqueia nada. */
export function sanitizeProgress(raw: unknown): { bestLevel: number; bananas: number; wins: number } {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
  return { bestLevel: num(o.bestLevel, 10), bananas: num(o.bananas, 1_000_000), wins: num(o.wins, 100_000) };
}
