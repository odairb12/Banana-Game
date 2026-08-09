import * as SVG from '../resources/BananaSvgAssets';

export type BananaAnimationName =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'shoot'
  | 'shootJump'
  | 'land'
  | 'hurt'
  | 'victory';

export interface SvgAnimationDefinition {
  frames: string[];
  fps: number;
  loop: boolean;
  priority: number;
}

export interface CharacterAnimationSet {
  animations: Record<BananaAnimationName, SvgAnimationDefinition>;
}

export const BANANA_ANIMATIONS: Record<BananaAnimationName, SvgAnimationDefinition> = {
  idle: {
    frames: [SVG.BANANA_IDLE_01, SVG.BANANA_IDLE_02, SVG.BANANA_IDLE_03],
    fps: 3,
    loop: true,
    priority: 1
  },

  run: {
    frames: [
      SVG.BANANA_RUN_01,
      SVG.BANANA_RUN_02,
      SVG.BANANA_RUN_03,
      SVG.BANANA_RUN_04,
      SVG.BANANA_RUN_05,
      SVG.BANANA_RUN_06
    ],
    fps: 12,
    loop: true,
    priority: 2
  },

  jump: {
    frames: [SVG.BANANA_JUMP_START, SVG.BANANA_JUMP_RISE],
    fps: 8,
    loop: false,
    priority: 3
  },

  fall: {
    frames: [SVG.BANANA_FALL_01, SVG.BANANA_FALL_02],
    fps: 5,
    loop: true,
    priority: 3
  },

  land: {
    frames: [SVG.BANANA_LAND_IMPACT, SVG.BANANA_LAND_RECOVER],
    fps: 14,
    loop: false,
    priority: 4
  },

  shoot: {
    frames: [
      SVG.BANANA_SHOOT_ANTICIPATION,
      SVG.BANANA_SHOOT_FIRE,
      SVG.BANANA_SHOOT_RECOVER
    ],
    fps: 14,
    loop: false,
    priority: 5
  },

  shootJump: {
    frames: [SVG.BANANA_SHOOT_JUMP_UP, SVG.BANANA_SHOOT_JUMP_DOWN],
    fps: 10,
    loop: false,
    priority: 5
  },

  hurt: {
    frames: [SVG.BANANA_HURT_01, SVG.BANANA_HURT_02],
    fps: 10,
    loop: false,
    priority: 6
  },

  victory: {
    frames: [
      SVG.BANANA_VICTORY_01,
      SVG.BANANA_VICTORY_02,
      SVG.BANANA_VICTORY_03,
      SVG.BANANA_VICTORY_04
    ],
    fps: 7,
    loop: true,
    priority: 7
  }
};
