import { GameStatus } from '../types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicStep: number = 0;
  private nextNoteTime: number = 0;
  private musicPlaying: boolean = false;
  private schedulerId: number | null = null;

  public initialize() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public pauseMusic() {
    this.musicPlaying = false;
    if (this.schedulerId) {
      clearTimeout(this.schedulerId);
      this.schedulerId = null;
    }
  }

  public startMusic() {
    if (!this.ctx) return;
    this.resume();
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.nextNoteTime = this.ctx.currentTime;
    this.scheduler();
  }

  public stopMusic() {
    this.pauseMusic();
    this.musicStep = 0;
  }

  private scheduler = () => {
    if (!this.ctx || !this.musicPlaying) return;

    while (this.nextNoteTime < this.ctx.currentTime + 0.1) {
      this.playStep(this.nextNoteTime);
      this.nextNoteTime += 0.15;
      this.musicStep++;
    }
    this.schedulerId = window.setTimeout(this.scheduler, 25);
  };

  private playStep(time: number) {
    if (!this.ctx) return;
    
    // Simple 8-bit patterns
    const bassline = [220, 0, 220, 293, 329, 0, 220, 392];
    const melody = [880, 987, 1046, 1174, 1318, 1174, 1046, 987, 880, 0, 1046, 0, 1318, 0, 1174, 0];

    if (this.musicStep % 2 === 0) {
      this.playTone(bassline[(this.musicStep / 2) % bassline.length], time, 0.15, 0.03, 'square');
    }
    this.playTone(melody[this.musicStep % melody.length], time, 0.1, 0.04, 'square');
  }

  public playSfx(type: 'jump' | 'collect' | 'defeat' | 'gameOver' | 'shoot' | 'hit' | 'victory') {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    switch (type) {
      case 'jump':
        this.playTone(200, now, 0.1, 0.1, 'square', 800);
        break;
      case 'collect':
        this.playTone(1000, now, 0.2, 0.1, 'square', 2000);
        break;
      case 'defeat':
        this.playTone(400, now, 0.2, 0.15, 'sawtooth', 100);
        break;
      case 'shoot':
        this.playTone(600, now, 0.1, 0.1, 'sawtooth', 100);
        break;
      case 'hit':
        this.playTone(150, now, 0.1, 0.2, 'sawtooth', 40);
        break;
      case 'gameOver':
        this.playTone(300, now, 0.5, 0.2, 'square', 50);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
          this.playTone(f, now + i * 0.15, 0.3, 0.05, 'square');
        });
        break;
    }
  }

  private playTone(freq: number, time: number, duration: number, volume: number, type: OscillatorType, freqEnd?: number) {
    if (!this.ctx || freq <= 0) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, time + duration);
    
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(time);
    osc.stop(time + duration);
  }

  public dispose() {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioManager = new AudioManager();
