import { Vector2 } from '../types';
import { GAME_CONFIG } from '../config/gameConfig';

export class Camera {
  public x: number = 0;
  public y: number = 0;
  private trauma: number = 0;
  private shakeOffset: Vector2 = { x: 0, y: 0 };

  public update(dt: number) {
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.5);
      const shakeAmount = Math.pow(this.trauma, 2);
      this.shakeOffset.x = (Math.random() * 2 - 1) * 30 * shakeAmount;
      this.shakeOffset.y = (Math.random() * 2 - 1) * 30 * shakeAmount;
    } else {
      this.shakeOffset.x = 0;
      this.shakeOffset.y = 0;
    }
  }

  public addTrauma(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public apply(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.shakeOffset.x, this.shakeOffset.y);
  }

  public restore(ctx: CanvasRenderingContext2D) {
    ctx.restore();
  }
}

export const camera = new Camera();
