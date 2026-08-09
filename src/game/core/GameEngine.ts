import { AnimationController } from '../animation/AnimationController';
import { AnimationState } from '../animation/animationDefinitions';
import { GameLoop } from './GameLoop';
import { inputManager } from '../input/InputManager';
import { renderer } from '../rendering/Renderer';
import { physicsSystem } from '../physics/physics';
import { assetManager } from '../resources/AssetManager';
import { audioManager } from '../audio/AudioManager';
import { musicManager } from '../audio/MusicManager';
import { levelManager } from '../levels/LevelManager';
import { particleSystem } from '../effects/ParticleSystem';
import { camera } from '../rendering/Camera';
import { viewport } from '../rendering/Viewport';
import { GAME_CONFIG } from '../config/gameConfig';
import { Enemy, Entity, GameStatus, InputAction, Platform, Projectile, CollectibleItem } from '../types';
import { isStomp, resolvePlatformCollision, intersectsAABB } from '../physics/collisions';

import { resolvePlayerAnimation } from '../animation/stateResolver';

export class GameEngine {
  private loop: GameLoop;
  private status: GameStatus = 'idle';
  private score: number = 0;
  private itemsCollected: number = 0;
  private level: number = 1;
  
  private player: Entity = this.createPlayer();
  private pineapple: Entity = this.createPineapple();
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private items: CollectibleItem[] = [];
  private platforms: Platform[] = levelManager.getPlatformsForLevel(1);

  private lastFireTime: number = 0;
  private invulnerabilityTimer: number = 0;
  private hitStopTimer: number = 0;
  private wasOnGround: boolean = false;
  private landingTimer: number = 0;
  private shootingTimer: number = 0;
  private hurtTimer: number = 0;

  // Touch Controls & Canvas reference
  private canvas: HTMLCanvasElement | null = null;
  public showVirtualControls: boolean = false;

  public virtualButtons = [
    { action: InputAction.MOVE_LEFT, x: 90, y: 770, radius: 52, label: '◀', isPressed: false, color: '#38bdf8' },
    { action: InputAction.MOVE_RIGHT, x: 220, y: 770, radius: 52, label: '▶', isPressed: false, color: '#38bdf8' },
    { action: InputAction.FIRE, x: 1340, y: 770, radius: 46, label: '🔥', isPressed: false, color: '#f97316' },
    { action: InputAction.JUMP, x: 1470, y: 715, radius: 65, label: '▲', isPressed: false, color: '#10b981' },
  ];

  // React Callbacks
  private onStateChange?: (state: { score: number; itemsCollected?: number; level: number; status: GameStatus; playerHp: number; bossHp?: number; caught: boolean; levelInfo?: any }) => void;

  constructor() {
    this.loop = new GameLoop(
      (dt) => this.update(dt),
      (interpolation) => this.render(interpolation)
    );
  }

  public async init(canvas: HTMLCanvasElement, onStateChange: any) {
    this.canvas = canvas;
    this.onStateChange = onStateChange;
    renderer.setContext(canvas);
    this.setupTouchControls(canvas);
    this.status = 'loading';
    this.notify();

    await assetManager.loadAll();
    audioManager.initialize();
    
    this.status = 'idle';
    this.notify();
  }

  private setupTouchControls(canvas: HTMLCanvasElement) {
    this.showVirtualControls =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth <= 1024;

    const processTouch = (e: TouchEvent) => {
      if (!this.canvas) return;
      this.showVirtualControls = true;

      if (e.cancelable && e.type !== 'touchcancel') {
        e.preventDefault();
      }

      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const scaleX = viewport.scale || 1;
      const scaleY = viewport.scale || 1;

      const activeActions = new Set<InputAction>();

      for (let i = 0; i < e.touches.length; i++) {
        const touch = e.touches[i];
        const clientX = touch.clientX - rect.left;
        const clientY = touch.clientY - rect.top;

        const logicalX = (clientX - viewport.offsetX) / scaleX;
        const logicalY = (clientY - viewport.offsetY) / scaleY;

        this.virtualButtons.forEach((btn) => {
          const dist = Math.hypot(logicalX - btn.x, logicalY - btn.y);
          if (dist <= btn.radius + 22) {
            activeActions.add(btn.action);
          }
        });
      }

      this.virtualButtons.forEach((btn) => {
        const isPressed = activeActions.has(btn.action);
        if (btn.isPressed !== isPressed) {
          btn.isPressed = isPressed;
          this.setAction(btn.action, isPressed);
        }
      });
    };

    let isMouseDown = false;
    const processMouse = (e: MouseEvent, isUp = false) => {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const scaleX = viewport.scale || 1;
      const scaleY = viewport.scale || 1;

      const clientX = e.clientX - rect.left;
      const clientY = e.clientY - rect.top;

      const logicalX = (clientX - viewport.offsetX) / scaleX;
      const logicalY = (clientY - viewport.offsetY) / scaleY;

      const activeActions = new Set<InputAction>();

      if (!isUp && isMouseDown) {
        this.virtualButtons.forEach((btn) => {
          const dist = Math.hypot(logicalX - btn.x, logicalY - btn.y);
          if (dist <= btn.radius + 15) {
            activeActions.add(btn.action);
          }
        });
      }

      this.virtualButtons.forEach((btn) => {
        const isPressed = activeActions.has(btn.action);
        if (btn.isPressed !== isPressed) {
          btn.isPressed = isPressed;
          this.setAction(btn.action, isPressed);
        }
      });
    };

    canvas.addEventListener('touchstart', processTouch, { passive: false });
    canvas.addEventListener('touchmove', processTouch, { passive: false });
    canvas.addEventListener('touchend', processTouch, { passive: false });
    canvas.addEventListener('touchcancel', processTouch, { passive: false });

    canvas.addEventListener('mousedown', (e) => {
      isMouseDown = true;
      processMouse(e);
    });
    window.addEventListener('mousemove', (e) => {
      if (isMouseDown) processMouse(e);
    });
    window.addEventListener('mouseup', (e) => {
      if (isMouseDown) {
        isMouseDown = false;
        processMouse(e, true);
      }
    });
  }

  public start() {
    if (this.status === 'playing') return;
    this.reset();
    this.status = 'playing';
    musicManager.play('A');
    this.loop.start();
    this.notify();
  }

  public startAtLevel(targetLevel: number) {
    this.score = (targetLevel - 1) * 300;
    this.loadLevel(targetLevel);
    this.status = 'playing';
    if (targetLevel === 10) {
      musicManager.play('BOSS');
    } else {
      musicManager.play('A');
    }
    this.loop.start();
    this.notify();
  }

  private reset() {
    this.score = 0;
    this.itemsCollected = 0;
    this.player = this.createPlayer();
    this.loadLevel(1);
  }

  public loadLevel(levelNumber: number) {
    this.level = levelNumber;
    this.player.x = 100;
    this.player.y = 600;
    this.player.vx = 0;
    this.player.vy = 0;
    if (!this.player.hp || this.player.hp <= 0) {
      this.player.hp = GAME_CONFIG.player.maxHp;
    }

    this.pineapple = this.createPineapple();
    this.platforms = levelManager.getPlatformsForLevel(levelNumber);
    this.enemies = levelManager.getEnemiesForLevel(levelNumber, this.player.x);
    this.projectiles = [];
    this.spawnLevelItems(levelNumber);
    this.invulnerabilityTimer = 0;
    this.hitStopTimer = 0;
  }

  private spawnLevelItems(levelNumber: number) {
    this.items = [];
    this.platforms.forEach((plat, index) => {
      // Spawn items on raised platforms
      if (plat.y >= 820) return;
      const count = Math.min(5, Math.max(1, Math.floor(plat.width / 110)));
      const spacing = plat.width / (count + 1);

      for (let i = 1; i <= count; i++) {
        const x = plat.x + spacing * i - 16;
        const y = plat.y - 38;

        const rand = Math.random();
        let type: 'banana' | 'star' | 'coin' | 'heart' = 'banana';
        let value = 100;

        if (rand < 0.5) {
          type = 'banana';
          value = 100;
        } else if (rand < 0.78) {
          type = 'coin';
          value = 50;
        } else if (rand < 0.92) {
          type = 'star';
          value = 250;
        } else {
          type = 'heart';
          value = 50;
        }

        this.items.push({
          id: `item-${levelNumber}-${index}-${i}`,
          x,
          y,
          width: 32,
          height: 32,
          type,
          value,
          collected: false,
          bobOffset: (index * 0.5 + i * 0.3) % (Math.PI * 2)
        });
      }
    });
  }

  private createPlayer(): Entity {
    return {
      x: 100, y: 600, 
      width: GAME_CONFIG.player.width, height: GAME_CONFIG.player.height,
      vx: 0, vy: 0, facingRight: true, onGround: false,
      hp: GAME_CONFIG.player.maxHp, maxHp: GAME_CONFIG.player.maxHp,
      animationController: new AnimationController()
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

    // Update Timers
    if (this.invulnerabilityTimer > 0) this.invulnerabilityTimer -= dt;
    if (this.lastFireTime > 0) this.lastFireTime -= dt;
    if (this.landingTimer > 0) this.landingTimer -= dt;
    if (this.shootingTimer > 0) this.shootingTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;

    const prevOnGround = this.player.onGround;

    // Player Physics Update
    physicsSystem.updatePlayer(this.player, dt);
    
    // Landing Detection
    if (!prevOnGround && this.player.onGround) {
      this.landingTimer = 0.14;
      particleSystem.spawn(this.player.x + this.player.width / 2, this.player.y + this.player.height, 'dust', 6);
    }
    this.wasOnGround = this.player.onGround;

    // Resolve Player Animation State
    const targetAnim = resolvePlayerAnimation(this.player, {
      hurt: this.hurtTimer > 0,
      landing: this.landingTimer > 0,
      shooting: this.shootingTimer > 0,
      winning: (this.status as GameStatus) === 'win'
    });

    this.player.animationController?.play(targetAnim);
    this.player.animationController?.update(dt * 1000);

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

    // Items Collection Update
    this.updateItems();

    // Collisions
    this.handleCollisions();

    // Effects
    particleSystem.update(dt);
    camera.update(dt, this.player.x + this.player.width / 2, this.player.y + this.player.height / 2);

    // Win/Lose Checks
    if (this.player.hp! <= 0) {
      this.status = 'gameOver';
      musicManager.stop();
      audioManager.playSfx('gameOver');
      this.loop.stop();
    }

    inputManager.update();
    this.notify();
  }

  private updateItems() {
    this.items.forEach((item) => {
      if (!item.collected && intersectsAABB(this.player, item)) {
        item.collected = true;
        this.score += item.value;
        this.itemsCollected += 1;
        audioManager.playSfx('collect');

        const color =
          item.type === 'banana'
            ? '#facc15'
            : item.type === 'star'
            ? '#38bdf8'
            : item.type === 'heart'
            ? '#ef4444'
            : '#fbbf24';

        particleSystem.spawn(item.x + item.width / 2, item.y + item.height / 2, 'collect', 15, color);

        if (item.type === 'heart' && this.player.hp! < (this.player.maxHp || 3)) {
          this.player.hp! += 1;
        }

        this.notify();
      }
    });
  }

  private dropBonusItem(x: number, y: number) {
    const isStar = Math.random() < 0.4;
    this.items.push({
      id: `drop-${Date.now()}-${Math.random()}`,
      x: x - 16,
      y: y - 16,
      width: 32,
      height: 32,
      type: isStar ? 'star' : 'coin',
      value: isStar ? 250 : 100,
      collected: false,
      bobOffset: Math.random() * Math.PI * 2
    });
  }

  private shoot() {
    this.shootingTimer = 0.2;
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
      this.score += 300;
      this.itemsCollected += 1;
      audioManager.playSfx('collect');
      particleSystem.spawn(p.x + p.width / 2, p.y + p.height / 2, 'collect', 25, '#fbbf24');
      p.x = Math.random() * (GAME_CONFIG.world.width - 200) + 100;
      p.y = 50;
      p.vx = (Math.random() - 0.5) * 20;
    }
  }

  private updateEnemies(dt: number) {
    this.enemies.forEach(e => {
      if (!e.alive) return;

      if (e.type === 'air') {
        e.x += e.vx * (dt * 60);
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
      p.x += p.vx * (dt * 60);
      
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
    this.dropBonusItem(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
    camera.addTrauma(0.4);
    
    if (enemy.type === 'boss') {
      this.status = 'win';
      musicManager.stop();
      audioManager.playSfx('victory');
      this.notify();
    } else {
      this.checkLevelProgression();
    }
  }

  private checkLevelProgression() {
    const aliveEnemies = this.enemies.filter(e => e.alive).length;
    if (aliveEnemies === 0) {
      if (this.level >= 10) {
        this.status = 'win';
        musicManager.stop();
        audioManager.playSfx('victory');
        particleSystem.spawn(GAME_CONFIG.world.width / 2, GAME_CONFIG.world.height / 2, 'celebration', 100);
        this.notify();
      } else {
        const nextLevel = this.level + 1;
        this.loadLevel(nextLevel);
        if (nextLevel === 10) {
          musicManager.transitionTo('BOSS');
        } else {
          musicManager.transitionTo('A');
        }
        audioManager.playSfx('victory');
        particleSystem.spawn(GAME_CONFIG.world.width / 2, GAME_CONFIG.world.height / 2, 'celebration', 50);
        this.notify();
      }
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
    this.hurtTimer = 0.35;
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
      items: this.items,
      isInvulnerable: this.invulnerabilityTimer > 0,
      level: this.level,
      touchButtons: this.virtualButtons,
      showVirtualControls: this.showVirtualControls
    }, interpolation);
  }

  private notify() {
    if (this.onStateChange) {
      const boss = this.enemies.find(e => e.type === 'boss' && e.alive);
      const levelInfo = levelManager.getLevelInfo(this.level);
      this.onStateChange({
        score: this.score,
        itemsCollected: this.itemsCollected,
        level: this.level,
        status: this.status,
        playerHp: this.player.hp || 0,
        bossHp: boss?.hp,
        caught: this.pineapple.y === 50,
        levelInfo
      });
    }
  }

  public setAction(action: InputAction, state: boolean) {
    inputManager.setActionState(action, state);
    const btn = this.virtualButtons.find((b) => b.action === action);
    if (btn) {
      btn.isPressed = state;
    }
  }
}

export const gameEngine = new GameEngine();
