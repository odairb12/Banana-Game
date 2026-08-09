import { assetManager } from '../resources/AssetManager';
import { camera } from './Camera';
import { particleSystem } from '../effects/ParticleSystem';
import { GAME_CONFIG } from '../config/gameConfig';
import { Enemy, Entity, Platform, Projectile } from '../types';

export class Renderer {
  private ctx: CanvasRenderingContext2D | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private dpr: number = 1;

  public setContext(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    this.resize();
  }

  public resize() {
    if (!this.canvas || !this.ctx) return;
    
    // Set display size (css pixels)
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    
    // Set actual resolution
    this.canvas.width = width * this.dpr;
    this.canvas.height = height * this.dpr;
    
    // Scale context to match logical resolution (1600x900)
    const scaleX = (width * this.dpr) / GAME_CONFIG.world.width;
    const scaleY = (height * this.dpr) / GAME_CONFIG.world.height;
    this.ctx.scale(scaleX, scaleY);
  }

  public render(
    state: {
      player: Entity;
      pineapple: Entity;
      enemies: Enemy[];
      projectiles: Projectile[];
      platforms: Platform[];
      isInvulnerable: boolean;
    },
    interpolation: number
  ) {
    if (!this.ctx) return;
    const ctx = this.ctx;

    // 1. Clear & Background
    ctx.clearRect(0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
    const bg = assetManager.getImage('background');
    if (bg) {
      ctx.drawImage(bg, 0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
      ctx.fillStyle = 'rgba(6, 78, 59, 0.4)'; // Jungle tint
      ctx.fillRect(0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
    } else {
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
    }

    camera.apply(ctx);

    // 2. Shadows
    this.drawShadows(ctx, state);

    // 3. Platforms
    this.drawPlatforms(ctx, state.platforms);

    // 4. Pineapple
    this.drawPineapple(ctx, state.pineapple);

    // 5. Enemies
    this.drawEnemies(ctx, state.enemies);

    // 6. Player
    if (!state.isInvulnerable || Math.floor(Date.now() / 100) % 2 === 0) {
      this.drawPlayer(ctx, state.player);
    }

    // 7. Projectiles
    this.drawProjectiles(ctx, state.projectiles);

    // 8. Particles
    particleSystem.draw(ctx);

    camera.restore(ctx);
  }

  private drawShadows(ctx: CanvasRenderingContext2D, state: any) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    const entities = [state.player, state.pineapple, ...state.enemies.filter((e: any) => e.alive)];
    
    entities.forEach(entity => {
      const shadowY = GAME_CONFIG.world.height - 20; // Default floor shadow
      // Find closest platform below
      let closestPlatformY = shadowY;
      state.platforms.forEach((p: any) => {
        if (entity.x + entity.width > p.x && entity.x < p.x + p.width && entity.y + entity.height <= p.y + 10) {
          if (p.y < closestPlatformY) closestPlatformY = p.y;
        }
      });

      const dist = closestPlatformY - (entity.y + entity.height);
      const scale = Math.max(0.2, 1 - dist / 500);
      
      ctx.beginPath();
      ctx.ellipse(
        entity.x + entity.width / 2,
        closestPlatformY,
        (entity.width / 2) * scale,
        (entity.width / 8) * scale,
        0, 0, Math.PI * 2
      );
      ctx.fill();
    });
    ctx.restore();
  }

  private drawPlatforms(ctx: CanvasRenderingContext2D, platforms: Platform[]) {
    const platImg = assetManager.getImage('platform');
    platforms.forEach((plat, i) => {
      if (platImg) {
        ctx.drawImage(platImg, plat.x, plat.y, plat.width, plat.height);
        ctx.fillStyle = i === 0 ? '#34d399' : '#10b981';
        ctx.fillRect(plat.x, plat.y, plat.width, i === 0 ? 8 : 4);
      } else {
        ctx.fillStyle = i === 0 ? '#065f46' : '#78350f';
        ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
      }
    });
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, player: Entity) {
    const img = assetManager.getImage('banana');
    ctx.save();
    
    // Procedural Animation (Run Bob)
    let offsetY = 0;
    let rotation = 0;
    let scaleX = 1;
    let scaleY = 1;

    if (!player.onGround) {
      // Jump/Fall stretch
      scaleY = player.vy < 0 ? 1.1 : 1.05;
      scaleX = 0.95;
    } else if (Math.abs(player.vx) > 0.1) {
      // Run bob
      offsetY = Math.sin(Date.now() * 0.015) * 5;
      rotation = Math.sin(Date.now() * 0.015) * 0.05;
    } else {
      // Idle breathing
      scaleY = 1 + Math.sin(Date.now() * 0.003) * 0.02;
    }

    ctx.translate(player.x + player.width / 2, player.y + player.height + offsetY);
    if (!player.facingRight) ctx.scale(-1, 1);
    ctx.scale(scaleX, scaleY);
    ctx.rotate(rotation);

    if (img) {
      ctx.drawImage(img, -player.width / 2, -player.height, player.width, player.height);
    } else {
      ctx.fillStyle = 'yellow';
      ctx.fillRect(-player.width / 2, -player.height, player.width, player.height);
    }
    
    ctx.restore();
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, enemies: Enemy[]) {
    enemies.forEach(enemy => {
      if (!enemy.alive) return;
      let img = assetManager.getImage(enemy.type === 'boss' ? 'gorilla' : (enemy.type === 'air' ? 'bat' : 'monkey'));
      
      ctx.save();
      // Animation
      let offsetY = 0;
      if (enemy.type === 'air') {
        offsetY = Math.sin(Date.now() * 0.005) * 10;
      } else if (Math.abs(enemy.vx) > 0) {
        offsetY = Math.sin(Date.now() * 0.01) * 5;
      }

      ctx.translate(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2 + offsetY);
      if (!enemy.facingRight) ctx.scale(-1, 1);
      
      if (img) {
        ctx.drawImage(img, -enemy.width / 2, -enemy.height / 2, enemy.width, enemy.height);
      } else {
        ctx.fillStyle = enemy.type === 'boss' ? '#ef4444' : 'brown';
        ctx.fillRect(-enemy.width / 2, -enemy.height / 2, enemy.width, enemy.height);
      }
      ctx.restore();
    });
  }

  private drawPineapple(ctx: CanvasRenderingContext2D, pineapple: Entity) {
    const img = assetManager.getImage('pineapple');
    ctx.save();
    const bob = Math.sin(Date.now() * 0.005) * 8;
    ctx.translate(pineapple.x, pineapple.y + bob);
    if (img) {
      ctx.drawImage(img, 0, 0, pineapple.width, pineapple.height);
    } else {
      ctx.fillStyle = 'orange';
      ctx.fillRect(0, 0, pineapple.width, pineapple.height);
    }
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
    projectiles.forEach(p => {
      if (!p.active) return;
      ctx.save();
      ctx.translate(p.x + p.width / 2, p.y + p.height / 2);
      
      // Fireball visual
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.width / 2);
      gradient.addColorStop(0, '#fff');
      gradient.addColorStop(0.3, '#fbbf24');
      gradient.addColorStop(1, '#f97316');
      
      ctx.fillStyle = gradient;
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#f97316';
      
      ctx.beginPath();
      ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    });
  }
}

export const renderer = new Renderer();
