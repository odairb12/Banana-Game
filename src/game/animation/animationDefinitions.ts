export type AnimationState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'shoot'
  | 'shootJump'
  | 'hurt'
  | 'victory'
  | 'defeat';

export interface AnimationConfig {
  frames: number;
  frameDuration: number;
  loop: boolean;
  priority: number;
}

export const PLAYER_ANIMATIONS: Record<AnimationState, AnimationConfig> = {
  idle: { frames: 2, frameDuration: 500, loop: true, priority: 1 },
  run: { frames: 4, frameDuration: 100, loop: true, priority: 2 },
  jump: { frames: 1, frameDuration: 100, loop: false, priority: 3 },
  fall: { frames: 1, frameDuration: 100, loop: false, priority: 3 },
  land: { frames: 2, frameDuration: 100, loop: false, priority: 4 },
  shoot: { frames: 2, frameDuration: 100, loop: false, priority: 5 },
  shootJump: { frames: 1, frameDuration: 100, loop: false, priority: 5 },
  hurt: { frames: 2, frameDuration: 100, loop: false, priority: 6 },
  victory: { frames: 2, frameDuration: 300, loop: true, priority: 7 },
  defeat: { frames: 1, frameDuration: 100, loop: false, priority: 8 },
};
