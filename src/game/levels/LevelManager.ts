import { Enemy, Platform } from '../types';
import { GAME_CONFIG } from '../config/gameConfig';

export interface LevelInfo {
  level: number;
  name: string;
  subtitle: string;
  bgGradient: [string, string];
  accentColor: string;
  platforms: Platform[];
}

export class LevelManager {
  private levelConfigs: Record<number, LevelInfo> = {
    1: {
      level: 1,
      name: "Jungle Entrance",
      subtitle: "Welcome to the Wild",
      bgGradient: ["#064e3b", "#022c22"],
      accentColor: "#34d399",
      platforms: [
        { x: 0, y: 840, width: 1600, height: 60 },
        { x: 250, y: 660, width: 400, height: 50 },
        { x: 950, y: 600, width: 450, height: 50 },
        { x: 600, y: 420, width: 400, height: 50 },
      ]
    },
    2: {
      level: 2,
      name: "Canopy Climb",
      subtitle: "Reach for the Sky",
      bgGradient: ["#047857", "#064e3b"],
      accentColor: "#10b981",
      platforms: [
        { x: 0, y: 840, width: 1600, height: 60 },
        { x: 150, y: 680, width: 350, height: 50 },
        { x: 600, y: 540, width: 400, height: 50 },
        { x: 1100, y: 400, width: 350, height: 50 },
        { x: 400, y: 280, width: 500, height: 50 },
      ]
    },
    3: {
      level: 3,
      name: "Treetop Bridges",
      subtitle: "High Altitude Hazard",
      bgGradient: ["#0f766e", "#115e59"],
      accentColor: "#2dd4bf",
      platforms: [
        { x: 0, y: 840, width: 500, height: 60 },
        { x: 600, y: 840, width: 1000, height: 60 },
        { x: 100, y: 650, width: 350, height: 50 },
        { x: 550, y: 500, width: 500, height: 50 },
        { x: 1150, y: 350, width: 350, height: 50 },
        { x: 200, y: 250, width: 400, height: 50 },
      ]
    },
    4: {
      level: 4,
      name: "Misty Waterfalls",
      subtitle: "Cascading Ledges",
      bgGradient: ["#1e3a8a", "#0f172a"],
      accentColor: "#38bdf8",
      platforms: [
        { x: 0, y: 840, width: 1600, height: 60 },
        { x: 200, y: 700, width: 300, height: 50 },
        { x: 600, y: 580, width: 400, height: 50 },
        { x: 1100, y: 460, width: 350, height: 50 },
        { x: 700, y: 320, width: 300, height: 50 },
        { x: 200, y: 220, width: 350, height: 50 },
      ]
    },
    5: {
      level: 5,
      name: "Ancient Ruins",
      subtitle: "Sacred Pillars",
      bgGradient: ["#78350f", "#451a03"],
      accentColor: "#fbbf24",
      platforms: [
        { x: 0, y: 840, width: 1600, height: 60 },
        { x: 100, y: 660, width: 300, height: 50 },
        { x: 500, y: 660, width: 250, height: 50 },
        { x: 850, y: 660, width: 250, height: 50 },
        { x: 1200, y: 660, width: 300, height: 50 },
        { x: 300, y: 450, width: 400, height: 50 },
        { x: 900, y: 450, width: 400, height: 50 },
        { x: 600, y: 260, width: 400, height: 50 },
      ]
    },
    6: {
      level: 6,
      name: "Volcano Slopes",
      subtitle: "Rising Temperature",
      bgGradient: ["#881337", "#4c0519"],
      accentColor: "#f43f5e",
      platforms: [
        { x: 0, y: 840, width: 400, height: 60 },
        { x: 500, y: 840, width: 600, height: 60 },
        { x: 1200, y: 840, width: 400, height: 60 },
        { x: 200, y: 640, width: 350, height: 50 },
        { x: 1050, y: 640, width: 350, height: 50 },
        { x: 550, y: 460, width: 500, height: 50 },
        { x: 300, y: 280, width: 300, height: 50 },
        { x: 1000, y: 280, width: 300, height: 50 },
      ]
    },
    7: {
      level: 7,
      name: "Sky Islands",
      subtitle: "Floating Cliffs",
      bgGradient: ["#312e81", "#1e1b4b"],
      accentColor: "#818cf8",
      platforms: [
        { x: 0, y: 840, width: 350, height: 60 },
        { x: 450, y: 720, width: 300, height: 50 },
        { x: 850, y: 720, width: 300, height: 50 },
        { x: 1250, y: 840, width: 350, height: 60 },
        { x: 200, y: 520, width: 350, height: 50 },
        { x: 1050, y: 520, width: 350, height: 50 },
        { x: 600, y: 340, width: 400, height: 50 },
        { x: 200, y: 180, width: 300, height: 50 },
      ]
    },
    8: {
      level: 8,
      name: "Twilight Cavern",
      subtitle: "Shadows in the Dark",
      bgGradient: ["#581c87", "#2e1065"],
      accentColor: "#c084fc",
      platforms: [
        { x: 0, y: 840, width: 1600, height: 60 },
        { x: 150, y: 680, width: 300, height: 50 },
        { x: 550, y: 600, width: 500, height: 50 },
        { x: 1150, y: 680, width: 300, height: 50 },
        { x: 300, y: 440, width: 400, height: 50 },
        { x: 900, y: 440, width: 400, height: 50 },
        { x: 600, y: 260, width: 400, height: 50 },
      ]
    },
    9: {
      level: 9,
      name: "Gorilla Fortress",
      subtitle: "Guarded Gateways",
      bgGradient: ["#701a75", "#4a044e"],
      accentColor: "#e879f9",
      platforms: [
        { x: 0, y: 840, width: 1600, height: 60 },
        { x: 100, y: 680, width: 350, height: 50 },
        { x: 500, y: 560, width: 600, height: 50 },
        { x: 1150, y: 680, width: 350, height: 50 },
        { x: 250, y: 420, width: 350, height: 50 },
        { x: 1000, y: 420, width: 350, height: 50 },
        { x: 550, y: 280, width: 500, height: 50 },
      ]
    },
    10: {
      level: 10,
      name: "Gorilla King Lair",
      subtitle: "The Ultimate Showdown",
      bgGradient: ["#991b1b", "#450a0a"],
      accentColor: "#ef4444",
      platforms: [
        { x: 0, y: 840, width: 1600, height: 60 },
        { x: 150, y: 600, width: 350, height: 50 },
        { x: 1100, y: 600, width: 350, height: 50 },
        { x: 550, y: 420, width: 500, height: 50 },
      ]
    }
  };

  public getLevelInfo(level: number): LevelInfo {
    return this.levelConfigs[level] || this.levelConfigs[1];
  }

  public getPlatformsForLevel(level: number): Platform[] {
    return this.getLevelInfo(level).platforms;
  }

  public getTotalLevels(): number {
    return 10;
  }

  public getEnemiesForLevel(level: number, playerX: number): Enemy[] {
    const enemies: Enemy[] = [];
    const platforms = this.getPlatformsForLevel(level);

    if (level === 10) {
      // Boss level: Gorilla King
      enemies.push({
        x: 800, y: 520, width: 320, height: 320,
        vx: 3, vy: 0, facingRight: true, onGround: false,
        alive: true, patrolRange: { min: 100, max: 1500 },
        type: 'boss', hp: GAME_CONFIG.enemies.boss.maxHp, maxHp: GAME_CONFIG.enemies.boss.maxHp
      });
      return enemies;
    }

    const count = Math.min(12, 2 + Math.floor(level * 0.9));
    for (let i = 0; i < count; i++) {
      let spawned = false;
      let attempts = 0;
      while (!spawned && attempts < 25) {
        const plat = platforms[Math.floor(Math.random() * platforms.length)];
        const spawnX = plat.x + Math.random() * (plat.width - 120);

        if (Math.abs(spawnX - playerX) > 350) {
          const isAir = Math.random() > 0.6 && level >= 2;
          const type = isAir ? 'air' : 'ground';
          const speedMultiplier = 1 + (level * 0.08);

          enemies.push({
            x: spawnX,
            y: type === 'air' ? Math.max(100, plat.y - 200 - Math.random() * 100) : plat.y - 120,
            width: type === 'air' ? GAME_CONFIG.enemies.air.width : GAME_CONFIG.enemies.ground.width,
            height: type === 'air' ? GAME_CONFIG.enemies.air.height : GAME_CONFIG.enemies.ground.height,
            vx: (Math.random() > 0.5 ? 1 : -1) * (type === 'air' ? GAME_CONFIG.enemies.air.speed : GAME_CONFIG.enemies.ground.speed) * speedMultiplier,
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

