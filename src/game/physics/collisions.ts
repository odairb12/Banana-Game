import { Entity, Platform, Size, Vector2 } from '../types';

export const intersectsAABB = (a: Vector2 & Size, b: Vector2 & Size): boolean => {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
};

export const resolvePlatformCollision = (entity: Entity, platform: Platform): boolean => {
  // Only check if moving downwards or already on ground
  if (entity.vy < 0) return false;

  const prevBottom = entity.y + entity.height - entity.vy;
  const currBottom = entity.y + entity.height;
  
  if (
    entity.x + entity.width > platform.x &&
    entity.x < platform.x + platform.width &&
    prevBottom <= platform.y + 5 && // Tolerance
    currBottom >= platform.y
  ) {
    entity.y = platform.y - entity.height;
    entity.vy = 0;
    entity.onGround = true;
    return true;
  }
  
  return false;
};

export const isStomp = (player: Entity, enemy: Entity): boolean => {
  if (player.vy <= 0) return false;

  const playerBottom = player.y + player.height;
  const enemyTop = enemy.y;
  const prevPlayerBottom = playerBottom - player.vy;

  // Horizontal overlap check
  const horizontalOverlap = 
    player.x < enemy.x + enemy.width && 
    player.x + player.width > enemy.x;

  return horizontalOverlap && prevPlayerBottom <= enemyTop + 20 && playerBottom >= enemyTop;
};
