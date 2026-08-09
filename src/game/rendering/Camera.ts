import { Vector2 } from '../types';
import { GAME_CONFIG } from '../config/gameConfig';
import { viewport } from './Viewport';

export class Camera {
  public x: number = 0;
  public y: number = 0;
  private trauma: number = 0;
  private shakeOffset: Vector2 = { x: 0, y: 0 };

  public update(dt: number, targetX?: number, targetY?: number) {
    // 1. Camera Shake Update
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.5);
      const shakeAmount = Math.pow(this.trauma, 2);
      this.shakeOffset.x = (Math.random() * 2 - 1) * 25 * shakeAmount;
      this.shakeOffset.y = (Math.random() * 2 - 1) * 25 * shakeAmount;
    } else {
      this.shakeOffset.x = 0;
      this.shakeOffset.y = 0;
    }

    // 2. Camera Viewport Tracking
    if (targetX !== undefined) {
      const visWidth = viewport.visibleLogicalWidth;
      const visHeight = viewport.visibleLogicalHeight;

      let goalX = targetX - visWidth / 2;
      let goalY = targetY !== undefined ? targetY - visHeight / 2 : 0;

      // Clamp camera within world bounds
      const maxCamX = Math.max(0, GAME_CONFIG.world.width - visWidth);
      const maxCamY = Math.max(0, GAME_CONFIG.world.height - visHeight);

      goalX = Math.max(0, Math.min(goalX, maxCamX));
      goalY = Math.max(0, Math.min(goalY, maxCamY));

      // Smooth camera interpolation
      const lerpSpeed = Math.min(1, dt * 6);
      this.x += (goalX - this.x) * lerpSpeed;
      this.y += (goalY - this.y) * lerpSpeed;
    } else {
      this.x = 0;
      this.y = 0;
    }
  }

  public addTrauma(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public apply(ctx: CanvasRenderingContext2D) {
    ctx.save();
    // Offset drawing by camera position + shake
    const renderX = -Math.round(this.x) + this.shakeOffset.x;
    const renderY = -Math.round(this.y) + this.shakeOffset.y;
    ctx.translate(renderX, renderY);
  }

  public restore(ctx: CanvasRenderingContext2D) {
    ctx.restore();
  }
}

export const camera = new Camera();
