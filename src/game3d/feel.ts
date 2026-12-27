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
  /** Squash de pouso restante 0..1 (1 = acabou de pousar forte). */
  landSquash: number;
  time: number;
}

export interface HeroPose {
  armL: number; armR: number; legL: number; legR: number;
  /** Inclinação do corpo para a frente (rad). */
  lean: number;
  /** Sobe-e-desce do corpo correndo (unidades). */
  bob: number;
  scaleX: number; scaleY: number;
}

export function heroPose(i: HeroPoseInput): HeroPose {
  const speed = clamp01(i.speed01);
  const swing = Math.sin(i.runPhase) * (0.25 + 0.75 * speed);
  let armL = swing, armR = -swing, legL = -swing * 0.9, legR = swing * 0.9;
  let lean = speed * 0.16; // corpo inclinado na corrida, como no Mario
  let bob = i.onGround ? Math.abs(Math.cos(i.runPhase)) * 0.09 * speed : 0;

  if (!i.onGround) {
    // Pose de pulo: braços para cima, pernas recolhidas/esticadas
    // conforme sobe (esticado) ou cai (preparando o pouso).
    const rising = i.velY > 1.5;
    armL = rising ? -2.5 : -1.7;
    armR = rising ? -2.1 : -2.3;
    legL = rising ? 0.55 : 0.25;
    legR = rising ? -0.35 : 0.7;
    lean = 0.08 + clamp01(Math.abs(i.velY) / 14) * 0.1;
    bob = 0;
  } else if (i.skidding) {
    // Derrapagem: corpo para trás, braços abertos para frear.
    armL = -1.9; armR = 1.2; legL = 0.7; legR = -0.5;
    lean = -0.28;
  } else if (speed < 0.05) {
    // Idle vivo: respiração + balanço leve dos braços (nunca estátua).
    const breathe = Math.sin(i.time * 2.4);
    armL = breathe * 0.08; armR = -breathe * 0.08;
    legL = 0; legR = 0; lean = 0;
    bob = breathe * 0.02;
  }

  // Squash & stretch: estica no ar conforme a velocidade vertical,
  // achata no pouso proporcional ao impacto.
  const airStretch = i.onGround ? 0 : Math.min(0.18, Math.abs(i.velY) * 0.013);
  const squash = clamp01(i.landSquash) * 0.32;
  const scaleY = 1 + airStretch - squash;
  const scaleX = 1 - airStretch * 0.7 + squash * 0.8;
  return { armL, armR, legL, legR, lean, bob, scaleX, scaleY };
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
