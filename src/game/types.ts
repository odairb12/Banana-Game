export interface Vector2 {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export type GameStatus = 'idle' | 'loading' | 'playing' | 'gameOver' | 'win';

export enum InputAction {
  MOVE_LEFT = 'MOVE_LEFT',
  MOVE_RIGHT = 'MOVE_RIGHT',
  JUMP = 'JUMP',
  FIRE = 'FIRE',
  START = 'START'
}

import { AnimationController } from './animation/AnimationController';

export interface Entity extends Vector2, Size {
  vx: number;
  vy: number;
  facingRight: boolean;
  onGround: boolean;
  hp?: number;
  maxHp?: number;
  animationController?: AnimationController;
}

export interface Enemy extends Entity {
  alive: boolean;
  patrolRange: { min: number; max: number };
  type: 'ground' | 'air' | 'boss';
  phase?: number;
  baseY?: number;
}

export interface Platform extends Vector2, Size {
  type?: 'normal' | 'moving';
}

export interface Projectile extends Vector2, Size {
  vx: number;
  vy: number;
  active: boolean;
}

export interface Particle extends Vector2 {
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
  rotation: number;
  rotationSpeed: number;
  color: string;
  type: 'dust' | 'leaf' | 'spark' | 'fire' | 'hit' | 'defeat' | 'collect' | 'celebration';
}

export interface CollectibleItem extends Vector2, Size {
  id: string;
  type: 'banana' | 'star' | 'coin' | 'heart';
  value: number;
  collected: boolean;
  bobOffset: number;
}

export interface Camera extends Vector2 {
  zoom: number;
  shake: Vector2;
  trauma: number;
}
