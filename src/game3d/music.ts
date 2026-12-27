// Trilha sonora procedural (WebAudio, zero assets): eletrônica moderna que
// muda com o cenário — floresta encantada nas fases claras (maior/lídio,
// harpa, marimba, passarinhos) e floresta macabra nas sombrias (menor
// harmônico/frígio, drone desafinado, sino dissonante, vento, coração).
// O chefe ganha a versão macabra acelerada e percussiva.

export type Mood = 'encantada' | 'macabra' | 'chefe';
export type SceneStatus = 'idle' | 'countdown' | 'playing' | 'paused' | 'gameOver' | 'win' | 'stageClear';

export interface Track { mood: Mood; bpm: number; root: number; name: string }

// root = nota MIDI da tônica. O clima segue o cenário de cada fase.
export const TRACK_BY_LEVEL: Record<number, Track> = {
  1: { mood: 'encantada', bpm: 112, root: 60, name: 'Entrada da Floresta Encantada' },
  2: { mood: 'encantada', bpm: 118, root: 62, name: 'Dossel Dourado' },
  3: { mood: 'encantada', bpm: 122, root: 65, name: 'Pontes no Céu Verde' },
  4: { mood: 'encantada', bpm: 96, root: 57, name: 'Cachoeiras de Névoa' },
  5: { mood: 'macabra', bpm: 100, root: 50, name: 'Ruínas que Sussurram' },
  6: { mood: 'macabra', bpm: 126, root: 48, name: 'Encosta do Vulcão' },
  7: { mood: 'encantada', bpm: 108, root: 67, name: 'Ilhas Flutuantes' },
  8: { mood: 'macabra', bpm: 92, root: 46, name: 'Caverna do Crepúsculo' },
  9: { mood: 'macabra', bpm: 120, root: 48, name: 'Fortaleza dos Gorilas' },
  10: { mood: 'chefe', bpm: 138, root: 43, name: 'Covil do Gorilla King' },
};

export const trackForLevel = (level: number): Track =>
  TRACK_BY_LEVEL[Math.min(10, Math.max(1, Math.round(level) || 1))];

// Progressões de 4 compassos (deslocamento da fundamental em semitons).
const PROGRESSION: Record<Mood, number[]> = {
  encantada: [0, 7, 9, 5], // I–V–vi–IV, pop moderno luminoso
  macabra: [0, -4, 3, -2], // i–VI–III–VII sombrio, sem resolução confortável
  chefe: [0, 0, 1, 0], // frígio martelado: a segunda menor é a ameaça
};
// Qualidade do acorde por humor (intervalos a partir da fundamental).
const CHORD: Record<Mood, number[]> = {
  encantada: [0, 4, 7, 11], // maior com sétima maior: brilho encantado
  macabra: [0, 3, 7, 10], // menor com sétima menor
  chefe: [0, 3, 6, 10], // diminuto: tensão pura
};
// Escala do arpejo/melodia.
const SCALE: Record<Mood, number[]> = {
  encantada: [0, 2, 4, 6, 7, 9, 11, 12], // lídio (#4 = magia)
  macabra: [0, 2, 3, 6, 7, 8, 11, 12], // menor harmônico (trítono + sensível)
  chefe: [0, 1, 3, 6, 7, 8, 10, 12], // frígio dominante
};

export interface NoteEvent {
  kind: 'kick' | 'hat' | 'bass' | 'pluck' | 'pad' | 'bell' | 'bird' | 'drone' | 'heart';
  midi?: number; // para eventos melódicos
  gain: number;
}

// Padrão determinístico de um passo (16 por compasso). intensity 0..1:
// 0 = menu (só pad/arpejo espaçado), 1 = jogo (bateria e baixo cheios).
export function patternAt(track: Track, bar: number, step: number, intensity: number): NoteEvent[] {
  const ev: NoteEvent[] = [];
  const chordRoot = track.root + PROGRESSION[track.mood][bar % 4];
  const scale = SCALE[track.mood];
  const seed = (bar * 31 + step * 17 + track.root * 7) % 13;

  if (step === 0) {
    ev.push({ kind: 'pad', midi: chordRoot, gain: 0.5 });
    if (track.mood !== 'encantada') ev.push({ kind: 'drone', midi: track.root - 12, gain: 0.6 });
  }
  if (intensity > 0.25) {
    // Bateria eletrônica moderna: four-on-the-floor encantado,
    // coração esparso macabro, martelo duplo no chefe.
    if (track.mood === 'encantada' && step % 4 === 0) ev.push({ kind: 'kick', gain: 0.9 });
    if (track.mood === 'macabra' && (step === 0 || step === 7)) ev.push({ kind: 'heart', gain: 0.9 });
    if (track.mood === 'chefe' && (step % 4 === 0 || step === 14)) ev.push({ kind: 'kick', gain: 1 });
    if (step % 2 === 1) ev.push({ kind: 'hat', gain: track.mood === 'encantada' ? 0.32 : 0.18 });
    // Baixo pulsante (oitavas) — assinatura synth moderna.
    if (step % 2 === 0) ev.push({ kind: 'bass', midi: chordRoot - 12 + (step % 8 === 6 ? 12 : 0), gain: 0.75 });
  }
  // Arpejo: denso e brilhante no encantado, esparso e torto no macabro.
  const arpEvery = track.mood === 'encantada' ? 2 : 4;
  if (step % arpEvery === 0 && seed !== 5) {
    const idx = (bar * 3 + step / arpEvery + seed) % scale.length;
    ev.push({ kind: 'pluck', midi: chordRoot + 12 + scale[idx], gain: track.mood === 'encantada' ? 0.5 : 0.42 });
  }
  // Sino dissonante (trítono) raro no macabro; passarinho raro no encantado.
  if (track.mood !== 'encantada' && step === 10 && bar % 2 === 1) {
    ev.push({ kind: 'bell', midi: track.root + 18, gain: 0.4 });
  }
  if (track.mood === 'encantada' && step === 6 && bar % 2 === 0) {
    ev.push({ kind: 'bird', midi: track.root + 24 + (seed % 5), gain: 0.22 });
  }
  return ev;
}

export const intensityFor = (status: SceneStatus): number =>
  status === 'playing' || status === 'countdown' || status === 'stageClear' ? 1
    : status === 'paused' ? 0.35
    : status === 'idle' ? 0.15
    : 0.45; // win / gameOver: a floresta respira, sem bateria

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class Soundtrack {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private windGain: GainNode | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private bar = 0;
  private step = 0;
  private track: Track = TRACK_BY_LEVEL[1];
  private pendingTrack: Track | null = null; // troca só na virada do compasso
  private intensity = 0.15;
  private muted = false;

  // Só chamar a partir de gesto do usuário (política de autoplay).
  ensureStarted() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        // Compressor leve: cola a mix como produção moderna e evita clip.
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp).connect(this.ctx.destination);
        this.startWind();
        this.nextTime = this.ctx.currentTime + 0.06;
        this.timer = window.setInterval(() => this.schedule(), 90);
      }
      void this.ctx.resume();
    } catch { /* áudio é enfeite: nunca quebra o jogo */ }
  }

  setScene(level: number, status: SceneStatus) {
    const next = trackForLevel(level);
    if (next !== this.track) this.pendingTrack = next;
    this.intensity = intensityFor(status);
    if (this.windGain && this.ctx) {
      const dark = next.mood !== 'encantada';
      this.windGain.gain.setTargetAtTime(dark ? 0.05 : 0.012, this.ctx.currentTime, 1.2);
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.15);
    }
  }

  dispose() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  private schedule() {
    if (!this.ctx) return;
    const stepDur = 60 / this.track.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.28) {
      for (const ev of patternAt(this.track, this.bar, this.step, this.intensity)) {
        this.voice(ev, this.nextTime, stepDur);
      }
      this.nextTime += stepDur;
      this.step += 1;
      if (this.step >= 16) {
        this.step = 0;
        this.bar += 1;
        if (this.pendingTrack) { this.track = this.pendingTrack; this.pendingTrack = null; }
      }
    }
  }

  private env(t: number, peak: number, dur: number, attack = 0.005): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.master!);
    return g;
  }

  private tone(type: OscillatorType, midi: number, t: number, dur: number, peak: number, detune = 0, glideTo?: number) {
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq(midi), t);
    if (glideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(freq(glideTo), t + dur);
    osc.detune.value = detune;
    osc.connect(this.env(t, peak, dur));
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  private noise(t: number, dur: number, peak: number, filterType: BiquadFilterType, filterFreq: number) {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = filterType; filter.frequency.value = filterFreq;
    src.connect(filter).connect(this.env(t, peak, dur));
    src.start(t);
  }

  private startWind() {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { // ruído marrom: vento, não chiado
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 420; filter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.012;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(filter.frequency);
    src.connect(filter).connect(this.windGain).connect(this.master!);
    src.start(); lfo.start();
  }

  private voice(ev: NoteEvent, t: number, stepDur: number) {
    const mood = this.track.mood;
    switch (ev.kind) {
      case 'kick': { // bumbo synth: queda de pitch
        const osc = this.ctx!.createOscillator();
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        osc.connect(this.env(t, 0.85 * ev.gain, 0.16));
        osc.start(t); osc.stop(t + 0.2);
        break;
      }
      case 'heart': // batida grave dupla, clima macabro
        this.tone('sine', 33, t, 0.22, 0.8 * ev.gain);
        this.tone('sine', 31, t + 0.16, 0.18, 0.55 * ev.gain);
        break;
      case 'hat':
        this.noise(t, 0.045, 0.16 * ev.gain, 'highpass', 7500);
        break;
      case 'bass':
        this.tone(mood === 'encantada' ? 'triangle' : 'sawtooth', ev.midi!, t, stepDur * 1.8, 0.34 * ev.gain);
        this.tone('sine', ev.midi! - 12, t, stepDur * 1.8, 0.3 * ev.gain); // sub
        break;
      case 'pluck': // harpa/marimba encantada; corda beliscada tensa no macabro
        this.tone(mood === 'encantada' ? 'sine' : 'triangle', ev.midi!, t, mood === 'encantada' ? 0.55 : 0.34, 0.3 * ev.gain);
        this.tone('sine', ev.midi! + 12, t, 0.18, 0.1 * ev.gain);
        break;
      case 'pad': { // colchão de acordes desafinado de leve (largura moderna)
        const barDur = stepDur * 16;
        for (const interval of CHORD[mood]) {
          for (const detune of [-7, 7]) {
            const osc = this.ctx!.createOscillator();
            osc.type = mood === 'encantada' ? 'triangle' : 'sawtooth';
            osc.frequency.value = freq(ev.midi! + interval);
            osc.detune.value = detune;
            const filter = this.ctx!.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = mood === 'encantada' ? 2200 : 750;
            osc.connect(filter).connect(this.env(t, 0.055 * ev.gain, barDur, barDur * 0.3));
            osc.start(t); osc.stop(t + barDur + 0.1);
          }
        }
        break;
      }
      case 'drone': // fundamental grave desafinada: a floresta macabra respirando
        this.tone('sawtooth', ev.midi!, t, stepDur * 16, 0.1 * ev.gain, -9);
        this.tone('sawtooth', ev.midi!, t, stepDur * 16, 0.1 * ev.gain, 11);
        break;
      case 'bell': // sino com parcial inarmônico
        this.tone('sine', ev.midi!, t, 1.6, 0.22 * ev.gain);
        this.tone('sine', ev.midi! + 19, t, 0.7, 0.07 * ev.gain);
        break;
      case 'bird': // gorjeio curto subindo e descendo
        this.tone('sine', ev.midi!, t, 0.09, 0.16 * ev.gain, 0, ev.midi! + 4);
        this.tone('sine', ev.midi! + 4, t + 0.1, 0.08, 0.13 * ev.gain, 0, ev.midi! + 1);
        break;
    }
  }
}
