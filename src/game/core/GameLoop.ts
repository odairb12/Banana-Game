import { GAME_CONFIG } from '../config/gameConfig';

export class GameLoop {
  private lastTime: number = 0;
  private accumulator: number = 0;
  private isRunning: boolean = false;
  private onUpdate: (dt: number) => void;
  private onRender: (interpolation: number) => void;
  private rafId: number | null = null;

  constructor(onUpdate: (dt: number) => void, onRender: (interpolation: number) => void) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
  }

  public start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.loop);
  }

  public stop() {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private loop = (currentTime: number) => {
    if (!this.isRunning) return;

    let frameTime = (currentTime - this.lastTime) / 1000;
    if (frameTime > GAME_CONFIG.world.maxFrameTime) {
      frameTime = GAME_CONFIG.world.maxFrameTime;
    }
    this.lastTime = currentTime;

    this.accumulator += frameTime;

    while (this.accumulator >= GAME_CONFIG.world.fixedDt) {
      this.onUpdate(GAME_CONFIG.world.fixedDt);
      this.accumulator -= GAME_CONFIG.world.fixedDt;
    }

    const interpolation = this.accumulator / GAME_CONFIG.world.fixedDt;
    this.onRender(interpolation);

    this.rafId = requestAnimationFrame(this.loop);
  };
}
