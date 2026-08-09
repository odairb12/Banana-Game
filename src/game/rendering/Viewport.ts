import { GAME_CONFIG } from '../config/gameConfig';

export class GameViewport {
  public displayWidth: number = 1600;
  public displayHeight: number = 900;
  public dpr: number = 1;
  public scale: number = 1;
  public offsetX: number = 0;
  public offsetY: number = 0;
  public visibleLogicalWidth: number = 1600;
  public visibleLogicalHeight: number = 900;
  public isPortrait: boolean = false;

  public update(clientWidth: number, clientHeight: number): boolean {
    if (clientWidth <= 0 || clientHeight <= 0) return false;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5); // Cap DPR at 2.5 for mobile performance
    this.displayWidth = clientWidth;
    this.displayHeight = clientHeight;

    const aspect = clientWidth / clientHeight;
    this.isPortrait = aspect < 1.0;

    // Always use uniform scale based on world dimensions (1600x900)
    const scaleX = clientWidth / GAME_CONFIG.world.width;
    const scaleY = clientHeight / GAME_CONFIG.world.height;

    // Scale to fit nicely inside container (letterbox)
    this.scale = Math.min(scaleX, scaleY);

    this.visibleLogicalWidth = GAME_CONFIG.world.width;
    this.visibleLogicalHeight = GAME_CONFIG.world.height;

    this.offsetX = Math.max(0, (clientWidth - GAME_CONFIG.world.width * this.scale) / 2);
    this.offsetY = Math.max(0, (clientHeight - GAME_CONFIG.world.height * this.scale) / 2);

    return true;
  }

  public applyToCanvas(canvas: HTMLCanvasElement) {
    const backingWidth = Math.floor(this.displayWidth * this.dpr);
    const backingHeight = Math.floor(this.displayHeight * this.dpr);

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
    }
  }

  public applyTransform(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(
      this.scale * this.dpr,
      0,
      0,
      this.scale * this.dpr,
      this.offsetX * this.dpr,
      this.offsetY * this.dpr
    );
  }

  public resetTransform(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

export const viewport = new GameViewport();
