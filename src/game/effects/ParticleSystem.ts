import { Particle } from '../types';
import { GAME_CONFIG } from '../config/gameConfig';

export class ParticleSystem {
  private particles: Particle[] = [];

  public spawn(x: number, y: number, type: Particle['type'], count: number = 5, color?: string) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= GAME_CONFIG.particles.maxParticles) return;

      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        maxLife: 0.5 + Math.random() * 0.5,
        size: Math.random() * 8 + 4,
        alpha: 1.0,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.2,
        color: color || this.getDefaultColor(type),
        type
      });
    }
  }

  private getDefaultColor(type: Particle['type']): string {
    switch (type) {
      case 'fire': return '#f97316';
      case 'leaf': return '#4ade80';
      case 'dust': return '#d1d5db';
      case 'spark': return '#fef08a';
      case 'hit': return '#ffffff';
      case 'defeat': return '#ef4444';
      default: return '#ffffff';
    }
  }

  public update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt / p.maxLife;
      
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      p.x += p.vx * (dt * 60);
      p.y += p.vy * (dt * 60);
      p.rotation += p.rotationSpeed * (dt * 60);
      p.alpha = p.life;
      
      // Gravity for some particles
      if (p.type === 'dust' || p.type === 'leaf') {
        p.vy += 0.1 * (dt * 60);
      }
    }
  }

  public draw(ctx: CanvasRenderingContext2D) {
    this.particles.forEach(p => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      
      if (p.type === 'spark' || p.type === 'fire') {
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
      }
      
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    });
  }
}

export const particleSystem = new ParticleSystem();
