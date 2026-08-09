export interface Entity {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  onGround: boolean;
  hp?: number;
  maxHp?: number;
}

export interface Enemy extends Entity {
  alive: boolean;
  patrolRange: { min: number; max: number };
  type?: 'ground' | 'air' | 'boss';
}

export interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Projectile {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  active: boolean;
}

export interface GameState {
  player: Entity;
  pineapple: Entity;
  enemies: Enemy[];
  projectiles: Projectile[];
  platforms: Platform[];
  score: number;
  level: number;
  status: 'idle' | 'playing' | 'gameOver' | 'win';
}
