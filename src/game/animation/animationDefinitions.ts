import { BananaAnimationName, BANANA_ANIMATIONS, SvgAnimationDefinition } from './bananaAnimations';

export type AnimationState = BananaAnimationName | 'defeat';

export interface AnimationConfig {
  frames: number;
  frameDuration: number;
  loop: boolean;
  priority: number;
}

export { BANANA_ANIMATIONS, type BananaAnimationName, type SvgAnimationDefinition };

export const PLAYER_ANIMATIONS: Record<AnimationState, AnimationConfig> = {
  idle: { frames: BANANA_ANIMATIONS.idle.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.idle.fps, loop: true, priority: BANANA_ANIMATIONS.idle.priority },
  run: { frames: BANANA_ANIMATIONS.run.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.run.fps, loop: true, priority: BANANA_ANIMATIONS.run.priority },
  jump: { frames: BANANA_ANIMATIONS.jump.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.jump.fps, loop: false, priority: BANANA_ANIMATIONS.jump.priority },
  fall: { frames: BANANA_ANIMATIONS.fall.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.fall.fps, loop: true, priority: BANANA_ANIMATIONS.fall.priority },
  land: { frames: BANANA_ANIMATIONS.land.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.land.fps, loop: false, priority: BANANA_ANIMATIONS.land.priority },
  shoot: { frames: BANANA_ANIMATIONS.shoot.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.shoot.fps, loop: false, priority: BANANA_ANIMATIONS.shoot.priority },
  shootJump: { frames: BANANA_ANIMATIONS.shootJump.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.shootJump.fps, loop: false, priority: BANANA_ANIMATIONS.shootJump.priority },
  hurt: { frames: BANANA_ANIMATIONS.hurt.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.hurt.fps, loop: false, priority: BANANA_ANIMATIONS.hurt.priority },
  victory: { frames: BANANA_ANIMATIONS.victory.frames.length, frameDuration: 1000 / BANANA_ANIMATIONS.victory.fps, loop: true, priority: BANANA_ANIMATIONS.victory.priority },
  defeat: { frames: 1, frameDuration: 100, loop: false, priority: 8 },
};

