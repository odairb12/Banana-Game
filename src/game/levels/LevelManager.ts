import { Enemy, Entity, GameStatus, Platform, Projectile } from '../types';
import { GAME_CONFIG } from '../config/gameConfig';

export class LevelManager {
  private platforms: Platform[] = [
    { x: 0, y: 840, width: 1600, height: 60 }, // Ground
    { x: 200, y: 650, width: 450, height: 70 },
    { x: 900, y: 580, width: 550, height: 70 },
    { x: 500, y: 380, width: 450, height: 70 },
    { x: 1000, y: 250, width: 400, height: 70 },
  ];

  public getPlatforms() {
    return this.platforms;
  }

  public getEnemiesForLevel(level: number, playerX: number): Enemy[] {
    const enemies: Enemy[] = [];
    
    if (level === 10) {
      // Boss level
      enemies.push({
        x: 800, y: 520, width: 320, height: 320,
        vx: 2.5, vy: 0, facingRight: true, onGround: false,
        alive: true, patrolRange: { min: 200, max: 1400 },
        type: 'boss', hp: GAME_CONFIG.enemies.boss.maxHp, maxHp: GAME_CONFIG.enemies.boss.maxHp
      });
      return enemies;
    }

    const count = Math.min(10, 1 + Math.floor(level / 1.5));
    for (let i = 0; i < count; i++) {
      let spawned = false;
      let attempts = 0;
      while (!spawned && attempts < 20) {
        const plat = this.platforms[Math.floor(Math.random() * this.platforms.length)];
        const spawnX = plat.x + Math.random() * (plat.width - 120);
        
        if (Math.abs(spawnX - playerX) > 400) {
          const type = Math.random() > 0.7 && level > 3 ? 'air' : 'ground';
          enemies.push({
            x: spawnX,
            y: type === 'air' ? plat.y - 300 : plat.y - 120,
            width: type === 'air' ? GAME_CONFIG.enemies.air.width : GAME_CONFIG.enemies.ground.width,
            height: type === 'air' ? GAME_CONFIG.enemies.air.height : GAME_CONFIG.enemies.ground.height,
            vx: (Math.random() > 0.5 ? 1 : -1) * (type === 'air' ? GAME_CONFIG.enemies.air.speed : GAME_CONFIG.enemies.ground.speed),
            vy: 0, facingRight: true, onGround: false, alive: true,
            patrolRange: { min: plat.x, max: plat.x + plat.width },
            type
          });
          spawned = true;
        }
        attempts++;
      }
    }
    return enemies;
  }
}

export const levelManager = new LevelManager();
