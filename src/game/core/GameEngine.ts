import { GameLoop } from './GameLoop';
import { inputManager } from '../input/InputManager';
import { renderer } from '../rendering/Renderer';
import { physicsSystem } from '../physics/physics';
import { assetManager } from '../resources/AssetManager';
import { audioManager } from '../audio/AudioManager';
import { levelManager } from '../levels/LevelManager';
import { particleSystem } from '../effects/ParticleSystem';
import { camera } from '../rendering/Camera';
import { GAME_CONFIG } from '../config/gameConfig';
import { Enemy, Entity, GameStatus, InputAction, Platform, Projectile } from '../types';
import { isStomp, resolvePlatformCollision, intersectsAABB } from '../physics/collisions';

export class GameEngine {
  private loop: GameLoop;
  private status: GameStatus = 'idle';
  private score: number = 0;
  private level: number = 1;
  
  private player: Entity = this.createPlayer();
  private pineapple: Entity = this.createPineapple();
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private platforms: Platform[] = levelManager.getPlatforms();

  private lastFireTime: number = 0;
  private invulnerabilityTimer: number = 0;
  private hitStopTimer: number = 0;

  // React Callbacks
  private onStateChange?: (state: { score: number; level: number; status: GameStatus; playerHp: number; bossHp?: number }) => void;

  constructor() {
    this.loop = new GameLoop(
      (dt) => this.update(dt),
      (interpolation) => this.render(interpolation)
    );
  }

  public async init(canvas: HTMLCanvasElement, onStateChange: any) {
    this.onStateChange = onStateChange;
    renderer.setContext(canvas);
    this.status = 'loading';
    this.notify();

    await assetManager.loadAll();
    audioManager.initialize();
    
    this.status = 'idle';
    this.notify();
  }

  public start() {
    if (this.status === 'playing') return;
    this.reset();
    this.status = 'playing';
    audioManager.startMusic();
    this.loop.start();
    this.notify();
  }

  private reset() {
    this.score = 0;
    this.level = 1;
    this.player = this.createPlayer();
    this.pineapple = this.createPineapple();
    this.enemies = levelManager.getEnemiesForLevel(1, this.player.x);
    this.projectiles = [];
    this.invulnerabilityTimer = 0;
    this.hitStopTimer = 0;
  }

  private createPlayer(): Entity {
    return {
      x: 100, y: 600, 
      width: GAME_CONFIG.player.width, height: GAME_CONFIG.player.height,
      vx: 0, vy: 0, facingRight: true, onGround: false,
      hp: GAME_CONFIG.player.maxHp, maxHp: GAME_CONFIG.player.maxHp
    };
  }

  private createPineapple(): Entity {
    return {
      x: 1300, y: 100,
      width: GAME_CONFIG.pineapple.width, height: GAME_CONFIG.pineapple.height,
      vx: 0, vy: 0, facingRight: true, onGround: false
    };
  }

  private update(dt: number) {
    if (this.status !== 'playing') return;

    // Atmospheric effects
    if (Math.random() < 0.05) {
      particleSystem.spawn(Math.random() * GAME_CONFIG.world.width, -50, 'leaf', 1);
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      return;
    }

    inputManager.update();
    
    // Update Timers
    if (this.invulnerabilityTimer > 0) this.invulnerabilityTimer -= dt;
    if (this.lastFireTime > 0) this.lastFireTime -= dt;

    // Player Update
    physicsSystem.updatePlayer(this.player, dt);

    // Fireball
    if (inputManager.isPressed(InputAction.FIRE) && this.lastFireTime <= 0) {
      this.shoot();
      this.lastFireTime = GAME_CONFIG.projectiles.fireRate;
    }

    // Pineapple AI
    this.updatePineapple(dt);

    // Enemies Update
    this.updateEnemies(dt);

    // Projectiles Update
    this.updateProjectiles(dt);

    // Collisions
    this.handleCollisions();

    // Effects
    particleSystem.update(dt);
    camera.update(dt);

    // Win/Lose Checks
    if (this.player.hp! <= 0) {
      this.status = 'gameOver';
      audioManager.stopMusic();
      audioManager.playSfx('gameOver');
      this.loop.stop();
    }

    this.notify();
  }

  private shoot() {
    const vx = this.player.facingRight ? GAME_CONFIG.projectiles.speed : -GAME_CONFIG.projectiles.speed;
    this.projectiles.push({
      x: this.player.facingRight ? this.player.x + this.player.width : this.player.x - GAME_CONFIG.projectiles.width,
      y: this.player.y + this.player.height / 2 - 20,
      width: GAME_CONFIG.projectiles.width,
      height: GAME_CONFIG.projectiles.height,
      vx, vy: 0, active: true
    });
    audioManager.playSfx('shoot');
  }

  private updatePineapple(dt: number) {
    const p = this.pineapple;
    const pl = this.player;
    const dist = Math.sqrt(Math.pow(p.x - pl.x, 2) + Math.pow(p.y - pl.y, 2));

    if (dist < GAME_CONFIG.pineapple.escapeDist) {
      p.vx = (p.x < pl.x ? -1 : 1) * 5;
      if (p.onGround && Math.random() < GAME_CONFIG.pineapple.jumpChance) {
        p.vy = GAME_CONFIG.player.jumpForce * 0.7;
        p.onGround = false;
      }
    } else {
      p.vx *= 0.95;
    }

    physicsSystem.updateEntity(p, dt);
    
    // Pineapple bounds
    if (p.x < 0) p.x = 0;
    if (p.x + p.width > GAME_CONFIG.world.width) p.x = GAME_CONFIG.world.width - p.width;

    // Collect check
    if (intersectsAABB(pl, p)) {
      this.score += 100;
      audioManager.playSfx('collect');
      particleSystem.spawn(p.x + p.width / 2, p.y + p.height / 2, 'collect', 15, '#fbbf24');
      p.x = Math.random() * (GAME_CONFIG.world.width - 200) + 100;
      p.y = 50;
      p.vx = (Math.random() - 0.5) * 20;
    }
  }

  private updateEnemies(dt: number) {
    this.enemies.forEach(e => {
      if (!e.alive) return;

      if (e.type === 'air') {
        e.x += e.vx;
        e.y = (e.baseY || e.y) + Math.sin(Date.now() * GAME_CONFIG.enemies.air.floatFrequency) * GAME_CONFIG.enemies.air.floatAmplitude;
      } else {
        physicsSystem.updateEntity(e, dt);
      }

      // Patrol
      if (e.x <= e.patrolRange.min) {
        e.vx = Math.abs(e.vx);
        e.facingRight = true;
      } else if (e.x + e.width >= e.patrolRange.max) {
        e.vx = -Math.abs(e.vx);
        e.facingRight = false;
      }
    });
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx;
      
      // Spawn trail particles
      if (Math.random() < 0.3) {
        particleSystem.spawn(p.x + p.width / 2, p.y + p.height / 2, 'fire', 1);
      }

      if (p.x < -100 || p.x > GAME_CONFIG.world.width + 100) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Hit enemies
      this.enemies.forEach(e => {
        if (!e.alive || !p.active) return;
        if (intersectsAABB(p, e)) {
          p.active = false;
          this.damageEnemy(e, 1);
        }
      });

      if (!p.active) this.projectiles.splice(i, 1);
    }
  }

  private damageEnemy(enemy: Enemy, amount: number) {
    if (enemy.type === 'boss') {
      enemy.hp = (enemy.hp || 1) - amount;
      this.score += 50;
      camera.addTrauma(0.3);
      particleSystem.spawn(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'hit', 10);
      if (enemy.hp <= 0) {
        this.defeatEnemy(enemy);
      } else {
        audioManager.playSfx('hit');
      }
    } else {
      this.defeatEnemy(enemy);
    }
  }

  private defeatEnemy(enemy: Enemy) {
    enemy.alive = false;
    this.score += 200;
    audioManager.playSfx('defeat');
    particleSystem.spawn(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'defeat', 20);
    camera.addTrauma(0.4);
    
    if (enemy.type === 'boss') {
      this.status = 'win';
      audioManager.stopMusic();
      audioManager.playSfx('victory');
      this.notify();
    } else {
      this.checkLevelProgression();
    }
  }

  private checkLevelProgression() {
    const aliveEnemies = this.enemies.filter(e => e.alive).length;
    if (aliveEnemies === 0) {
      this.level++;
      this.enemies = levelManager.getEnemiesForLevel(this.level, this.player.x);
      audioManager.playSfx('victory');
      // Particle celebration
      particleSystem.spawn(GAME_CONFIG.world.width / 2, GAME_CONFIG.world.height / 2, 'celebration', 50);
    }
  }

  private handleCollisions() {
    const entities = [this.player, this.pineapple, ...this.enemies.filter(e => e.alive)];
    
    entities.forEach(entity => {
      entity.onGround = false;
      this.platforms.forEach(plat => {
        resolvePlatformCollision(entity, plat);
      });
    });

    // Player vs Enemies
    if (this.invulnerabilityTimer <= 0) {
      this.enemies.forEach(e => {
        if (!e.alive) return;
        
        if (isStomp(this.player, e)) {
          this.damageEnemy(e, 2);
          this.player.vy = GAME_CONFIG.player.jumpForce * 0.7;
          this.hitStopTimer = 0.05;
        } else if (intersectsAABB(this.player, e)) {
          this.damagePlayer();
        }
      });
    }
  }

  private damagePlayer() {
    this.player.hp! -= 1;
    this.invulnerabilityTimer = GAME_CONFIG.player.invulnerabilityDuration;
    audioManager.playSfx('hit');
    camera.addTrauma(0.6);
    particleSystem.spawn(this.player.x + this.player.width / 2, this.player.y + this.player.height / 2, 'defeat', 10);
    
    // Knockback
    this.player.vx = this.player.facingRight ? -20 : 20;
    this.player.vy = -10;
  }

  private render(interpolation: number) {
    renderer.render({
      player: this.player,
      pineapple: this.pineapple,
      enemies: this.enemies,
      projectiles: this.projectiles,
      platforms: this.platforms,
      isInvulnerable: this.invulnerabilityTimer > 0
    }, interpolation);
  }

  private notify() {
    if (this.onStateChange) {
      const boss = this.enemies.find(e => e.type === 'boss' && e.alive);
      this.onStateChange({
        score: this.score,
        level: this.level,
        status: this.status,
        playerHp: this.player.hp || 0,
        bossHp: boss?.hp
      });
    }
  }

  public setAction(action: InputAction, state: boolean) {
    inputManager.setActionState(action, state);
  }
}

export const gameEngine = new GameEngine();
