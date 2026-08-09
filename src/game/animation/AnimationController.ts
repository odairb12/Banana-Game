import { AnimationState, AnimationConfig, PLAYER_ANIMATIONS } from './animationDefinitions';

export class AnimationController {
  private currentState: AnimationState = 'idle';
  private frame: number = 0;
  private lastFrameTime: number = 0;

  public update(state: AnimationState, deltaTime: number) {
    if (state !== this.currentState) {
      // Priority check
      if (PLAYER_ANIMATIONS[state].priority >= PLAYER_ANIMATIONS[this.currentState].priority || this.isFinished()) {
        this.currentState = state;
        this.frame = 0;
      }
    }

    const config = PLAYER_ANIMATIONS[this.currentState];
    this.lastFrameTime += deltaTime;

    if (this.lastFrameTime >= config.frameDuration) {
      this.lastFrameTime = 0;
      if (this.frame < config.frames - 1) {
        this.frame++;
      } else if (config.loop) {
        this.frame = 0;
      }
    }
  }

  public isFinished(): boolean {
    const config = PLAYER_ANIMATIONS[this.currentState];
    return !config.loop && this.frame === config.frames - 1;
  }

  public getFrameIndex(): number {
    return this.frame;
  }

  public getCurrentState(): AnimationState {
    return this.currentState;
  }
}
