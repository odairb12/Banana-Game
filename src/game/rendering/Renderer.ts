import { assetManager } from '../resources/AssetManager';
import { camera } from './Camera';
import { particleSystem } from '../effects/ParticleSystem';
import { GAME_CONFIG } from '../config/gameConfig';
import { Enemy, Entity, Platform, Projectile } from '../types';
import { levelManager } from '../levels/LevelManager';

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
      level?: number;
    },
    interpolation: number
  ) {
    if (!this.ctx) return;
    const ctx = this.ctx;

    const currentLevel = state.level || 1;

    // 1. Clear & Background
    ctx.clearRect(0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
    
    // Draw Multi-layered Background with level theme
    this.drawBackground(ctx, currentLevel);

    camera.apply(ctx);

    // 2. Shadows
    this.drawShadows(ctx, state);

    // 3. Platforms
    this.drawPlatforms(ctx, state.platforms, currentLevel);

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

    // 9. Post-processing (Vignette & Light Shafts)
    this.drawAtmosphere(ctx);
  }

  private drawBackground(ctx: CanvasRenderingContext2D, level: number) {
    const info = levelManager.getLevelInfo(level);
    const bg = assetManager.getImage('background');
    if (bg) {
      ctx.drawImage(bg, 0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, GAME_CONFIG.world.height);
      grad.addColorStop(0, info.bgGradient[0]);
      grad.addColorStop(1, info.bgGradient[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
    }

    // Level-based Ambient Tint Overlay
    ctx.fillStyle = info.bgGradient[0] + '33'; // 20% opacity tint
    ctx.fillRect(0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
  }

  private drawAtmosphere(ctx: CanvasRenderingContext2D) {
    // 1. Light Shafts (God Rays)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const time = Date.now() * 0.001;
    for (let i = 0; i < 5; i++) {
      const x = (GAME_CONFIG.world.width * 0.2) + (i * 300) + Math.sin(time + i) * 50;
      const width = 150 + Math.sin(time * 0.5 + i) * 50;
      
      const grad = ctx.createLinearGradient(x, 0, x + 200, GAME_CONFIG.world.height);
      grad.addColorStop(0, 'rgba(253, 230, 138, 0.2)');
      grad.addColorStop(1, 'rgba(253, 230, 138, 0)');
      
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + width, 0);
      ctx.lineTo(x + width - 300, GAME_CONFIG.world.height);
      ctx.lineTo(x - 300, GAME_CONFIG.world.height);
      ctx.fill();
    }
    ctx.restore();

    // 2. Vignette
    const vignette = ctx.createRadialGradient(
      GAME_CONFIG.world.width / 2, GAME_CONFIG.world.height / 2, 0,
      GAME_CONFIG.world.width / 2, GAME_CONFIG.world.height / 2, GAME_CONFIG.world.width * 0.8
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 20, 10, 0.6)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, GAME_CONFIG.world.width, GAME_CONFIG.world.height);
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

  private drawPlatforms(ctx: CanvasRenderingContext2D, platforms: Platform[], level: number = 1) {
    const info = levelManager.getLevelInfo(level);
    const platImages = assetManager.getImages('platform');
    const platImg = platImages ? platImages[0] : undefined;
    platforms.forEach((plat) => {
      if (platImg) {
        ctx.drawImage(platImg, plat.x, plat.y, plat.width, plat.height);
        // Level Accent Top Border
        ctx.fillStyle = info.accentColor;
        ctx.fillRect(plat.x, plat.y, plat.width, 4);
      } else {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
        ctx.fillStyle = info.accentColor;
        ctx.fillRect(plat.x, plat.y, plat.width, 6);
      }
    });
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, player: Entity) {
    const images = assetManager.getImages('banana');
    const frameIndex = player.animationController?.getFrameIndex() || 0;
    const img = images ? images[frameIndex] : undefined;
    ctx.save();
    
    let offsetY = 0;
    let rotation = 0;
    let scaleX = 1;
    let scaleY = 1;

    if (!player.onGround) {
      // Jump/Fall squash and stretch
      if (player.vy < 0) {
        // Jumping up: stretch vertical
        scaleY = 1.15;
        scaleX = 0.85;
        rotation = player.vx * 0.02;
      } else {
        // Falling down: stretch slightly
        scaleY = 1.05;
        scaleX = 0.95;
        rotation = player.vx * 0.01;
      }
    } else if (Math.abs(player.vx) > 0.5) {
      // Running: bob and tilt
      const runCycle = Date.now() * 0.015;
      offsetY = Math.abs(Math.sin(runCycle)) * -10;
      rotation = Math.sin(runCycle) * 0.1;
      // Lean into the run
      rotation += (player.vx > 0 ? 0.05 : -0.05);
      // Small squash on impact of the bob
      if (offsetY > -2) {
        scaleY = 0.9;
        scaleX = 1.1;
      }
    } else {
      // Idle breathing
      const idleCycle = Date.now() * 0.003;
      scaleY = 1 + Math.sin(idleCycle) * 0.03;
      scaleX = 1 - Math.sin(idleCycle) * 0.03;
    }

    ctx.translate(player.x + player.width / 2, player.y + player.height + offsetY);
    if (!player.facingRight) ctx.scale(-1, 1);
    ctx.scale(scaleX, scaleY);
    ctx.rotate(rotation);

    if (img) {
      ctx.drawImage(img, -player.width / 2, -player.height, player.width, player.height);
    } else {
      ctx.fillStyle = '#fbce07';
      ctx.fillRect(-player.width / 2, -player.height, player.width, player.height);
    }
    
    ctx.restore();
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, enemies: Enemy[]) {
    enemies.forEach(enemy => {
      if (!enemy.alive) return;
      const key = enemy.type === 'boss' ? 'gorilla' : (enemy.type === 'air' ? 'bat' : 'monkey');
      const images = assetManager.getImages(key);
      const frameIndex = images ? Math.floor(Date.now() / 200) % images.length : 0;
      const img = images ? images[frameIndex] : undefined;
      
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
    const images = assetManager.getImages('pineapple');
    const frameIndex = pineapple.vx !== 0 ? 1 : 0;
    const img = images ? images[frameIndex] : undefined;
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
