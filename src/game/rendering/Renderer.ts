import { viewport } from './Viewport';
import { backgroundRenderer } from './BackgroundRenderer';
import { platformRenderer } from './PlatformRenderer';
import { spriteRenderer } from './SpriteRenderer';
import { camera } from './Camera';
import { particleSystem } from '../effects/ParticleSystem';
import { GAME_CONFIG } from '../config/gameConfig';
import { Enemy, Entity, Platform, Projectile, CollectibleItem, InputAction } from '../types';

export class Renderer {
  private ctx: CanvasRenderingContext2D | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private resizeObserver: ResizeObserver | null = null;

  public setContext(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.setupResizeObserver();
    this.resize();
  }

  private setupResizeObserver() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }

    if (this.canvas && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    window.removeEventListener('resize', this.onWindowResize);
    window.addEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
  }

  private onWindowResize = () => {
    this.resize();
  };

  public resize() {
    if (!this.canvas || !this.ctx) return;

    const parent = this.canvas.parentElement || this.canvas;
    const clientWidth = parent.clientWidth || window.innerWidth;
    const clientHeight = parent.clientHeight || window.innerHeight;

    const updated = viewport.update(clientWidth, clientHeight);
    if (updated) {
      viewport.applyToCanvas(this.canvas);
    }
  }

  public render(
    state: {
      player: Entity;
      pineapple: Entity;
      enemies: Enemy[];
      projectiles: Projectile[];
      platforms: Platform[];
      items?: CollectibleItem[];
      isInvulnerable: boolean;
      level?: number;
      touchButtons?: Array<{
        action: InputAction;
        x: number;
        y: number;
        radius: number;
        label: string;
        isPressed: boolean;
        color: string;
      }>;
      showVirtualControls?: boolean;
    },
    interpolation: number
  ) {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const currentLevel = state.level || 1;

    // 1. Clear full physical canvas buffer
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 2. Set Viewport Scale & Offset
    viewport.applyTransform(ctx);

    // 3. Draw Background
    backgroundRenderer.drawBackground(
      ctx,
      currentLevel,
      camera.x,
      viewport.visibleLogicalWidth,
      viewport.visibleLogicalHeight
    );

    // 4. Apply Camera Transform (smooth panning & screen shake)
    camera.apply(ctx);

    // 5. Shadows
    this.drawShadows(ctx, state);

    // 6. Platforms (Cap + Tile + Cap)
    platformRenderer.drawPlatforms(ctx, state.platforms, currentLevel);

    // 7. Items
    if (state.items) {
      spriteRenderer.drawItems(ctx, state.items);
    }

    // 8. Entities (Pineapple, Enemies, Player)
    spriteRenderer.drawPineapple(ctx, state.pineapple);
    spriteRenderer.drawEnemies(ctx, state.enemies);

    if (!state.isInvulnerable || Math.floor(Date.now() / 100) % 2 === 0) {
      spriteRenderer.drawPlayer(ctx, state.player);
    }

    // 9. Projectiles & Particles
    spriteRenderer.drawProjectiles(ctx, state.projectiles);
    particleSystem.draw(ctx);

    // 9. Restore Camera
    camera.restore(ctx);

    // 10. Foreground Parallax Overlay (fast moving foreground elements)
    backgroundRenderer.drawForegroundParallax(
      ctx,
      currentLevel,
      camera.x,
      viewport.visibleLogicalWidth,
      viewport.visibleLogicalHeight
    );

    // 11. Post-processing Atmosphere
    this.drawAtmosphere(ctx);

    // 12. On-Screen Virtual Touch Controls (Rendered in screen/logical world space)
    if (state.touchButtons && state.showVirtualControls) {
      this.drawVirtualButtons(ctx, state.touchButtons);
    }

    // 13. Reset Viewport Transform
    viewport.resetTransform(ctx);
  }

  private drawShadows(ctx: CanvasRenderingContext2D, state: any) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    const entities = [state.player, state.pineapple, ...state.enemies.filter((e: any) => e.alive)];

    entities.forEach((entity) => {
      let shadowY = GAME_CONFIG.world.height - 20;
      state.platforms.forEach((p: any) => {
        if (
          entity.x + entity.width > p.x &&
          entity.x < p.x + p.width &&
          entity.y + entity.height <= p.y + 15
        ) {
          if (p.y < shadowY) shadowY = p.y;
        }
      });

      const dist = shadowY - (entity.y + entity.height);
      if (dist > 350) return;

      const scale = Math.max(0.2, 1 - dist / 350);

      ctx.beginPath();
      ctx.ellipse(
        entity.x + entity.width / 2,
        shadowY,
        (entity.width / 2.2) * scale,
        (entity.width / 9) * scale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
    ctx.restore();
  }

  private drawAtmosphere(ctx: CanvasRenderingContext2D) {
    ctx.save();
    // God rays
    ctx.globalCompositeOperation = 'screen';
    const time = Date.now() * 0.001;
    for (let i = 0; i < 4; i++) {
      const x = GAME_CONFIG.world.width * 0.2 + i * 320 + Math.sin(time + i) * 40;
      const width = 120 + Math.sin(time * 0.5 + i) * 40;

      const grad = ctx.createLinearGradient(x, 0, x + 180, GAME_CONFIG.world.height);
      grad.addColorStop(0, 'rgba(253, 230, 138, 0.12)');
      grad.addColorStop(1, 'rgba(253, 230, 138, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + width, 0);
      ctx.lineTo(x + width - 250, GAME_CONFIG.world.height);
      ctx.lineTo(x - 250, GAME_CONFIG.world.height);
      ctx.fill();
    }
    ctx.restore();
  }

  public drawVirtualButtons(
    ctx: CanvasRenderingContext2D,
    buttons: Array<{
      action: InputAction;
      x: number;
      y: number;
      radius: number;
      label: string;
      isPressed: boolean;
      color: string;
    }>
  ) {
    if (!buttons || !buttons.length) return;

    ctx.save();
    buttons.forEach((btn) => {
      ctx.save();

      // Outer glow when pressed
      if (btn.isPressed) {
        ctx.shadowColor = btn.color;
        ctx.shadowBlur = 20;
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 6;
      }

      // Base circle
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, btn.radius, 0, Math.PI * 2);

      if (btn.isPressed) {
        ctx.fillStyle = btn.color;
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      }
      ctx.fill();

      // Border ring
      ctx.lineWidth = btn.isPressed ? 3.5 : 2;
      ctx.strokeStyle = btn.isPressed ? '#ffffff' : 'rgba(255, 255, 255, 0.4)';
      ctx.stroke();

      // Icon/Text
      ctx.fillStyle = btn.isPressed ? '#ffffff' : 'rgba(255, 255, 255, 0.9)';
      ctx.font = btn.action === InputAction.JUMP ? '900 22px sans-serif' : '900 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 4;

      ctx.fillText(btn.label, btn.x, btn.y);

      // Label subtitle for Jump button
      if (btn.action === InputAction.JUMP) {
        ctx.font = '800 11px sans-serif';
        ctx.fillStyle = btn.isPressed ? '#ffffff' : '#6ee7b7';
        ctx.fillText('JUMP', btn.x, btn.y + 22);
      }

      ctx.restore();
    });
    ctx.restore();
  }

  public destroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
  }
}

export const renderer = new Renderer();
