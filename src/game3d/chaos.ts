// Camada disruptiva: Estilo + Eventos do Caos (pedido do Odair:
// "criatividade total", "impactar quem for jogar").
//
// Jogar bem enche o medidor de ESTILO (coletar, pisar, atirar, capturar
// sem parar). Estilo alto sobe o rank e multiplica os pontos. Quando o
// medidor estoura, dispara um EVENTO DO CAOS que transforma a fase por
// alguns segundos: gravidade lunar, monstros dançando, chuva dourada,
// turbo, escudo ou festa de pontos. Tomar dano corta o estilo pela
// metade — risco e recompensa o tempo todo.
//
// Lógica pura, sem Three.js: testável isolada (testes/chaos-harness.mjs).

export type StyleAction = 'banana' | 'stomp' | 'shotKill' | 'bossHit' | 'catch';

export const STYLE_POINTS: Record<StyleAction, number> = {
  banana: 6,     // coletar em sequência mantém o medidor vivo
  stomp: 14,     // pisada é a jogada mais estilosa
  shotKill: 12,
  bossHit: 10,
  catch: 25,     // capturar o abacaxi fecha a fase em grande estilo
};

export interface StyleRank { min: number; letter: string; name: string; emoji: string; multiplier: number }

export const STYLE_RANKS: StyleRank[] = [
  { min: 90, letter: 'S', name: 'BANANA SUPREMA', emoji: '👑', multiplier: 5 },
  { min: 75, letter: 'A', name: 'Lendário', emoji: '🔥', multiplier: 4 },
  { min: 50, letter: 'B', name: 'Insano', emoji: '⚡', multiplier: 3 },
  { min: 25, letter: 'C', name: 'Estiloso', emoji: '😎', multiplier: 2 },
  { min: 0, letter: 'D', name: 'Aquecendo', emoji: '🌱', multiplier: 1 },
];

export function rankFor(style: number): StyleRank {
  const s = Number.isFinite(style) ? Math.max(0, Math.min(100, style)) : 0;
  return STYLE_RANKS.find((r) => s >= r.min) ?? STYLE_RANKS[STYLE_RANKS.length - 1];
}

export type ChaosEventId =
  | 'gravidade-lunar' | 'monstros-dancando' | 'chuva-dourada'
  | 'turbo' | 'escudo-dourado' | 'festa';

export interface ChaosEvent {
  id: ChaosEventId; name: string; emoji: string; description: string; duration: number;
}

export const CHAOS_EVENTS: ChaosEvent[] = [
  { id: 'gravidade-lunar', name: 'Gravidade Lunar', emoji: '🌙', description: 'Pule altíssimo, como na Lua do robô!', duration: 9 },
  { id: 'monstros-dancando', name: 'Monstros Dançando', emoji: '💃', description: 'A música pegou: monstros pararam para dançar!', duration: 8 },
  { id: 'chuva-dourada', name: 'Chuva Dourada', emoji: '🌧️', description: 'Cada banana vale 5x agora. Corre!', duration: 10 },
  { id: 'turbo', name: 'Turbo Banana', emoji: '⚡', description: 'Velocidade máxima e pulo de foguete!', duration: 8 },
  { id: 'escudo-dourado', name: 'Escudo Dourado', emoji: '🛡️', description: 'Invencível por alguns segundos. Atravessa tudo!', duration: 8 },
  { id: 'festa', name: 'Festa na Selva', emoji: '🎉', description: 'Pontos em dobro e monstros mais lentos!', duration: 10 },
];

export interface ChaosState {
  style: number;          // 0..100
  grace: number;          // segundos sem decair após a última ação
  event: ChaosEvent | null;
  eventLeft: number;      // segundos restantes do evento
  triggers: number;       // quantos eventos já dispararam (semente do sorteio)
  seed: number;
  lastEventId: ChaosEventId | null;
}

export function newChaos(seed = 1): ChaosState {
  return {
    style: 0, grace: 0, event: null, eventLeft: 0,
    triggers: 0, seed: Number.isFinite(seed) ? Math.floor(Math.abs(seed)) || 1 : 1,
    lastEventId: null,
  };
}

/** Sorteio determinístico (mesma fase = mesma sequência), sem repetir o anterior. */
export function pickChaosEvent(state: ChaosState): ChaosEvent {
  let h = (state.seed * 2654435761 + state.triggers * 40503) >>> 0;
  h ^= h >> 13; h = (h * 1274126177) >>> 0; h ^= h >> 16;
  let idx = h % CHAOS_EVENTS.length;
  if (CHAOS_EVENTS[idx].id === state.lastEventId) idx = (idx + 1) % CHAOS_EVENTS.length;
  return CHAOS_EVENTS[idx];
}

/**
 * Registra uma ação estilosa. Se o medidor estourar (100) sem evento
 * ativo, dispara um Evento do Caos, volta o estilo para 45 e devolve
 * o evento para a UI anunciar. Com evento ativo, o estilo trava em 99
 * (não enfileira evento atrás de evento).
 */
export function registerStyle(state: ChaosState, action: StyleAction): ChaosEvent | null {
  state.style = Math.min(state.event ? 99 : 100, state.style + (STYLE_POINTS[action] ?? 0));
  state.grace = 2.5;
  if (state.style >= 100 && !state.event) {
    const ev = pickChaosEvent(state);
    state.event = ev;
    state.eventLeft = ev.duration;
    state.lastEventId = ev.id;
    state.triggers += 1;
    state.style = 45;
    return ev;
  }
  return null;
}

/** Avança o relógio: decaimento do estilo e fim do evento. */
export function tickChaos(state: ChaosState, dt: number): ChaosEvent | null {
  const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
  if (state.grace > 0) state.grace = Math.max(0, state.grace - step);
  else state.style = Math.max(0, state.style - 5 * step);
  if (state.event) {
    state.eventLeft -= step;
    if (state.eventLeft <= 0) {
      const ended = state.event;
      state.event = null;
      state.eventLeft = 0;
      return ended;
    }
  }
  return null;
}

/** Tomar dano quebra o ritmo: estilo pela metade. */
export function hurtStyle(state: ChaosState): void {
  state.style = Math.floor(state.style / 2);
  state.grace = 0;
}

/** Trocar de fase encerra o evento (física não vaza para a próxima), mantém o estilo. */
export function endChaosEvent(state: ChaosState): void {
  state.event = null;
  state.eventLeft = 0;
}

export interface ChaosEffects {
  /** Sobrescritas de física para stepPlayer (vazio = física normal). */
  physics: { gravity?: number; jumpSpeed?: number; moveSpeed?: number };
  enemySpeedFactor: number;
  bossSpeedFactor: number;
  bananaFactor: number;   // multiplicador só das bananas coletáveis
  scoreFactor: number;    // multiplicador geral de pontos
  invulnerable: boolean;
  dancing: boolean;       // monstros girando/pulando no lugar
}

const NO_EFFECTS: ChaosEffects = {
  physics: {}, enemySpeedFactor: 1, bossSpeedFactor: 1,
  bananaFactor: 1, scoreFactor: 1, invulnerable: false, dancing: false,
};

export function chaosEffects(state: ChaosState): ChaosEffects {
  switch (state.event?.id) {
    case 'gravidade-lunar':
      return { ...NO_EFFECTS, physics: { gravity: -13, jumpSpeed: 11.5, moveSpeed: 6.6 } };
    case 'monstros-dancando':
      // Chefão dança menos: continua perigoso, só mais lento.
      return { ...NO_EFFECTS, enemySpeedFactor: 0.08, bossSpeedFactor: 0.4, dancing: true };
    case 'chuva-dourada':
      return { ...NO_EFFECTS, bananaFactor: 5 };
    case 'turbo':
      return { ...NO_EFFECTS, physics: { moveSpeed: 10.6, jumpSpeed: 16 } };
    case 'escudo-dourado':
      return { ...NO_EFFECTS, invulnerable: true };
    case 'festa':
      return { ...NO_EFFECTS, scoreFactor: 2, enemySpeedFactor: 0.65, bossSpeedFactor: 0.8 };
    default:
      return NO_EFFECTS;
  }
}

/** Pontos de uma ação já com rank + evento aplicados (antes de registrar o estilo dela). */
export function styledPoints(state: ChaosState, base: number, action: StyleAction): number {
  const fx = chaosEffects(state);
  const banana = action === 'banana' ? fx.bananaFactor : 1;
  return Math.round(base * rankFor(state.style).multiplier * fx.scoreFactor * banana);
}
