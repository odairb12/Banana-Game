import { Entity } from '../types';
import { BananaAnimationName } from './bananaAnimations';

export interface PlayerAnimationContext {
  hurt?: boolean;
  landing?: boolean;
  shooting?: boolean;
  winning?: boolean;
}

/**
 * Pure state resolver function for player animation state selection.
 * Priority order: HURT > VICTORY > LAND > SHOOT > JUMP/FALL > RUN > IDLE
 */
export function resolvePlayerAnimation(
  player: Entity,
  context: PlayerAnimationContext
): BananaAnimationName {
  if (context.winning) {
    return 'victory';
  }

  if (context.hurt) {
    return 'hurt';
  }

  if (context.landing) {
    return 'land';
  }

  if (context.shooting) {
    if (!player.onGround) {
      return 'shootJump';
    }
    return 'shoot';
  }

  if (!player.onGround) {
    if (player.vy < 0) {
      return 'jump';
    }
    return 'fall';
  }

  if (Math.abs(player.vx) > 0.2) {
    return 'run';
  }

  return 'idle';
}
