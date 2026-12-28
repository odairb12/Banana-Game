// Áudio ultra do Banana Game: SFX 100% procedurais (WebAudio, zero assets),
// no espírito de plataforma 3D moderno — camadas (corpo + sub + brilho),
// pitch que responde ao gameplay (altura do pulo, combo da coleta, cadeia
// de pisadas), reverb gerado por convolução, compressor + limiter no master,
// ducking da música, pool de vozes com roubo por prioridade e mudo
// persistido na MESMA chave que o Game3D já usa ('banana-chase-muted').
//
// Arquitetura em duas camadas:
//  1. Lógica pura exportada (escalas, planos sonoros, limites, decisões de
//     admissão de voz) — testável sem navegador (testes/ultra-audio-harness).
//  2. Classe UltraAudio que só renderiza os planos no WebAudio. Nunca lança:
//     áudio é enfeite e não pode quebrar o jogo.
//
// Passos por superfície/velocidade, ambiente selva/Lua e teto de vozes
// por aparelho inclusos. Integração (resumo; detalhe no fim do arquivo):
//   const audio = new UltraAudio({ onDuck: (amount, dur) => ... });
//   audio.ensureStarted();            // num gesto do usuário
//   audio.jump({ velocity: vy });     // ou audio.play('jump', { velocity })
//   audio.collect({ combo }); audio.stomp({ chain }); audio.hurt(); ...
//   audio.setMuted(muted);            // sincroniza com o botão do HUD

// ------------------------------------------------------------ constantes

/** Mesma chave do Game3D: o botão de mudo existente vale para os SFX. */
export const MUTED_STORAGE_KEY = 'banana-chase-muted';
export const VOLUME_STORAGE_KEY = 'banana-ultra-volume';

/** Teto de efeitos simultâneos (plays, não nós): celular agradece. */
export const MAX_VOICES = 24;
/** Teto de nós (osciladores/ruídos) vivos ao mesmo tempo. */
export const MAX_NODES = 96;

export const clamp = (v: number, lo: number, hi: number): number =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
export const clamp01 = (v: number): number => clamp(v, 0, 1);

/** Curva perceptual: slider linear -> ganho (o ouvido ouve log). */
export const volumeToGain = (volume: number): number => {
  const v = clamp01(volume);
  return v * v;
};

export const midiToFreq = (midi: number): number =>
  440 * Math.pow(2, (clamp(midi, 12, 120) - 69) / 12);

/** RNG determinístico (variação reproduzível e testável). */
export function seededRandom(seed: number): () => number {
  let a = (Math.floor(Math.abs(Number.isFinite(seed) ? seed : 1)) >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Interpreta o valor persistido do mudo (aceita legado '1'/'true'). */
export const parseMuted = (raw: string | null | undefined): boolean =>
  raw === '1' || raw === 'true';

// ------------------------------------------------------- escalas e pitch

/** Pentatônica maior: qualquer combo soa "certo", nunca dissonante. */
export const COLLECT_SCALE = [0, 2, 4, 7, 9] as const;
export const COLLECT_BASE_MIDI: Record<CollectKind, number> = {
  banana: 79, // G5
  coin: 83, // B5, brilho clássico de moeda
  gem: 81, // A5
  star: 88, // E6, estrela é festa
};
export type CollectKind = 'banana' | 'coin' | 'gem' | 'star';

/**
 * Nota da coleta pelo combo: sobe a pentatônica e vira a oitava, então
 * coletar em sequência desenha um arpejo crescente (o "plin plin plin"
 * que recompensa o jogador). Combo é clampado para não virar apito.
 */
export function collectNote(combo: number, kind: CollectKind = 'banana'): { midi: number; freq: number; step: number } {
  const step = Math.round(clamp(combo, 0, 24));
  const midi = Math.min(104, COLLECT_BASE_MIDI[kind] + COLLECT_SCALE[step % 5] + 12 * Math.floor(step / 5));
  return { midi, freq: midiToFreq(midi), step };
}

/** Próximas notas do arpejo a partir do combo (para UI/preview). */
export function collectArpeggio(combo: number, count = 3, kind: CollectKind = 'banana'): number[] {
  const n = Math.round(clamp(count, 1, 12));
  return Array.from({ length: n }, (_, i) => collectNote(combo + i, kind).midi);
}

/**
 * Pulo: pitch e duração respondem à força do salto. Aceita velocidade
 * inicial (vy) ou altura estimada; pulo mais alto = varredura mais alta
 * e um tiquinho mais longa, como nos plataformas modernos.
 */
export function jumpPitch(input: { velocity?: number; height?: number; double?: boolean } = {}): {
  from: number; to: number; dur: number; strength: number;
} {
  const strength = input.velocity !== undefined
    ? clamp01(Math.abs(input.velocity) / 13)
    : clamp01((input.height ?? 1.6) / 3.2);
  const lift = input.double ? 1.335 : 1; // pulo duplo soa uma quarta acima
  return {
    strength,
    from: (250 + 90 * strength) * lift,
    to: (640 + 560 * strength) * lift,
    dur: 0.15 + 0.09 * strength,
  };
}

/** Pouso: intensidade pela velocidade de queda (queda forte = baque). */
export function landIntensity(fallSpeed: number): { intensity: number; gain: number; freq: number; dur: number; hard: boolean } {
  const intensity = clamp01((Math.abs(Number.isFinite(fallSpeed) ? fallSpeed : 0) - 2.5) / 13);
  return {
    intensity,
    gain: 0.05 + 0.22 * intensity,
    freq: 170 - 80 * intensity,
    dur: 0.08 + 0.14 * intensity,
    hard: intensity > 0.62,
  };
}

/** Pisada em cadeia: cada monstro seguido sobe um degrau da escala. */
export function stompPitch(chain: number): { midi: number; freq: number } {
  const step = Math.round(clamp(chain, 0, 10)); // teto de 2 oitavas
  const midi = 67 + COLLECT_SCALE[step % 5] + 12 * Math.floor(step / 5);
  return { midi, freq: midiToFreq(midi) };
}

// ------------------------------------------------- superfícies / passos

export type Surface = 'grass' | 'leaves' | 'wood' | 'stone' | 'sand' | 'metal' | 'moon';
export interface SurfaceProfile { filter: BiquadFilterType; freq: number; q: number; thump: number; gain: number; dur: number; reverb: number }
/** Assinatura de cada chão: grama macia, madeira oca, pedra seca, Lua abafada. */
export const SURFACE_PROFILES: Record<Surface, SurfaceProfile> = {
  grass:  { filter: 'lowpass',  freq: 900,  q: 0.7, thump: 95,  gain: 0.050, dur: 0.09, reverb: 0.03 },
  leaves: { filter: 'bandpass', freq: 2400, q: 0.9, thump: 80,  gain: 0.045, dur: 0.13, reverb: 0.05 },
  wood:   { filter: 'bandpass', freq: 620,  q: 2.2, thump: 150, gain: 0.060, dur: 0.10, reverb: 0.10 },
  stone:  { filter: 'bandpass', freq: 1500, q: 1.4, thump: 120, gain: 0.055, dur: 0.07, reverb: 0.14 },
  sand:   { filter: 'lowpass',  freq: 1400, q: 0.6, thump: 70,  gain: 0.042, dur: 0.14, reverb: 0.02 },
  metal:  { filter: 'bandpass', freq: 2800, q: 4.0, thump: 220, gain: 0.040, dur: 0.16, reverb: 0.20 },
  moon:   { filter: 'lowpass',  freq: 520,  q: 0.6, thump: 58,  gain: 0.055, dur: 0.18, reverb: 0.22 },
};
/** Chão pelo cenário: Lua sempre poeira lunar; plataforma alta muda o material. */
export function surfaceFor(level: number, onMoon: boolean, groundY = 0): Surface {
  if (onMoon) return 'moon';
  const elevated = groundY > 0.6;
  switch (Math.round(clamp(level, 1, 10))) {
    case 1: return elevated ? 'wood' : 'grass';
    case 2: return elevated ? 'leaves' : 'grass';
    case 3: return elevated ? 'wood' : 'leaves';
    case 4: return 'stone';
    case 5: case 8: case 9: case 10: return 'stone';
    case 6: return 'sand'; // cinza vulcânica
    case 7: return elevated ? 'stone' : 'grass';
    default: return 'grass';
  }
}
/** Distância entre passos: correndo a passada abre, então o ritmo não vira metralhadora. */
export const strideLength = (speed: number): number => 1.15 + clamp01(Math.abs(speed) / 7.2) * 1.15;
export const stepGainForSpeed = (speed: number): number => 0.35 + clamp01(Math.abs(speed) / 7.2) * 0.65;

// ------------------------------------------------------------- ambiente
export type AmbientScene = 'jungle' | 'jungleDark' | 'boss' | 'moon' | 'off';
export interface AmbientProfile { windGain: number; windFreq: number; leafGain: number; humGain: number; humFreq: number; chirpEveryMs: number; chirpGain: number }
/** Ambiente contínuo (poucos nós persistentes, fora do pool de SFX). */
export function ambientProfile(scene: AmbientScene, intensity = 0.5): AmbientProfile {
  const i = clamp01(intensity);
  switch (scene) {
    case 'jungle': return { windGain: 0.020 + 0.012 * i, windFreq: 480, leafGain: 0.012, humGain: 0, humFreq: 0, chirpEveryMs: 3400, chirpGain: 0.035 };
    case 'jungleDark': return { windGain: 0.034 + 0.02 * i, windFreq: 320, leafGain: 0.006, humGain: 0.012, humFreq: 55, chirpEveryMs: 5200, chirpGain: 0.02 };
    case 'boss': return { windGain: 0.04 + 0.025 * i, windFreq: 260, leafGain: 0.004, humGain: 0.02, humFreq: 43.65, chirpEveryMs: 0, chirpGain: 0 };
    case 'moon': return { windGain: 0.006, windFreq: 180, leafGain: 0, humGain: 0.016, humFreq: 65.4, chirpEveryMs: 6800, chirpGain: 0.018 };
    default: return { windGain: 0, windFreq: 400, leafGain: 0, humGain: 0, humFreq: 0, chirpEveryMs: 0, chirpGain: 0 };
  }
}
export const ambientSceneFor = (level: number, onMoon: boolean): AmbientScene =>
  onMoon ? 'moon' : level >= 10 ? 'boss' : [5, 6, 8, 9].includes(Math.round(level)) ? 'jungleDark' : 'jungle';

/** Teto de vozes pelo aparelho: celular fraco poupa CPU/bateria sem perder os sons importantes. */
export function voiceCapFor(hints: { coarsePointer?: boolean; hardwareConcurrency?: number; deviceMemory?: number; saveData?: boolean } = {}): number {
  if (hints.saveData) return 10;
  const cores = hints.hardwareConcurrency ?? 8;
  const mem = hints.deviceMemory ?? 8;
  if (cores <= 4 || mem <= 2) return 12;
  if (hints.coarsePointer || cores <= 6 || mem <= 4) return 16;
  return MAX_VOICES;
}

// ------------------------------------------------------------- ducking

/**
 * Ducking: quanto a música abaixa (0..1) e por quanto tempo, por
 * importância do efeito. Vitória/dano abrem espaço; clique de UI, não.
 */
export function duckFor(priority: number): { amount: number; dur: number } {
  const p = clamp(priority, 0, 10);
  if (p >= 9) return { amount: 0.55, dur: 0.9 };
  if (p >= 8) return { amount: 0.42, dur: 0.6 };
  if (p >= 6) return { amount: 0.24, dur: 0.35 };
  if (p >= 5) return { amount: 0.12, dur: 0.22 };
  return { amount: 0, dur: 0 };
}
/** Ganho-alvo da música durante o duck (nunca zera: a trilha respira). */
export const duckTargetGain = (amount: number): number => clamp(1 - clamp01(amount), 0.15, 1);

// ------------------------------------------------- vozes: limites e pool

export interface SfxLimits { priority: number; cooldownMs: number; maxVoices: number }

export type UltraSfxName =
  | 'jump' | 'doubleJump' | 'land' | 'collect' | 'stomp' | 'shoot' | 'hit'
  | 'hurt' | 'bump' | 'skid' | 'spring' | 'powerup' | 'checkpoint' | 'flag'
  | 'robot' | 'rpsSuspense' | 'rpsReveal' | 'victory' | 'defeat'
  | 'countdown' | 'go' | 'uiClick' | 'uiBack' | 'fall' | 'splash'
  | 'moonTravel' | 'star' | 'breakBlock' | 'bossHit' | 'step';

/** Prioridade 0..10 (roubo de voz + ducking), cooldown e teto por efeito. */
export const SFX_LIMITS: Record<UltraSfxName, SfxLimits> = {
  jump: { priority: 5, cooldownMs: 70, maxVoices: 3 },
  doubleJump: { priority: 6, cooldownMs: 70, maxVoices: 2 },
  land: { priority: 4, cooldownMs: 90, maxVoices: 3 },
  collect: { priority: 6, cooldownMs: 35, maxVoices: 6 },
  stomp: { priority: 7, cooldownMs: 60, maxVoices: 4 },
  shoot: { priority: 5, cooldownMs: 80, maxVoices: 4 },
  hit: { priority: 6, cooldownMs: 60, maxVoices: 4 },
  hurt: { priority: 9, cooldownMs: 250, maxVoices: 2 },
  bump: { priority: 5, cooldownMs: 90, maxVoices: 3 },
  skid: { priority: 2, cooldownMs: 180, maxVoices: 2 },
  spring: { priority: 6, cooldownMs: 120, maxVoices: 2 },
  powerup: { priority: 8, cooldownMs: 300, maxVoices: 2 },
  checkpoint: { priority: 8, cooldownMs: 400, maxVoices: 1 },
  flag: { priority: 9, cooldownMs: 600, maxVoices: 1 },
  robot: { priority: 6, cooldownMs: 120, maxVoices: 2 },
  rpsSuspense: { priority: 7, cooldownMs: 150, maxVoices: 2 },
  rpsReveal: { priority: 8, cooldownMs: 300, maxVoices: 1 },
  victory: { priority: 10, cooldownMs: 800, maxVoices: 1 },
  defeat: { priority: 10, cooldownMs: 800, maxVoices: 1 },
  countdown: { priority: 7, cooldownMs: 200, maxVoices: 2 },
  go: { priority: 8, cooldownMs: 400, maxVoices: 1 },
  uiClick: { priority: 3, cooldownMs: 40, maxVoices: 3 },
  uiBack: { priority: 3, cooldownMs: 40, maxVoices: 3 },
  fall: { priority: 8, cooldownMs: 400, maxVoices: 1 },
  splash: { priority: 5, cooldownMs: 150, maxVoices: 3 },
  moonTravel: { priority: 9, cooldownMs: 800, maxVoices: 1 },
  star: { priority: 8, cooldownMs: 300, maxVoices: 2 },
  breakBlock: { priority: 6, cooldownMs: 80, maxVoices: 3 },
  bossHit: { priority: 8, cooldownMs: 120, maxVoices: 3 },
  step: { priority: 1, cooldownMs: 85, maxVoices: 3 },
};

export interface ActiveVoiceInfo {
  id: number; name: UltraSfxName; priority: number; startedAt: number; endsAt: number;
}

/** Cooldown por efeito: spam do mesmo som vira metralhadora, não qualidade. */
export const cooldownReady = (lastAtMs: number | undefined, nowMs: number, cooldownMs: number): boolean =>
  lastAtMs === undefined || nowMs - lastAtMs >= cooldownMs;

/**
 * Decisão pura de admissão no pool. Regras:
 * - vozes expiradas (endsAt <= now) não contam;
 * - estourou o teto do próprio efeito: rouba a mais antiga dele mesmo
 *   (coleta nova sempre soa, a velha já cumpriu o papel);
 * - estourou o teto global: só entra roubando voz de prioridade menor
 *   (a mais antiga entre as menos prioritárias); senão é descartado —
 *   nunca enfileira, para não despejar backlog depois.
 */
export function decideAdmission(
  active: readonly ActiveVoiceInfo[],
  incoming: { name: UltraSfxName; priority: number },
  now: number,
  maxVoices: number = MAX_VOICES,
): { admit: boolean; steal: number[] } {
  const live = active.filter((v) => v.endsAt > now);
  const steal: number[] = [];
  const sameName = live.filter((v) => v.name === incoming.name)
    .sort((a, b) => a.startedAt - b.startedAt);
  const cap = SFX_LIMITS[incoming.name]?.maxVoices ?? 2;
  for (let i = 0; sameName.length - i >= cap; i++) steal.push(sameName[i].id);
  let remaining = live.length - steal.length;
  if (remaining >= maxVoices) {
    const victims = live
      .filter((v) => !steal.includes(v.id) && v.priority < incoming.priority)
      .sort((a, b) => a.priority - b.priority || a.startedAt - b.startedAt);
    while (remaining >= maxVoices && victims.length > 0) {
      steal.push(victims.shift()!.id);
      remaining -= 1;
    }
    if (remaining >= maxVoices) return { admit: false, steal: [] };
  }
  return { admit: true, steal };
}

// ---------------------------------------------------------- planos (SFX)

export type RobotEmotion = 'greeting' | 'happy' | 'curious' | 'thinking' | 'surprised' | 'sad';
export type RpsChoiceName = 'pedra' | 'papel' | 'tesoura';
export type RpsOutcomeName = 'vitoria' | 'derrota' | 'empate';

export interface UltraPlayOptions {
  combo?: number; // collect: degrau do arpejo
  chain?: number; // stomp: cadeia de pisadas
  velocity?: number; // jump: vy inicial
  height?: number; // jump: altura estimada (alternativa a velocity)
  fallSpeed?: number; // land: velocidade de queda
  kind?: CollectKind; // collect
  emotion?: RobotEmotion; // robot
  step?: number; // rpsSuspense/countdown: 0,1,2...
  outcome?: RpsOutcomeName; // rpsReveal
  choice?: RpsChoiceName; // rpsReveal: textura da escolha revelada
  pan?: number; // -1 esquerda .. 1 direita
  gain?: number; // multiplicador 0..1.5
  seed?: number; // variação determinística
  surface?: Surface; // step/land/skid: material do chão
  speed?: number; // step/skid: velocidade horizontal (ganho/duração)
  side?: -1 | 1; // step: pé esquerdo/direito (pan alternado sutil)
}

export interface ToneVoice {
  kind: 'tone'; wave: OscillatorType;
  freq: number; freqEnd?: number;
  /** Pontos [tempoRelativo 0..1, freq] para curvas (boing, robô). */
  curve?: [number, number][];
  delay: number; dur: number; gain: number; pan: number; reverb: number;
}
export interface NoiseVoice {
  kind: 'noise'; filter: BiquadFilterType;
  filterFreq: number; filterFreqEnd?: number; q: number;
  delay: number; dur: number; gain: number; pan: number; reverb: number;
}
export type VoiceSpec = ToneVoice | NoiseVoice;

export interface SfxPlan {
  name: UltraSfxName;
  priority: number;
  voices: VoiceSpec[];
  totalDur: number;
  duck: { amount: number; dur: number };
}

const F = (hz: number) => clamp(hz, 24, 16000);
const tone = (
  wave: OscillatorType, freq: number, delay: number, dur: number, gain: number,
  extra: Partial<ToneVoice> = {},
): ToneVoice => ({
  kind: 'tone', wave, freq: F(freq), delay: Math.max(0, delay),
  dur: clamp(dur, 0.02, 4), gain: clamp(gain, 0, 0.9),
  pan: clamp(extra.pan ?? 0, -1, 1), reverb: clamp01(extra.reverb ?? 0.12),
  ...(extra.freqEnd !== undefined ? { freqEnd: F(extra.freqEnd) } : {}),
  ...(extra.curve ? { curve: extra.curve.map(([t, f]) => [clamp01(t), F(f)] as [number, number]) } : {}),
});
const noise = (
  filter: BiquadFilterType, filterFreq: number, delay: number, dur: number, gain: number,
  extra: Partial<NoiseVoice> = {},
): NoiseVoice => ({
  kind: 'noise', filter, filterFreq: F(filterFreq), q: clamp(extra.q ?? 0.8, 0.1, 18),
  delay: Math.max(0, delay), dur: clamp(dur, 0.02, 4), gain: clamp(gain, 0, 0.9),
  pan: clamp(extra.pan ?? 0, -1, 1), reverb: clamp01(extra.reverb ?? 0.05),
  ...(extra.filterFreqEnd !== undefined ? { filterFreqEnd: F(extra.filterFreqEnd) } : {}),
});
const bell = (midi: number, delay: number, dur: number, gain: number, pan = 0): VoiceSpec[] => [
  tone('sine', midiToFreq(midi), delay, dur, gain, { pan, reverb: 0.35 }),
  tone('sine', midiToFreq(midi + 12), delay, dur * 0.45, gain * 0.35, { pan, reverb: 0.3 }),
  tone('sine', midiToFreq(midi + 19), delay, dur * 0.25, gain * 0.12, { pan, reverb: 0.25 }),
];

/** Beeps expressivos do robô: contorno melódico = emoção, sem voz gravada. */
export const ROBOT_PATTERNS: Record<RobotEmotion, { midi: number; delay: number; dur: number; bend: number }[]> = {
  greeting: [ // sobe e acena
    { midi: 76, delay: 0, dur: 0.09, bend: 2 }, { midi: 81, delay: 0.1, dur: 0.09, bend: 2 },
    { midi: 88, delay: 0.2, dur: 0.16, bend: -1 },
  ],
  happy: [ // arpejo saltitante
    { midi: 79, delay: 0, dur: 0.08, bend: 3 }, { midi: 84, delay: 0.09, dur: 0.08, bend: 3 },
    { midi: 88, delay: 0.18, dur: 0.08, bend: 3 }, { midi: 91, delay: 0.27, dur: 0.18, bend: 0 },
  ],
  curious: [ // pergunta: termina subindo
    { midi: 74, delay: 0, dur: 0.1, bend: 0 }, { midi: 74, delay: 0.14, dur: 0.1, bend: 1 },
    { midi: 79, delay: 0.28, dur: 0.2, bend: 4 },
  ],
  thinking: [ // bipes curtos e espaçados, processando
    { midi: 84, delay: 0, dur: 0.05, bend: 0 }, { midi: 84, delay: 0.16, dur: 0.05, bend: 0 },
    { midi: 81, delay: 0.32, dur: 0.05, bend: 0 }, { midi: 86, delay: 0.52, dur: 0.12, bend: 2 },
  ],
  surprised: [ // salto de oitava com vibrato implícito na curva
    { midi: 72, delay: 0, dur: 0.07, bend: 12 }, { midi: 91, delay: 0.1, dur: 0.07, bend: -3 },
    { midi: 93, delay: 0.19, dur: 0.16, bend: -2 },
  ],
  sad: [ // desce devagar
    { midi: 76, delay: 0, dur: 0.16, bend: -2 }, { midi: 72, delay: 0.18, dur: 0.16, bend: -2 },
    { midi: 67, delay: 0.36, dur: 0.3, bend: -3 },
  ],
};

/** Suspense do pedra-papel-tesoura: cada "já" sobe e aperta o coração. */
export function rpsSuspensePattern(step: number): { midi: number; heartbeat: boolean } {
  const s = Math.round(clamp(step, 0, 2));
  return { midi: 69 + s * 4, heartbeat: s >= 1 };
}

/** Melodias originais de vitória/derrota (midi, atraso, duração). */
export const VICTORY_MELODY: [number, number, number][] = [
  [72, 0, 0.16], [76, 0.13, 0.16], [79, 0.26, 0.16], [84, 0.39, 0.34],
  [79, 0.66, 0.14], [84, 0.8, 0.14], [88, 0.94, 0.6],
];
export const DEFEAT_MELODY: [number, number, number][] = [
  [69, 0, 0.24], [65, 0.22, 0.24], [62, 0.44, 0.24], [57, 0.66, 0.7],
];

/**
 * Monta o plano sonoro de um efeito (puro e determinístico dado o seed).
 * A engine só renderiza; o harness valida frequências/ganhos/durações.
 */
export function planSfx(name: UltraSfxName, opts: UltraPlayOptions = {}): SfxPlan {
  const rand = seededRandom(opts.seed ?? 7);
  const vary = (base: number, amt: number) => base * (1 + (rand() * 2 - 1) * amt);
  const pan = clamp(opts.pan ?? 0, -1, 1);
  const g = clamp(opts.gain ?? 1, 0, 1.5);
  const voices: VoiceSpec[] = [];
  const add = (...vs: VoiceSpec[]) => voices.push(...vs);

  switch (name) {
    case 'jump': case 'doubleJump': {
      const p = jumpPitch({ velocity: opts.velocity, height: opts.height, double: name === 'doubleJump' });
      add(
        tone('sine', p.from, 0, p.dur, 0.16 * g, { freqEnd: p.to, pan, reverb: 0.08 }),
        tone('square', p.from * 2, 0, p.dur * 0.7, 0.028 * g, { freqEnd: p.to * 2, pan }),
        noise('bandpass', 900, 0, p.dur * 0.8, 0.02 * g, { filterFreqEnd: 2600, q: 1.2, pan }),
      );
      if (name === 'doubleJump') add(...bell(91, 0.05, 0.22, 0.05 * g, pan));
      break;
    }
    case 'step': {
      const prof = SURFACE_PROFILES[opts.surface ?? 'grass'];
      const sg = stepGainForSpeed(opts.speed ?? 3) * g;
      const stepPan = opts.pan !== undefined ? pan : (opts.side ?? 1) * 0.14;
      add(noise(prof.filter, vary(prof.freq, 0.18), 0, prof.dur, prof.gain * sg,
        { q: prof.q, pan: stepPan, reverb: prof.reverb }));
      add(tone('sine', vary(prof.thump, 0.08), 0, prof.dur * 0.9, prof.gain * 0.55 * sg,
        { freqEnd: prof.thump * 0.55, pan: stepPan, reverb: prof.reverb * 0.5 }));
      if (opts.surface === 'leaves' || opts.surface === 'sand')
        add(noise('highpass', 3800, 0.02, prof.dur * 0.7, prof.gain * 0.35 * sg, { pan: stepPan }));
      break;
    }
    case 'land': {
      const l = landIntensity(opts.fallSpeed ?? 6);
      const prof = SURFACE_PROFILES[opts.surface ?? 'grass'];
      add(
        tone('sine', l.freq, 0, l.dur, l.gain * g, { freqEnd: l.freq * 0.45, pan, reverb: 0.04 + prof.reverb * 0.4 }),
        noise(prof.filter, vary(prof.freq, 0.15), 0, l.dur * 0.8, (0.03 + 0.09 * l.intensity) * g, { q: prof.q, pan, reverb: prof.reverb }),
      );
      if (l.hard) add(tone('sine', 55, 0, 0.3, 0.2 * g, { freqEnd: 34, pan }));
      break;
    }
    case 'collect': {
      const kind = opts.kind ?? 'banana';
      const { midi, step } = collectNote(opts.combo ?? 0, kind);
      const altPan = opts.pan !== undefined ? pan : (step % 2 === 0 ? -0.18 : 0.18);
      add(...bell(midi, 0, 0.42, 0.16 * g, altPan));
      add(tone('triangle', midiToFreq(midi - 12), 0, 0.18, 0.05 * g, { pan: altPan }));
      if (step > 0 && step % 5 === 0) { // marco de combo: acorde de festa
        add(...bell(midi + 4, 0.06, 0.4, 0.07 * g, altPan), ...bell(midi + 7, 0.12, 0.45, 0.07 * g, altPan));
      }
      break;
    }
    case 'stomp': {
      const { freq } = stompPitch(opts.chain ?? 0);
      add(
        tone('triangle', freq * 1.6, 0, 0.16, 0.2 * g, { freqEnd: freq * 0.4, pan }),
        noise('lowpass', 1200, 0, 0.1, 0.1 * g, { pan }),
        tone('square', freq * 0.8, 0.1, 0.15, 0.06 * g, { freqEnd: freq * 1.8, pan }), // impulso de volta
      );
      break;
    }
    case 'shoot':
      add(
        tone('square', vary(940, 0.05), 0, 0.15, 0.07 * g, { freqEnd: 220, pan }),
        noise('bandpass', 2400, 0, 0.09, 0.035 * g, { filterFreqEnd: 700, q: 1.5, pan }),
      );
      break;
    case 'hit': case 'bossHit': {
      const big = name === 'bossHit';
      add(
        tone('triangle', big ? 320 : 700, 0, big ? 0.28 : 0.12, (big ? 0.22 : 0.13) * g,
          { freqEnd: big ? 70 : 260, pan }),
        noise('lowpass', big ? 900 : 1800, 0, big ? 0.22 : 0.08, 0.09 * g, { pan }),
      );
      if (big) add(tone('sawtooth', 98, 0, 0.3, 0.1 * g, { freqEnd: 49, pan }));
      break;
    }
    case 'hurt':
      add(
        tone('sawtooth', 540, 0, 0.32, 0.13 * g, { freqEnd: 120, pan }),
        tone('sawtooth', 572, 0, 0.32, 0.07 * g, { freqEnd: 127, pan }), // 2ª menor: aspereza
        noise('bandpass', 1600, 0, 0.18, 0.06 * g, { filterFreqEnd: 500, pan }),
      );
      break;
    case 'bump':
      add(
        tone('triangle', 150, 0, 0.12, 0.16 * g, { freqEnd: 68, pan }),
        noise('lowpass', 520, 0, 0.07, 0.07 * g, { pan }),
      );
      break;
    case 'skid': { // derrapagem macia: entra e sai sem clique, mais longa/grave correndo
      const sp = clamp01(Math.abs(opts.speed ?? 5) / 7.2);
      const prof = SURFACE_PROFILES[opts.surface ?? 'grass'];
      add(noise('bandpass', vary(1500 + 700 * sp, 0.12), 0, 0.16 + 0.14 * sp,
        (0.028 + 0.035 * sp) * g, { filterFreqEnd: 750 + 350 * sp, q: 1.8, pan, reverb: prof.reverb }));
      add(noise(prof.filter, prof.freq, 0.02, 0.12 + 0.08 * sp, 0.02 * g, { q: prof.q, pan }));
      break;
    }
    case 'spring': { // boing: curva sobe, passa do ponto e assenta
      const base = vary(300, 0.04);
      add(tone('sine', base, 0, 0.34, 0.15 * g, {
        pan, curve: [[0, base], [0.35, base * 3.1], [0.6, base * 2.2], [0.82, base * 2.7], [1, base * 2.5]],
      }));
      add(...bell(88, 0.16, 0.25, 0.05 * g, pan));
      break;
    }
    case 'powerup': case 'star': {
      const base = name === 'star' ? 84 : 72;
      for (let i = 0; i < 6; i++) {
        const midi = base + COLLECT_SCALE[i % 5] + 12 * Math.floor(i / 5);
        add(...bell(midi, i * 0.07, 0.35, 0.09 * g, pan));
      }
      break;
    }
    case 'checkpoint': case 'flag': {
      const notes = name === 'flag' ? [72, 76, 79, 84, 88, 84] : [72, 76, 79, 84];
      notes.forEach((midi, i) => add(...bell(midi, i * 0.09, 0.55, 0.11 * g, pan)));
      if (name === 'flag') {
        [72, 76, 79, 84].forEach((midi) =>
          add(tone('triangle', midiToFreq(midi), notes.length * 0.09 + 0.05, 0.9, 0.06 * g, { pan, reverb: 0.4 })));
        add(noise('highpass', 6000, 0.1, 0.5, 0.02 * g, { pan })); // bandeira tremulando
      }
      break;
    }
    case 'robot': {
      const pattern = ROBOT_PATTERNS[opts.emotion ?? 'greeting'];
      for (const n of pattern) {
        add(tone('square', midiToFreq(n.midi), n.delay, n.dur, 0.045 * g,
          { freqEnd: midiToFreq(n.midi + n.bend), pan, reverb: 0.18 }));
        add(tone('sine', midiToFreq(n.midi), n.delay, n.dur, 0.09 * g,
          { freqEnd: midiToFreq(n.midi + n.bend), pan, reverb: 0.18 }));
      }
      break;
    }
    case 'rpsSuspense': {
      const { midi, heartbeat } = rpsSuspensePattern(opts.step ?? 0);
      add(tone('triangle', midiToFreq(midi), 0, 0.14, 0.14 * g, { pan, reverb: 0.25 }));
      add(noise('bandpass', 3000, 0, 0.06, 0.03 * g, { pan })); // mão balançando
      if (heartbeat) {
        add(tone('sine', 58, 0, 0.16, 0.22 * g, { freqEnd: 40, pan }));
        add(tone('sine', 52, 0.17, 0.13, 0.15 * g, { freqEnd: 38, pan }));
      }
      break;
    }
    case 'rpsReveal': {
      // Textura da escolha + veredito harmônico.
      if (opts.choice === 'pedra') {
        add(tone('sine', 110, 0, 0.3, 0.24 * g, { freqEnd: 48, pan }));
        add(noise('lowpass', 700, 0, 0.16, 0.1 * g, { pan }));
      } else if (opts.choice === 'papel') {
        add(noise('bandpass', 1200, 0, 0.32, 0.09 * g, { filterFreqEnd: 3800, q: 1.1, pan }));
      } else if (opts.choice === 'tesoura') {
        add(noise('highpass', 5200, 0, 0.05, 0.09 * g, { pan }));
        add(noise('highpass', 6200, 0.09, 0.05, 0.09 * g, { pan }));
        add(tone('square', 2900, 0, 0.06, 0.03 * g, { freqEnd: 2100, pan }));
      }
      const outcome = opts.outcome ?? 'empate';
      if (outcome === 'vitoria') [79, 84, 88].forEach((m, i) => add(...bell(m, 0.16 + i * 0.09, 0.5, 0.11 * g, pan)));
      else if (outcome === 'derrota') [72, 69, 65].forEach((m, i) =>
        add(tone('triangle', midiToFreq(m), 0.16 + i * 0.13, 0.34, 0.1 * g, { pan, reverb: 0.3 })));
      else [76, 76].forEach((m, i) => add(...bell(m, 0.16 + i * 0.16, 0.3, 0.08 * g, pan)));
      break;
    }
    case 'victory': {
      for (const [midi, delay, dur] of VICTORY_MELODY) {
        add(tone('square', midiToFreq(midi), delay, dur, 0.055 * g, { pan, reverb: 0.3 }));
        add(...bell(midi, delay, dur + 0.25, 0.1 * g, pan));
      }
      [60, 64, 67, 72].forEach((midi) =>
        add(tone('triangle', midiToFreq(midi), 0.94, 1.1, 0.07 * g, { pan, reverb: 0.45 })));
      for (let i = 0; i < 5; i++) // chuva de brilho (tom puro: sino já soou)
        add(tone('sine', midiToFreq(91 + COLLECT_SCALE[i]), 1.0 + i * 0.09, 0.4, 0.05 * g,
          { pan: -0.5 + i * 0.25, reverb: 0.4 }));
      break;
    }
    case 'defeat': {
      for (const [midi, delay, dur] of DEFEAT_MELODY) {
        add(tone('triangle', midiToFreq(midi), delay, dur + 0.15, 0.13 * g,
          { freqEnd: midiToFreq(midi - 1), pan, reverb: 0.35 }));
      }
      add(tone('sine', 65, 0.66, 0.9, 0.16 * g, { freqEnd: 41, pan }));
      break;
    }
    case 'countdown':
      add(tone('sine', 660 + 110 * clamp(opts.step ?? 0, 0, 2), 0, 0.16, 0.14 * g, { pan, reverb: 0.2 }));
      break;
    case 'go':
      add(...bell(88, 0, 0.55, 0.14 * g, pan));
      add(tone('square', midiToFreq(76), 0, 0.3, 0.05 * g, { pan }));
      break;
    case 'uiClick':
      add(tone('sine', vary(1250, 0.03), 0, 0.06, 0.07 * g, { freqEnd: 900, pan, reverb: 0.05 }));
      break;
    case 'uiBack':
      add(tone('sine', 820, 0, 0.09, 0.07 * g, { freqEnd: 520, pan, reverb: 0.05 }));
      break;
    case 'fall':
      add(tone('triangle', 720, 0, 0.6, 0.11 * g, { freqEnd: 85, pan, reverb: 0.3 }));
      add(noise('bandpass', 1400, 0, 0.55, 0.03 * g, { filterFreqEnd: 300, pan }));
      break;
    case 'splash':
      add(noise('lowpass', 2400, 0, 0.3, 0.12 * g, { filterFreqEnd: 500, pan }));
      add(tone('sine', 420, 0, 0.18, 0.07 * g, { freqEnd: 180, pan }));
      break;
    case 'moonTravel': { // viagem do robô: whoosh longo + subida + estrelas
      add(noise('bandpass', 400, 0, 1.5, 0.11 * g, { filterFreqEnd: 4200, q: 1.4, pan, reverb: 0.4 }));
      add(tone('sine', 220, 0, 1.5, 0.09 * g, { freqEnd: 1760, pan, reverb: 0.4 }));
      for (let i = 0; i < 6; i++)
        add(...bell(84 + COLLECT_SCALE[i % 5] + (i > 4 ? 12 : 0), 0.25 + i * 0.18, 0.45, 0.05 * g, -0.6 + i * 0.24));
      break;
    }
    case 'breakBlock':
      add(noise('lowpass', 1600, 0, 0.18, 0.13 * g, { filterFreqEnd: 400, pan }));
      add(tone('triangle', 240, 0, 0.14, 0.12 * g, { freqEnd: 90, pan }));
      add(noise('highpass', 4500, 0.05, 0.12, 0.04 * g, { pan })); // caquinhos
      break;
    default:
      break;
  }

  const priority = SFX_LIMITS[name].priority;
  return {
    name, priority, voices,
    totalDur: voices.reduce((m, v) => Math.max(m, v.delay + v.dur), 0),
    duck: duckFor(priority),
  };
}

// ------------------------------------------------------------ a engine

export interface UltraAudioOptions {
  /** Contexto compartilhado (ex.: o da trilha). Sem ele, cria o próprio. */
  context?: AudioContext;
  /** Fábrica de contexto (testes/SSR). Padrão: window.AudioContext. */
  contextFactory?: () => AudioContext | null;
  /** Storage do mudo/volume (testes). Padrão: localStorage. */
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  /** Sobrescreve o mudo inicial (senão lê o persistido). */
  muted?: boolean;
  volume?: number; // 0..1
  /** Chamado a cada duck: abaixe a música externa (amount 0..1, dur s). */
  onDuck?: (amount: number, dur: number) => void;
  /** Sobrescreve a detecção de aba oculta (testes). */
  isHidden?: () => boolean;
  /** Teto de vozes simultâneas (padrão: detectado pelo aparelho). */
  maxVoices?: number;
}

interface LiveVoice {
  info: ActiveVoiceInfo;
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodeCount: number;
}

const detectVoiceHints = () => {
  try {
    if (typeof navigator === 'undefined') return {};
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    return {
      coarsePointer: typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches,
      hardwareConcurrency: nav.hardwareConcurrency, deviceMemory: nav.deviceMemory,
      saveData: nav.connection?.saveData,
    };
  } catch { return {}; }
};
const defaultStorage = (): UltraAudioOptions['storage'] => {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
};

export class UltraAudio {
  private ctx: AudioContext | null = null;
  private ownContext = false;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private duckGain: GainNode | null = null; // música externa passa por aqui
  private reverbIn: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private voices = new Map<number, LiveVoice>();
  private nextId = 1;
  private lastPlayAt = new Map<UltraSfxName, number>();
  private seedCounter = 1;
  private muted: boolean;
  private volume: number;
  private wantStarted = false;
  private visibilityHandler: (() => void) | null = null;
  private readonly opts: UltraAudioOptions;
  private onDuck: UltraAudioOptions['onDuck'];
  private readonly maxVoices: number;
  private ambientScene: AmbientScene = 'off';
  private ambientIntensity = 0.5;
  private ambientNodes: { gain: GainNode; sources: AudioScheduledSourceNode[]; leafGain: GainNode; windGain: GainNode; humGain: GainNode; windFilter: BiquadFilterNode; hum: OscillatorNode } | null = null;
  private chirpTimer: ReturnType<typeof setInterval> | null = null;
  private chirpSeed = 11;

  constructor(opts: UltraAudioOptions = {}) {
    this.opts = opts;
    this.onDuck = opts.onDuck;
    const storage = opts.storage !== undefined ? opts.storage : defaultStorage();
    let persistedMuted: string | null = null;
    let persistedVolume: string | null = null;
    try {
      persistedMuted = storage?.getItem(MUTED_STORAGE_KEY) ?? null;
      persistedVolume = storage?.getItem(VOLUME_STORAGE_KEY) ?? null;
    } catch { /* storage bloqueado: segue com padrão */ }
    this.muted = opts.muted ?? parseMuted(persistedMuted);
    const pv = persistedVolume === null ? NaN : Number(persistedVolume);
    this.volume = clamp01(opts.volume ?? (Number.isFinite(pv) ? pv : 0.9));
    this.maxVoices = Math.round(clamp(opts.maxVoices ?? voiceCapFor(detectVoiceHints()), 6, MAX_VOICES));
  }
  get voiceCap(): number { return this.maxVoices; }

  get isMuted(): boolean { return this.muted; }
  get isStarted(): boolean { return this.ctx !== null; }
  get activeVoiceCount(): number { return this.voices.size; }
  /** Contexto atual (para rotear a música pelo mesmo relógio), ou null. */
  get context(): AudioContext | null { return this.ctx; }
  /**
   * Ganho de ducking exposto: conecte a saída da música aqui
   * (`musicSource.connect(audio.musicDuckGain)`) e ela abaixa sozinha
   * nos efeitos importantes, já passando pelo compressor/limiter.
   * Null antes de ensureStarted().
   */
  get musicDuckGain(): GainNode | null { return this.duckGain; }

  setOnDuck(cb: UltraAudioOptions['onDuck']): void { this.onDuck = cb; }

  /** Só chamar a partir de gesto do usuário (política de autoplay). */
  ensureStarted(): boolean {
    this.wantStarted = true;
    try {
      if (this.hidden()) { this.installVisibility(); return false; }
      if (!this.ctx) {
        const ctx = this.opts.context ?? this.createContext();
        if (!ctx) return false;
        this.ctx = ctx;
        this.ownContext = !this.opts.context;
        this.buildGraph(ctx);
        this.installVisibility();
      }
      this.resume();
      if (this.ambientScene !== 'off' && !this.ambientNodes) {
        this.buildAmbience(); this.applyAmbientProfile(); this.restartChirps();
      }
      return true;
    } catch { return false; }
  }

  /** Destrava contexto suspenso sem despejar backlog (nada fica na fila). */
  resume(): void {
    if (!this.ctx) { if (this.wantStarted) this.ensureStarted(); return; }
    if (this.hidden()) return;
    this.pruneVoices();
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
  }

  setMuted(muted: boolean, persist = true): void {
    this.muted = muted;
    if (persist) this.persist(MUTED_STORAGE_KEY, muted ? '1' : '0');
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : volumeToGain(this.volume), this.ctx.currentTime, 0.03);
    }
    if (muted) this.stopAllVoices(); // silêncio imediato, sem cauda fantasma
  }
  toggleMuted(): boolean { this.setMuted(!this.muted); return this.muted; }

  setVolume(volume: number, persist = true): void {
    this.volume = clamp01(volume);
    if (persist) this.persist(VOLUME_STORAGE_KEY, String(this.volume));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(volumeToGain(this.volume), this.ctx.currentTime, 0.03);
    }
  }
  getVolume(): number { return this.volume; }

  /** Roteia uma fonte de música externa pelo ducking + master. */
  attachMusicSource(source: AudioNode): boolean {
    try {
      if (!this.ensureStarted() || !this.duckGain) return false;
      source.connect(this.duckGain);
      return true;
    } catch { return false; }
  }

  /**
   * Toca um efeito. Retorna false (sem enfileirar nada) se mudo, aba
   * oculta, em cooldown ou sem voz disponível — voltar do segundo
   * plano nunca despeja sons atrasados.
   */
  play(name: UltraSfxName, playOpts: UltraPlayOptions = {}): boolean {
    try {
      if (this.muted || this.hidden()) return false;
      if (!this.ensureStarted() || !this.ctx || !this.sfxBus) return false;
      const now = this.ctx.currentTime;
      const limits = SFX_LIMITS[name];
      if (!limits) return false;
      if (!cooldownReady(this.lastPlayAt.get(name), now * 1000, limits.cooldownMs)) return false;

      const plan = planSfx(name, { seed: this.seedCounter++, ...playOpts });
      this.pruneVoices();
      const decision = decideAdmission(
        [...this.voices.values()].map((v) => v.info),
        { name, priority: plan.priority }, now, this.maxVoices,
      );
      if (!decision.admit) return false;
      const liveNodes = [...this.voices.values()].reduce((s, v) => s + v.nodeCount, 0);
      const nodeCap = Math.round(MAX_NODES * (this.maxVoices / MAX_VOICES));
      if (liveNodes + plan.voices.length > nodeCap && plan.priority < 8) return false;
      for (const id of decision.steal) this.stopVoice(id);

      this.render(plan, now + 0.001);
      this.lastPlayAt.set(name, now * 1000);
      if (plan.duck.amount > 0) this.applyDuck(plan.duck.amount, plan.duck.dur);
      return true;
    } catch { return false; }
  }

  // Atalhos semânticos (API de integração principal) -------------------
  jump(o: { velocity?: number; height?: number; pan?: number } = {}): boolean { return this.play('jump', o); }
  doubleJump(o: { velocity?: number; height?: number; pan?: number } = {}): boolean { return this.play('doubleJump', o); }
  land(o: { fallSpeed?: number; pan?: number; surface?: Surface } = {}): boolean { return this.play('land', o); }
  step(o: { surface?: Surface; speed?: number; side?: -1 | 1; pan?: number } = {}): boolean { return this.play('step', o); }
  collect(o: { combo?: number; kind?: CollectKind; pan?: number } = {}): boolean { return this.play('collect', o); }
  stomp(o: { chain?: number; pan?: number } = {}): boolean { return this.play('stomp', o); }
  shoot(o: { pan?: number } = {}): boolean { return this.play('shoot', o); }
  hit(o: { pan?: number } = {}): boolean { return this.play('hit', o); }
  hurt(o: { pan?: number } = {}): boolean { return this.play('hurt', o); }
  bump(o: { pan?: number } = {}): boolean { return this.play('bump', o); }
  skid(o: { pan?: number; speed?: number; surface?: Surface } = {}): boolean { return this.play('skid', o); }
  spring(o: { pan?: number } = {}): boolean { return this.play('spring', o); }
  powerup(o: { pan?: number } = {}): boolean { return this.play('powerup', o); }
  checkpoint(o: { pan?: number } = {}): boolean { return this.play('checkpoint', o); }
  flag(o: { pan?: number } = {}): boolean { return this.play('flag', o); }
  robot(emotion: RobotEmotion = 'greeting', o: { pan?: number } = {}): boolean {
    return this.play('robot', { emotion, ...o });
  }
  rpsSuspense(step: number, o: { pan?: number } = {}): boolean { return this.play('rpsSuspense', { step, ...o }); }
  rpsReveal(outcome: RpsOutcomeName, choice?: RpsChoiceName, o: { pan?: number } = {}): boolean {
    return this.play('rpsReveal', { outcome, choice, ...o });
  }
  victory(): boolean { return this.play('victory'); }
  defeat(): boolean { return this.play('defeat'); }
  countdown(step: number): boolean { return this.play('countdown', { step }); }
  go(): boolean { return this.play('go'); }
  uiClick(): boolean { return this.play('uiClick'); }
  uiBack(): boolean { return this.play('uiBack'); }
  fall(): boolean { return this.play('fall'); }
  splash(o: { pan?: number } = {}): boolean { return this.play('splash', o); }
  moonTravel(): boolean { return this.play('moonTravel'); }
  star(o: { pan?: number } = {}): boolean { return this.play('star', o); }
  breakBlock(o: { pan?: number } = {}): boolean { return this.play('breakBlock', o); }
  bossHit(o: { pan?: number } = {}): boolean { return this.play('bossHit', o); }

  /**
   * Ambiente contínuo da cena (selva/Lua/chefe): 3 nós persistentes
   * (vento, folhas, hum) + chirps esparsos. Não usa o pool de SFX,
   * respeita mudo/aba oculta e nunca enfileira chirp atrasado.
   */
  setAmbience(scene: AmbientScene, intensity = 0.5): void {
    this.ambientScene = scene;
    this.ambientIntensity = clamp01(intensity);
    if (scene === 'off') { this.stopAmbience(); return; }
    if (!this.ensureStarted() || !this.ctx || !this.master) return;
    this.buildAmbience();
    this.applyAmbientProfile();
    this.restartChirps();
  }
  get ambience(): AmbientScene { return this.ambientScene; }

  private buildAmbience(): void {
    if (this.ambientNodes || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const gain = ctx.createGain(); gain.gain.value = 1; gain.connect(this.master);
    const sources: AudioScheduledSourceNode[] = [];
    // Vento: ruído marrom em loop + filtro varrido por LFO lento.
    const windBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const wd = windBuf.getChannelData(0); let last = 0; const wr = seededRandom(4242);
    for (let i = 0; i < wd.length; i++) { last = (last + 0.02 * (wr() * 2 - 1)) / 1.02; wd[i] = last * 3.2; }
    const wind = ctx.createBufferSource(); wind.buffer = windBuf; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.Q.value = 0.55;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(gain); wind.start(); sources.push(wind);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 130;
    lfo.connect(lfoGain).connect(windFilter.frequency); lfo.start(); sources.push(lfo);
    // Folhas/insetos: ruído agudo bem baixo (some na Lua).
    const leaf = this.noiseSrc(ctx);
    const leafFilter = ctx.createBiquadFilter(); leafFilter.type = 'highpass'; leafFilter.frequency.value = 5200;
    const leafGain = ctx.createGain(); leafGain.gain.value = 0;
    leaf.connect(leafFilter).connect(leafGain).connect(gain); leaf.start(); sources.push(leaf);
    // Hum grave (caverna/chefe/Lua): seno puro, quase subliminar.
    const hum = ctx.createOscillator(); hum.type = 'sine'; hum.frequency.value = 55;
    const humGain = ctx.createGain(); humGain.gain.value = 0;
    hum.connect(humGain).connect(gain); hum.start(); sources.push(hum);
    this.ambientNodes = { gain, sources, leafGain, windGain, humGain, windFilter, hum };
  }

  private applyAmbientProfile(): void {
    if (!this.ambientNodes || !this.ctx) return;
    const prof = ambientProfile(this.ambientScene, this.ambientIntensity);
    const t = this.ctx.currentTime;
    const ramp = (param: AudioParam, v: number) => param.setTargetAtTime(v, t, 1.1); // crossfade lento, sem clique
    ramp(this.ambientNodes.windGain.gain, prof.windGain);
    ramp(this.ambientNodes.leafGain.gain, prof.leafGain);
    ramp(this.ambientNodes.humGain.gain, prof.humGain);
    ramp(this.ambientNodes.windFilter.frequency, prof.windFreq);
    if (prof.humFreq > 0) this.ambientNodes.hum.frequency.setTargetAtTime(prof.humFreq, t, 0.8);
  }

  private restartChirps(): void {
    if (this.chirpTimer) { clearInterval(this.chirpTimer); this.chirpTimer = null; }
    const prof = ambientProfile(this.ambientScene, this.ambientIntensity);
    if (!prof.chirpEveryMs || typeof setInterval === 'undefined') return;
    this.chirpTimer = setInterval(() => {
      // Um chirp por vez, só se visível e com som: nada de backlog.
      if (this.muted || this.hidden() || !this.ctx || !this.master) return;
      const rand = seededRandom(this.chirpSeed += 17);
      if (rand() < 0.35) return; // silêncio também é ambiente
      try {
        const ctx = this.ctx; const t = ctx.currentTime + 0.02;
        const moon = this.ambientScene === 'moon';
        const base = moon ? 1560 + rand() * 500 : 2300 + rand() * 1400;
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * (moon ? 0.82 : 1.28), t + 0.09);
        osc.frequency.exponentialRampToValueAtTime(base * 0.94, t + 0.17);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(prof.chirpGain, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (moon ? 0.42 : 0.2));
        let out: AudioNode = g;
        if (typeof ctx.createStereoPanner === 'function') {
          const pan = ctx.createStereoPanner(); pan.pan.value = rand() * 1.4 - 0.7;
          g.connect(pan); out = pan;
        }
        osc.connect(g); out.connect(this.master);
        osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch { /* ok */ } };
        osc.start(t); osc.stop(t + 0.5);
      } catch { /* enfeite */ }
    }, prof.chirpEveryMs);
  }

  private stopAmbience(): void {
    if (this.chirpTimer) { clearInterval(this.chirpTimer); this.chirpTimer = null; }
    if (!this.ambientNodes || !this.ctx) { this.ambientNodes = null; return; }
    const nodes = this.ambientNodes; this.ambientNodes = null;
    const t = this.ctx.currentTime;
    try {
      nodes.gain.gain.setTargetAtTime(0, t, 0.25);
      for (const src of nodes.sources) { try { src.stop(t + 1); } catch { /* já parou */ } }
    } catch { /* enfeite */ }
  }

  dispose(): void {
    this.stopAmbience();
    this.ambientScene = 'off';
    this.stopAllVoices();
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    this.wantStarted = false;
    if (this.ctx && this.ownContext) void this.ctx.close().catch(() => undefined);
    this.ctx = null; this.master = null; this.sfxBus = null;
    this.duckGain = null; this.reverbIn = null; this.noiseBuffer = null;
    this.lastPlayAt.clear();
  }

  // ---------------------------------------------------------- internos

  private hidden(): boolean {
    if (this.opts.isHidden) return this.opts.isHidden();
    return typeof document !== 'undefined' && document.hidden;
  }

  private persist(key: string, value: string): void {
    try {
      const storage = this.opts.storage !== undefined ? this.opts.storage : defaultStorage();
      storage?.setItem(key, value);
    } catch { /* sem persistência, sem problema */ }
  }

  private createContext(): AudioContext | null {
    if (this.opts.contextFactory) return this.opts.contextFactory();
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return AC ? new AC() : null;
  }

  private buildGraph(ctx: AudioContext): void {
    // Cadeia: sfx/música -> master (volume/mudo) -> compressor de cola
    // -> limiter (compressor rápido de teto) -> destino. Nada clipa,
    // mesmo com coleta + pisada + fanfarra ao mesmo tempo.
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : volumeToGain(this.volume);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -18; glue.knee.value = 18; glue.ratio.value = 4;
    glue.attack.value = 0.004; glue.release.value = 0.18;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2.5; limiter.knee.value = 0; limiter.ratio.value = 20;
    limiter.attack.value = 0.001; limiter.release.value = 0.08;
    this.master.connect(glue).connect(limiter).connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9;
    this.sfxBus.connect(this.master);

    this.duckGain = ctx.createGain();
    this.duckGain.gain.value = 1;
    this.duckGain.connect(this.master);

    // Reverb procedural: impulso de ruído com decaimento exponencial
    // (sala pequena e brilhante). Gerado uma vez, reusado para sempre.
    const convolver = ctx.createConvolver();
    const seconds = 1.4;
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const rand = seededRandom(1234);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        data[i] = (rand() * 2 - 1) * Math.pow(1 - i / data.length, 2.6);
      }
    }
    convolver.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    this.reverbIn = ctx.createGain();
    this.reverbIn.gain.value = 1;
    this.reverbIn.connect(convolver).connect(wet).connect(this.sfxBus);
  }

  private installVisibility(): void {
    if (this.visibilityHandler || typeof document === 'undefined') return;
    this.visibilityHandler = () => {
      if (document.hidden) {
        // Escondeu: corta as caudas e suspende (se o contexto é nosso).
        // Nada fica agendado para despejar na volta.
        if (this.chirpTimer) { clearInterval(this.chirpTimer); this.chirpTimer = null; }
        this.stopAllVoices();
        this.lastPlayAt.clear();
        if (this.ctx && this.ownContext && this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => undefined);
        }
      } else if (this.wantStarted) {
        this.resume(); // destrava + poda expiradas; sem backlog
        if (this.ambientScene !== 'off') { this.buildAmbience(); this.applyAmbientProfile(); this.restartChirps(); }
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  private applyDuck(amount: number, dur: number): void {
    try { this.onDuck?.(amount, dur); } catch { /* callback do jogo não quebra o áudio */ }
    if (!this.duckGain || !this.ctx) return;
    const t = this.ctx.currentTime;
    const param = this.duckGain.gain;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(duckTargetGain(amount), t, 0.015); // desce rápido
    param.setTargetAtTime(1, t + dur, 0.14); // volta macio
  }

  private pruneVoices(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [id, voice] of this.voices) {
      if (voice.info.endsAt <= now) this.voices.delete(id);
    }
  }

  private stopVoice(id: number): void {
    const voice = this.voices.get(id);
    if (!voice || !this.ctx) return;
    this.voices.delete(id);
    const t = this.ctx.currentTime;
    try {
      voice.gain.gain.cancelScheduledValues(t);
      voice.gain.gain.setTargetAtTime(0, t, 0.012); // fade curto: sem clique
      for (const src of voice.sources) { try { src.stop(t + 0.06); } catch { /* já parou */ } }
    } catch { /* enfeite */ }
  }

  private stopAllVoices(): void {
    for (const id of [...this.voices.keys()]) this.stopVoice(id);
  }

  private noiseSrc(ctx: AudioContext): AudioBufferSourceNode {
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      const rand = seededRandom(99);
      for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true; // envelope corta na duração; buffer único, sem GC
    return src;
  }

  private render(plan: SfxPlan, t0: number): void {
    const ctx = this.ctx!;
    const voiceGain = ctx.createGain();
    voiceGain.gain.value = 1;
    voiceGain.connect(this.sfxBus!);
    const sources: AudioScheduledSourceNode[] = [];
    const id = this.nextId++;
    let pending = plan.voices.length;

    const finishOne = () => {
      pending -= 1;
      if (pending <= 0) {
        this.voices.delete(id); // sai do pool ao terminar, sem esperar poda
        try { voiceGain.disconnect(); } catch { /* ok */ }
      }
    };

    for (const spec of plan.voices) {
      const t = t0 + spec.delay;
      const env = ctx.createGain();
      const attack = Math.min(0.01, spec.dur * 0.2);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(Math.max(spec.gain, 0.0002), t + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, t + spec.dur);

      // Saída: pan (se houver suporte) -> voz; send de reverb em paralelo.
      let out: AudioNode = env;
      if (spec.pan !== 0 && typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = spec.pan;
        env.connect(panner);
        out = panner;
      }
      out.connect(voiceGain);
      if (spec.reverb > 0 && this.reverbIn) {
        const send = ctx.createGain();
        send.gain.value = spec.reverb;
        out.connect(send).connect(this.reverbIn);
      }

      let src: AudioScheduledSourceNode;
      if (spec.kind === 'tone') {
        const osc = ctx.createOscillator();
        osc.type = spec.wave;
        if (spec.curve && spec.curve.length > 1) {
          osc.frequency.setValueAtTime(spec.curve[0][1], t);
          for (const [rel, f] of spec.curve.slice(1)) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(24, f), t + rel * spec.dur);
          }
        } else {
          osc.frequency.setValueAtTime(spec.freq, t);
          if (spec.freqEnd !== undefined) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(24, spec.freqEnd), t + spec.dur);
          }
        }
        osc.connect(env);
        src = osc;
      } else {
        const bufferSrc = this.noiseSrc(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = spec.filter;
        filter.frequency.setValueAtTime(spec.filterFreq, t);
        if (spec.filterFreqEnd !== undefined) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(24, spec.filterFreqEnd), t + spec.dur);
        }
        filter.Q.value = spec.q;
        bufferSrc.connect(filter).connect(env);
        src = bufferSrc;
        src.onended = () => { try { filter.disconnect(); } catch { /* ok */ } };
      }
      const prevEnded = src.onended;
      src.onended = (ev) => {
        try { prevEnded?.call(src, ev); } catch { /* ok */ }
        try { src.disconnect(); env.disconnect(); } catch { /* ok */ }
        finishOne();
      };
      sources.push(src);
      src.start(t);
      src.stop(t + spec.dur + 0.05);
    }

    this.voices.set(id, {
      info: {
        id, name: plan.name, priority: plan.priority,
        startedAt: t0, endsAt: t0 + plan.totalDur + 0.05,
      },
      gain: voiceGain, sources, nodeCount: plan.voices.length,
    });
  }
}

// ------------------------------------------------------- integração
//
// Game3D: UltraAudio é a única fonte de SFX/beeps (feel.playSfx e o
// AudioContext local saíram). Mudo é um estado só, sincronizado entre
// UltraAudio e Soundtrack na mesma chave; onDuck abaixa a trilha via
// Soundtrack.setDuck. Passos/ambiente/intensidade adaptativa são
// alimentados pelo loop (superfície, velocidade, chefão, Lua).
