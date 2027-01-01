// Áudio procedural: toca a trilha de `music.ts` e os efeitos, tudo sintetizado.
// Zero arquivos de som. Mudo persistido; nada enfileira com aba oculta.
import { THEMES, TEMPO_BOOST, notesAt, type Note, type ThemeName } from './music.ts';

const MUSIC_LEVEL = 0.5;
const midiHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private duck: GainNode | null = null;
  /** Saída do tema atual: some em fade quando o tema troca. */
  private bus: GainNode | null = null;
  private echo: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private theme: ThemeName = 'menu';
  private urgency = 0;
  private ducked = false;
  muted = typeof localStorage !== 'undefined' && localStorage.getItem('banana-mute') === '1';

  ensure(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5;
    comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(comp);
    this.duck = this.ctx.createGain();
    this.duck.gain.value = 1;
    this.duck.connect(this.master);
    const len = Math.floor(this.ctx.sampleRate * 0.4);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try { localStorage.setItem('banana-mute', m ? '1' : '0'); } catch { /* ok */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }

  startMusic(theme: ThemeName): void {
    this.ensure();
    if (!this.ctx || !this.duck) return;
    if (this.timer !== null && theme === this.theme) return;
    this.dropBus();
    this.theme = theme;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = MUSIC_LEVEL;
    this.bus.connect(this.duck);
    // Eco em colcheia pontuada, filtrado para não embolar.
    this.echo = this.ctx.createDelay(1);
    this.echo.delayTime.value = (60 / THEMES[theme].bpm) * 0.75;
    const damp = this.ctx.createBiquadFilter();
    damp.type = 'lowpass'; damp.frequency.value = 2200;
    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.26;
    this.echo.connect(damp); damp.connect(feedback); feedback.connect(this.echo);
    damp.connect(this.bus);
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    if (this.timer === null) this.timer = window.setInterval(() => this.schedule(), 80);
  }

  /** Chamado a cada quadro do jogo: acompanha a fase e a pressa. */
  follow(theme: ThemeName, urgency: number): void {
    if (!this.ctx) return;
    this.urgency = Math.max(0, Math.min(3, urgency));
    if (this.timer === null || theme !== this.theme) this.startMusic(theme);
  }

  /** Abaixa a trilha na pausa e nas conversas. */
  setDuck(on: boolean): void {
    if (on === this.ducked || !this.ctx || !this.duck) return;
    this.ducked = on;
    this.duck.gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, 0.12);
  }

  stopMusic(): void {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    this.dropBus();
  }

  private dropBus(): void {
    const old = this.bus;
    this.bus = null;
    this.echo = null;
    if (!old || !this.ctx) return;
    old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    window.setTimeout(() => old.disconnect(), 900);
  }

  private schedule(): void {
    if (!this.ctx) return;
    if (document.hidden) { this.nextTime = this.ctx.currentTime + 0.08; return; }
    // Aba que voltou ou quadro muito lento: não despeja o atraso de uma vez.
    if (this.nextTime < this.ctx.currentTime - 0.1) this.nextTime = this.ctx.currentTime + 0.05;
    const theme = THEMES[this.theme];
    const stepDur = 60 / (theme.bpm * TEMPO_BOOST[this.urgency]) / 4;
    while (this.nextTime < this.ctx.currentTime + 0.3) {
      if (!this.muted) {
        // Balanço: atrasa a colcheia do contratempo.
        const late = this.step % 4 === 2 ? theme.swing * stepDur * 2 : 0;
        for (const note of notesAt(theme, this.step, this.urgency)) this.play(note, this.nextTime + late, stepDur);
      }
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private play(n: Note, at: number, stepDur: number): void {
    const bus = this.bus;
    if (!bus) return;
    const dur = n.len * stepDur;
    const f = n.midi === undefined ? 0 : midiHz(n.midi);
    const echo = n.echo ? this.echo : null;
    const g = n.gain;
    switch (n.voice) {
      case 'marimba':
        this.voice('sine', f, at, Math.max(0.18, dur), 0.2 * g, bus, { echo });
        this.voice('sine', f * 3.93, at, 0.05, 0.06 * g, bus);
        break;
      case 'pluck':
        this.voice('sawtooth', f, at, Math.max(0.14, dur), 0.11 * g, bus, { echo, cut: f * 7, cutTo: f * 1.4 });
        break;
      case 'square':
        this.voice('square', f, at, dur * 0.9, 0.065 * g, bus, { echo, cut: 2600 });
        break;
      case 'brass':
        this.voice('sawtooth', f * 0.997, at, dur, 0.06 * g, bus, { echo, cut: f * 2, cutTo: f * 5, attack: 0.035 });
        this.voice('sawtooth', f * 1.004, at, dur, 0.06 * g, bus, { cut: f * 2, cutTo: f * 5, attack: 0.035 });
        break;
      case 'flute':
        this.voice('triangle', f, at, dur * 1.05, 0.17 * g, bus, { echo, attack: 0.04, vibrato: f * 0.008 });
        break;
      case 'bell':
        this.voice('sine', f, at, Math.max(0.5, dur * 1.4), 0.13 * g, bus, { echo });
        this.voice('sine', f * 2.76, at, 0.22, 0.035 * g, bus);
        break;
      case 'pad':
        this.voice('triangle', f * 0.996, at, dur, 0.035 * g, bus, { attack: Math.min(0.3, dur * 0.3), hold: true });
        this.voice('triangle', f * 1.005, at, dur, 0.035 * g, bus, { attack: Math.min(0.3, dur * 0.3), hold: true });
        break;
      case 'bass':
        this.voice('triangle', f, at, dur * 0.9, 0.24 * g, bus, { cut: 900 });
        break;
      case 'kick':
        this.voice('sine', 150, at, 0.17, 0.42 * g, bus, { glide: 46 });
        break;
      case 'snare':
        this.noise(at, 0.13, 0.13 * g, 'bandpass', 1900, bus);
        this.voice('triangle', 190, at, 0.08, 0.08 * g, bus);
        break;
      case 'hat':
        this.noise(at, 0.04, 0.055 * g, 'highpass', 7500, bus);
        break;
      case 'shaker':
        this.noise(at, 0.06, 0.04 * g, 'bandpass', 5200, bus);
        break;
      case 'wood':
        this.voice('sine', 940, at, 0.06, 0.09 * g, bus, { glide: 700 });
        break;
    }
  }

  private voice(wave: OscillatorType, freq: number, at: number, dur: number, gain: number, dest: AudioNode,
    o: { echo?: AudioNode | null; cut?: number; cutTo?: number; attack?: number; glide?: number; vibrato?: number; hold?: boolean } = {}): void {
    const ctx = this.ctx;
    if (!ctx || !(freq > 0) || !(gain > 0)) return;
    const attack = Math.min(o.attack ?? 0.006, dur * 0.5);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, at);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, at + dur);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + attack);
    if (o.hold) env.gain.setValueAtTime(gain, at + Math.max(attack, dur * 0.75));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let out: AudioNode = osc;
    if (o.cut) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(12000, o.cut), at);
      if (o.cutTo) filter.frequency.exponentialRampToValueAtTime(Math.min(12000, o.cutTo), at + Math.min(0.14, dur));
      osc.connect(filter);
      out = filter;
    }
    out.connect(env);
    env.connect(dest);
    if (o.echo) env.connect(o.echo);
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.value = o.vibrato;
      lfo.connect(depth); depth.connect(osc.frequency);
      lfo.start(at); lfo.stop(at + dur + 0.05);
    }
    osc.onended = () => { osc.disconnect(); env.disconnect(); };
    osc.start(at); osc.stop(at + dur + 0.05);
  }

  private tone(freq: number, at: number, dur: number, gain: number, wave: OscillatorType, dest: GainNode | null, glide = 0): void {
    if (dest) this.voice(wave, freq, at, dur, gain, dest, { attack: 0.012, glide: glide ? Math.max(30, freq * Math.pow(2, glide)) : undefined });
  }

  private noise(at: number, dur: number, gain: number, type: BiquadFilterType, freq: number, dest: AudioNode | null): void {
    const ctx = this.ctx;
    if (!ctx || !dest || !this.noiseBuffer || !(gain > 0)) return;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter); filter.connect(env); env.connect(dest);
    src.onended = () => { src.disconnect(); env.disconnect(); };
    src.start(at); src.stop(at + dur + 0.02);
  }

  sfx(name: 'jump' | 'coin' | 'stomp' | 'hurt' | 'fire' | 'spring' | 'crate' | 'checkpoint' | 'clear' | 'over' | 'click' | 'bossHit' | 'rpsWin' | 'rpsLose' | 'slip' | 'gong' | 'splash', combo = 0): void {
    this.ensure();
    if (!this.ctx || !this.master || document.hidden) return;
    const now = this.ctx.currentTime;
    const penta = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    switch (name) {
      case 'jump': this.tone(320, now, 0.22, 0.18, 'triangle', this.master, 1.1); break;
      case 'coin': {
        const f = 880 * Math.pow(2, penta[Math.min(combo, 9)] / 12);
        this.tone(f, now, 0.14, 0.16, 'sine', this.master);
        this.tone(f * 1.5, now + 0.07, 0.22, 0.14, 'sine', this.master);
        break;
      }
      case 'stomp': this.tone(220, now, 0.18, 0.24, 'triangle', this.master, -1); this.noise(now, 0.1, 0.1, 'bandpass', 900, this.master); break;
      case 'hurt': this.tone(392, now, 0.3, 0.2, 'sawtooth', this.master, -0.8); break;
      case 'fire': this.tone(740, now, 0.16, 0.12, 'square', this.master, 0.7); break;
      case 'spring': this.tone(240, now, 0.34, 0.2, 'triangle', this.master, 1.8); break;
      case 'crate': this.noise(now, 0.16, 0.18, 'bandpass', 1400, this.master); this.tone(523, now + 0.05, 0.2, 0.15, 'triangle', this.master); break;
      case 'checkpoint': [523, 659, 784].forEach((f, i) => this.tone(f, now + i * 0.09, 0.24, 0.15, 'triangle', this.master)); break;
      case 'clear': // fanfarra: sobe, responde e fecha num acorde
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, now + i * 0.11, 0.26, 0.16, 'triangle', this.master));
        [880, 988].forEach((f, i) => this.tone(f, now + 0.52 + i * 0.13, 0.2, 0.14, 'triangle', this.master));
        [523, 659, 784, 1046].forEach((f) => this.tone(f, now + 0.8, 1.2, 0.1, 'triangle', this.master));
        this.tone(131, now + 0.8, 1.2, 0.18, 'sine', this.master);
        this.noise(now + 0.8, 0.35, 0.05, 'highpass', 6000, this.master);
        break;
      case 'over': // descida de trombone
        [392, 370, 349].forEach((f, i) => this.tone(f, now + i * 0.28, 0.3, 0.16, 'triangle', this.master));
        this.tone(330, now + 0.84, 1, 0.18, 'triangle', this.master, -0.25);
        this.tone(82, now + 0.84, 1, 0.16, 'sine', this.master);
        break;
      case 'slip': this.tone(950, now, 0.3, 0.15, 'sine', this.master, -1.7); break;
      case 'gong': // panela: parciais que não combinam, como metal
        this.tone(196, now, 1.3, 0.2, 'sine', this.master);
        this.tone(541, now, 0.8, 0.09, 'sine', this.master);
        this.tone(1058, now, 0.4, 0.05, 'sine', this.master);
        this.noise(now, 0.08, 0.12, 'bandpass', 2600, this.master);
        break;
      case 'splash': this.noise(now, 0.24, 0.13, 'bandpass', 1100, this.master); this.tone(420, now, 0.12, 0.06, 'sine', this.master, -1); break;
      case 'click': this.tone(660, now, 0.07, 0.1, 'sine', this.master); break;
      case 'bossHit': this.tone(160, now, 0.2, 0.26, 'sawtooth', this.master, -0.6); this.noise(now, 0.12, 0.12, 'bandpass', 700, this.master); break;
      case 'rpsWin': [659, 784, 1046].forEach((f, i) => this.tone(f, now + i * 0.1, 0.26, 0.16, 'triangle', this.master)); break;
      case 'rpsLose': this.tone(330, now, 0.32, 0.15, 'triangle', this.master, -0.5); break;
    }
  }
}
