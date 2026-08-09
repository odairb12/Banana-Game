import { Entity, GameStatus, InputAction } from '../types';
import { GAME_CONFIG } from '../config/gameConfig';
import { inputManager } from '../input/InputManager';
import { audioManager } from '../audio/AudioManager';

export class PhysicsSystem {
  private coyoteTimer: number = 0;
  private jumpBufferTimer: number = 0;

  public updatePlayer(player: Entity, dt: number) {
    // Input Handling
    const moveLeft = inputManager.isPressed(InputAction.MOVE_LEFT);
    const moveRight = inputManager.isPressed(InputAction.MOVE_RIGHT);
    const jumpPressed = inputManager.wasJustPressed(InputAction.JUMP);
    const jumpHeld = inputManager.isPressed(InputAction.JUMP);

    // Horizontal Movement
    if (moveLeft) {
      player.vx = -GAME_CONFIG.player.moveSpeed;
      player.facingRight = false;
    } else if (moveRight) {
      player.vx = GAME_CONFIG.player.moveSpeed;
      player.facingRight = true;
    } else {
      player.vx *= player.onGround ? GAME_CONFIG.world.friction : GAME_CONFIG.player.airResistance;
      if (Math.abs(player.vx) < 0.1) player.vx = 0;
    }

    // Jump Buffering
    if (jumpPressed) {
      this.jumpBufferTimer = GAME_CONFIG.player.jumpBuffer;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    // Coyote Time
    if (player.onGround) {
      this.coyoteTimer = GAME_CONFIG.player.coyoteTime;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }

    // Jumping
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      player.vy = GAME_CONFIG.player.jumpForce;
      player.onGround = false;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      audioManager.playSfx('jump');
    }

    // Variable Jump Height (smooth dampening when jump key is released early)
    if (!jumpHeld && player.vy < -4) {
      player.vy *= 0.85;
    }

    // Gravity
    player.vy += GAME_CONFIG.world.gravity * (dt * 60);

    // Position Update
    player.x += player.vx * (dt * 60);
    player.y += player.vy * (dt * 60);

    // Boundaries
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > GAME_CONFIG.world.width) {
      player.x = GAME_CONFIG.world.width - player.width;
    }
    if (player.y + player.height > GAME_CONFIG.world.height) {
      player.y = GAME_CONFIG.world.height - player.height;
      player.vy = 0;
      player.onGround = true;
    }
  }

  public updateEntity(entity: Entity, dt: number) {
    entity.vy += GAME_CONFIG.world.gravity * (dt * 60);
    entity.x += entity.vx * (dt * 60);
    entity.y += entity.vy * (dt * 60);

    if (entity.x < 0) entity.x = 0;
    if (entity.x + entity.width > GAME_CONFIG.world.width) {
      entity.x = GAME_CONFIG.world.width - entity.width;
    }
    if (entity.y + entity.height > GAME_CONFIG.world.height) {
      entity.y = GAME_CONFIG.world.height - entity.height;
      entity.vy = 0;
      entity.onGround = true;
    }
  }
}

export const physicsSystem = new PhysicsSystem();
