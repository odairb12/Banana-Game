// Áudio procedural compacto: marimba alegre por clima + SFX sintetizados.
// Zero assets. Mudo persistido; nada enfileira com aba oculta.

type Mood = 'dia' | 'tarde' | 'noite' | 'chefe';

const SCALES: Record<Mood, { root: number; notes: number[]; bpm: number; wave: OscillatorType }> = {
  dia: { root: 261.63, notes: [0, 2, 4, 7, 9, 12, 14, 16], bpm: 132, wave: 'triangle' },
  tarde: { root: 220, notes: [0, 2, 3, 7, 9, 12, 14, 15], bpm: 118, wave: 'triangle' },
  noite: { root: 196, notes: [0, 3, 5, 7, 10, 12, 15, 17], bpm: 104, wave: 'sine' },
  chefe: { root: 174.61, notes: [0, 1, 5, 7, 8, 12, 13, 17], bpm: 142, wave: 'sawtooth' },
};
// Melodia determinística de 32 passos (índices na escala, -1 = pausa)
const MELODY = [4, -1, 5, 4, 2, -1, 4, -1, 5, -1, 7, 5, 4, 2, 1, -1,
  4, -1, 5, 4, 2, -1, 3, 2, 1, -1, 2, -1, 0, -1, -1, -1];
const BASS = [0, -1, -1, 0, -1, -1, 3, -1, 4, -1, -1, 4, -1, -1, 3, -1];

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private mood: Mood = 'dia';
  muted = typeof localStorage !== 'undefined' && localStorage.getItem('banana-mute') === '1';

  ensure(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(comp);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.34;
    this.musicGain.connect(this.master);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try { localStorage.setItem('banana-mute', m ? '1' : '0'); } catch { /* ok */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }

  startMusic(mood: Mood): void {
    this.ensure();
    if (!this.ctx) return;
    this.mood = mood;
    if (this.timer !== null) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), 90);
  }

  setMood(mood: Mood): void { this.mood = mood; }

  stopMusic(): void {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
  }

  private schedule(): void {
    if (!this.ctx || document.hidden) { if (this.ctx) this.nextTime = this.ctx.currentTime + 0.06; return; }
    const cfg = SCALES[this.mood];
    const stepDur = 60 / cfg.bpm / 2; // colcheias
    while (this.nextTime < this.ctx.currentTime + 0.24) {
      const s = this.step % 32;
      const mel = MELODY[s];
      if (mel >= 0) this.tone(cfg.root * Math.pow(2, cfg.notes[mel] / 12), this.nextTime, stepDur * 1.7, 0.16, cfg.wave, this.musicGain);
      const bass = BASS[s % 16];
      if (bass >= 0) this.tone(cfg.root / 2 * Math.pow(2, cfg.notes[bass] / 12), this.nextTime, stepDur * 2.4, 0.2, 'sine', this.musicGain);
      if (s % 4 === 2) this.noise(this.nextTime, 0.05, 0.035, 6000, this.musicGain);
      if (s % 8 === 0) this.tone(cfg.root / 4, this.nextTime, 0.16, 0.28, 'sine', this.musicGain, -0.5);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private tone(freq: number, at: number, dur: number, gain: number, wave: OscillatorType, dest: GainNode | null, glide = 0): void {
    if (!this.ctx || !dest) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = wave; o.frequency.setValueAtTime(freq, at);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * Math.pow(2, glide)), at + dur);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(dest);
    o.start(at); o.stop(at + dur + 0.05);
  }

  private noise(at: number, dur: number, gain: number, freq: number, dest: GainNode | null): void {
    if (!this.ctx || !dest) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(dest);
    src.start(at);
  }

  sfx(name: 'jump' | 'coin' | 'stomp' | 'hurt' | 'fire' | 'spring' | 'crate' | 'checkpoint' | 'clear' | 'over' | 'click' | 'bossHit' | 'rpsWin' | 'rpsLose', combo = 0): void {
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
      case 'stomp': this.tone(220, now, 0.18, 0.24, 'triangle', this.master, -1); this.noise(now, 0.1, 0.1, 900, this.master); break;
      case 'hurt': this.tone(392, now, 0.3, 0.2, 'sawtooth', this.master, -0.8); break;
      case 'fire': this.tone(740, now, 0.16, 0.12, 'square', this.master, 0.7); break;
      case 'spring': this.tone(240, now, 0.34, 0.2, 'triangle', this.master, 1.8); break;
      case 'crate': this.noise(now, 0.16, 0.18, 1400, this.master); this.tone(523, now + 0.05, 0.2, 0.15, 'triangle', this.master); break;
      case 'checkpoint': [523, 659, 784].forEach((f, i) => this.tone(f, now + i * 0.09, 0.24, 0.15, 'triangle', this.master)); break;
      case 'clear': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, now + i * 0.13, 0.34, 0.17, 'triangle', this.master)); break;
      case 'over': [392, 370, 349, 311].forEach((f, i) => this.tone(f, now + i * 0.2, 0.36, 0.16, 'triangle', this.master)); break;
      case 'click': this.tone(660, now, 0.07, 0.1, 'sine', this.master); break;
      case 'bossHit': this.tone(160, now, 0.2, 0.26, 'sawtooth', this.master, -0.6); this.noise(now, 0.12, 0.12, 700, this.master); break;
      case 'rpsWin': [659, 784, 1046].forEach((f, i) => this.tone(f, now + i * 0.1, 0.26, 0.16, 'triangle', this.master)); break;
      case 'rpsLose': this.tone(330, now, 0.32, 0.15, 'triangle', this.master, -0.5); break;
    }
  }
}
