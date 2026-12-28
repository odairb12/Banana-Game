// "Game feel" estilo plataforma 3D clássico (referência do Odair: Mario
// do Switch) — animações procedurais + efeitos sonoros sintetizados,
// zero assets. Módulo puro/testável: as curvas e as receitas de som não
// dependem de Three.js nem de DOM; só `playSfx` toca WebAudio.

export function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

/** Aproxima `current` de `target` no máximo `maxDelta` (aceleração/atrito). */
export function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(target, current + Math.abs(maxDelta));
  return Math.max(target, current - Math.abs(maxDelta));
}

export function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
}

/** 0 antes de `a`, 1 depois de `b`, curva suave (sem quina) no meio. */
export function smoothstep(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/**
 * Amortecimento exponencial independente da taxa de quadros: a pose
 * persegue o alvo sem nunca teleportar (era o "duro": cada troca de
 * estado — chão/ar, idle/corrida, derrapagem — entrava num quadro só).
 */
export function damp(current: number, target: number, rate: number, dt: number): number {
  if (!(dt > 0)) return current;
  return lerp(current, target, 1 - Math.exp(-Math.max(0, rate) * dt));
}

/** Como `damp`, mas pelo caminho angular mais curto (virar 180° gira, não pisca). */
export function dampAngle(current: number, target: number, rate: number, dt: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (dt > 0 ? 1 - Math.exp(-Math.max(0, rate) * dt) : 0);
}

export interface Spring { x: number; v: number }

/**
 * Mola subamortecida (follow-through): passa um pouco do alvo e volta,
 * como casca/braço de verdade. Integração semi-implícita estável.
 */
export function springStep(s: Spring, target: number, stiffness: number, damping: number, dt: number): Spring {
  const steps = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 120))));
  const h = Math.min(dt, 1 / 20) / steps;
  for (let i = 0; i < steps; i++) {
    s.v += ((target - s.x) * stiffness - s.v * damping) * h;
    s.x += s.v * h;
  }
  return s;
}

// ---------------------------------------------------------------- pose
export interface HeroPoseInput {
  /** Velocidade horizontal normalizada 0..1 (0 parado, 1 correndo). */
  speed01: number;
  onGround: boolean;
  /** Velocidade vertical (positiva subindo). */
  velY: number;
  /** Derrapando: input contrário ao movimento em velocidade alta. */
  skidding: boolean;
  /** Fase do ciclo de corrida (radianos, avança com a distância). */
  runPhase: number;
  /**
   * Squash de pouso (mola): 1 = acabou de pousar forte; pode ficar
   * levemente negativo no repique (overshoot) antes de assentar.
   */
  landSquash: number;
  time: number;
  /** 0 no chão → 1 no ar (amortecido por quem chama; padrão: seco). */
  airBlend?: number;
  /** 0 → 1 derrapando (amortecido por quem chama; padrão: seco). */
  skidBlend?: number;
  /** Antecipação 0..1: agacha um instante antes de esticar no pulo. */
  anticipation?: number;
}

export interface HeroPose {
  armL: number; armR: number; legL: number; legR: number;
  /** Inclinação do corpo para a frente (rad). */
  lean: number;
  /** Balanço lateral do corpo (rad): peso trocando de pé / idle vivo. */
  roll: number;
  /** Sobe-e-desce do corpo correndo (unidades). */
  bob: number;
  scaleX: number; scaleY: number;
}

/**
 * Pose-alvo contínua: nenhum canal troca de valor num quadro só.
 * Idle↔corrida mistura pela velocidade, subida↔queda mistura pela
 * velocidade vertical, chão↔ar e derrapagem entram por pesos
 * amortecidos — e quem chama ainda passa o resultado por `blendPose`.
 */
export function heroPose(i: HeroPoseInput): HeroPose {
  const speed = clamp01(i.speed01);
  const airW = clamp01(i.airBlend ?? (i.onGround ? 0 : 1));
  const skidW = clamp01(i.skidBlend ?? (i.skidding ? 1 : 0)) * (1 - airW);
  const anticipation = clamp01(i.anticipation ?? 0);

  // Corrida: pernas no ritmo da fase, braços atrasados (follow-through
  // secundário) e amplitude que nasce da velocidade, sem degrau.
  const stride = 0.18 + 0.92 * speed;
  const legSwing = Math.sin(i.runPhase) * stride;
  const armSwing = Math.sin(i.runPhase - 0.65) * stride * 0.92;
  // Idle vivo: respiração, braços fora de fase e peso trocando de pé.
  const breathe = Math.sin(i.time * 2.2);
  const weightShift = Math.sin(i.time * 0.85);
  const runW = smoothstep(0.02, 0.3, speed);

  let armL = lerp(breathe * 0.1 + weightShift * 0.05, armSwing, runW);
  let armR = lerp(Math.sin(i.time * 2.2 + 0.7) * -0.1 + weightShift * 0.05, -armSwing, runW);
  let legL = lerp(weightShift * 0.04, -legSwing * 0.95, runW);
  let legR = lerp(-weightShift * 0.04, legSwing * 0.95, runW);
  let lean = lerp(breathe * 0.015, 0.05 + speed * 0.17, runW);
  let roll = lerp(weightShift * 0.045, Math.sin(i.runPhase) * 0.055 * speed, runW);
  // Bob sem quina: sin² em vez de |cos| (que tinha vértice a cada passo).
  let bob = lerp(breathe * 0.022, (0.5 - 0.5 * Math.cos(i.runPhase * 2)) * 0.1 * speed, runW);

  // Derrapagem entra/sai misturada, não como pose trocada.
  if (skidW > 0) {
    armL = lerp(armL, -1.9, skidW); armR = lerp(armR, 1.25, skidW);
    legL = lerp(legL, 0.72, skidW); legR = lerp(legR, -0.52, skidW);
    lean = lerp(lean, -0.3, skidW); roll = lerp(roll, 0.08, skidW);
    bob = lerp(bob, -0.05, skidW);
  }

  // Ar: subida (esticado, braços altos) ↔ queda (preparando o pouso)
  // misturadas continuamente pela velocidade vertical — sem o corte
  // seco que existia ao cruzar velY = 1.5 no ápice.
  if (airW > 0) {
    const rising = smoothstep(-3.5, 4.5, i.velY);
    const airArmL = lerp(-1.65, -2.55, rising);
    const airArmR = lerp(-2.35, -2.05, rising);
    const airLegL = lerp(0.28, 0.6, rising);
    const airLegR = lerp(0.75, -0.4, rising);
    const airLean = lerp(0.16, 0.04, rising) + clamp01(Math.abs(i.velY) / 16) * 0.06;
    armL = lerp(armL, airArmL, airW); armR = lerp(armR, airArmR, airW);
    legL = lerp(legL, airLegL, airW); legR = lerp(legR, airLegR, airW);
    lean = lerp(lean, airLean, airW);
    roll = lerp(roll, Math.sin(i.time * 3.1) * 0.03, airW);
    bob = lerp(bob, 0, airW);
  }

  // Squash & stretch: estica no ar conforme a velocidade vertical,
  // achata no pouso (mola permite repique negativo) e agacha na
  // antecipação do pulo antes de esticar.
  const airStretch = airW * Math.min(0.18, Math.abs(i.velY) * 0.013);
  const squash = clamp(i.landSquash, -0.4, 1) * 0.32;
  const crouch = anticipation * 0.13;
  const breatheScale = (1 - runW) * (1 - airW) * breathe * 0.016;
  const scaleY = 1 + airStretch - squash - crouch + breatheScale;
  const scaleX = 1 - airStretch * 0.7 + squash * 0.8 + crouch * 0.75 - breatheScale * 0.6;
  lean += anticipation * 0.12;
  bob -= crouch * 0.35;
  return { armL, armR, legL, legR, lean, roll, bob, scaleX, scaleY };
}

/**
 * Suaviza a pose aplicada quadro a quadro (taxas por canal: membros
 * rápidos para não matar o ciclo, tronco mais lento para dar peso).
 */
export function blendPose(prev: HeroPose, target: HeroPose, dt: number): HeroPose {
  return {
    armL: damp(prev.armL, target.armL, 21, dt),
    armR: damp(prev.armR, target.armR, 21, dt),
    legL: damp(prev.legL, target.legL, 23, dt),
    legR: damp(prev.legR, target.legR, 23, dt),
    lean: damp(prev.lean, target.lean, 11, dt),
    roll: damp(prev.roll, target.roll, 11, dt),
    bob: damp(prev.bob, target.bob, 19, dt),
    scaleX: damp(prev.scaleX, target.scaleX, 24, dt),
    scaleY: damp(prev.scaleY, target.scaleY, 24, dt),
  };
}

/** Squash inicial do pouso a partir da velocidade de impacto. */
export function landingSquash(impactSpeed: number): number {
  return clamp01((Math.abs(impactSpeed) - 4) / 14);
}

/** Escada de pitch da moeda/banana: coletar em sequência sobe o tom. */
export function coinPitch(combo: number): number {
  const steps = [0, 2, 4, 5, 7, 9, 11, 12];
  const idx = Math.max(0, Math.min(steps.length - 1, Math.floor(combo) || 0));
  return Math.pow(2, steps[idx] / 12);
}

// ----------------------------------------------------------------- sfx
export interface SfxNote {
  from: number; to: number; delay: number; dur: number;
  type: OscillatorType; gain: number;
}
export interface SfxSpec { notes: SfxNote[]; noise?: { delay: number; dur: number; gain: number; freq: number } }

const n = (from: number, to: number, delay: number, dur: number,
  type: OscillatorType = 'square', gain = 0.1): SfxNote => ({ from, to, delay, dur, type, gain });

/** Receitas sonoras originais sintetizadas (nenhum asset/sample). */
export const SFX: Record<string, SfxSpec> = {
  // Pulo: varredura ascendente rápida (o "boing" clássico de plataforma).
  jump: { notes: [n(280, 880, 0, 0.18, 'square', 0.07)] },
  // Moeda/banana: duas notas brilhantes (pitch sobe com o combo).
  coin: { notes: [n(988, 988, 0, 0.07, 'square', 0.08), n(1319, 1319, 0.07, 0.28, 'square', 0.08)] },
  // Pisada em monstro: tom que despenca + impulso de volta.
  stomp: { notes: [n(620, 140, 0, 0.16, 'triangle', 0.14), n(300, 720, 0.1, 0.14, 'square', 0.05)] },
  // Dano: descendente áspero.
  hurt: { notes: [n(520, 130, 0, 0.3, 'sawtooth', 0.1)] },
  // Cabeçada em plataforma: baque grave curto.
  bump: { notes: [n(150, 70, 0, 0.12, 'triangle', 0.14)], noise: { delay: 0, dur: 0.06, gain: 0.05, freq: 500 } },
  // Pouso: baque macio (só em queda forte, quem chama decide).
  land: { notes: [n(180, 80, 0, 0.1, 'sine', 0.12)], noise: { delay: 0, dur: 0.07, gain: 0.04, freq: 700 } },
  // Derrapagem: ruído filtrado curto.
  skid: { notes: [], noise: { delay: 0, dur: 0.16, gain: 0.05, freq: 1800 } },
  // Tiro de banana: disparo descendente.
  fire: { notes: [n(920, 240, 0, 0.14, 'square', 0.06)] },
  // Acerto de tiro em monstro.
  hit: { notes: [n(700, 300, 0, 0.1, 'triangle', 0.1)] },
  // Captura/fim de fase: fanfarra curta ascendente.
  fanfare: { notes: [523, 659, 784, 1047].map((f, i) => n(f, f, i * 0.11, 0.22, 'square', 0.09)) },
  // Queda no buraco: despencada longa.
  fall: { notes: [n(700, 90, 0, 0.55, 'triangle', 0.1)] },
};

export type SfxName = keyof typeof SFX;

/**
 * Toca um efeito sintetizado. `pitch` multiplica as frequências (combo
 * da moeda). Nunca lança: áudio é enfeite e não pode quebrar o jogo.
 */
export function playSfx(ctx: AudioContext, name: SfxName, pitch = 1): void {
  try {
    const spec = SFX[name];
    if (!spec) return;
    const t0 = ctx.currentTime;
    for (const note of spec.notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.from * pitch, t0 + note.delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, note.to * pitch), t0 + note.delay + note.dur);
      gain.gain.setValueAtTime(note.gain, t0 + note.delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + note.delay + note.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + note.delay);
      osc.stop(t0 + note.delay + note.dur + 0.02);
    }
    if (spec.noise) {
      const { delay, dur, gain: g, freq } = spec.noise;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(g, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + delay + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t0 + delay);
    }
  } catch { /* sem áudio, sem problema */ }
}
