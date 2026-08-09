import { audioManager } from './AudioManager';

export type MusicSection = 'INTRO' | 'A' | 'A_VAR' | 'B' | 'B_VAR' | 'DANGER' | 'BOSS' | 'VICTORY';

export class MusicManager {
  private currentSection: MusicSection = 'INTRO';
  private playing: boolean = false;

  public play(section: MusicSection) {
    this.currentSection = section;
    this.playing = true;
    audioManager.startMusic();
  }

  public transitionTo(section: MusicSection) {
    if (this.currentSection === section) return;
    this.currentSection = section;
    // Logically transition - actual audio switching happens in AudioManager
  }

  public stop() {
    this.playing = false;
    audioManager.stopMusic();
  }
}

export const musicManager = new MusicManager();
