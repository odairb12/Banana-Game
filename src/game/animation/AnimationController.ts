import { AnimationState, PLAYER_ANIMATIONS } from './animationDefinitions';

export class AnimationController {
  private currentState: AnimationState = 'idle';
  private frame: number = 0;
  private elapsedMs: number = 0;

  public play(state: AnimationState, options?: { restart?: boolean }) {
    if (state === this.currentState && !options?.restart) {
      return;
    }

    const currentPriority = PLAYER_ANIMATIONS[this.currentState]?.priority ?? 0;
    const newPriority = PLAYER_ANIMATIONS[state]?.priority ?? 0;

    // Allow transition if higher priority or current animation finished or restart forced
    if (newPriority >= currentPriority || this.isFinished() || options?.restart) {
      this.currentState = state;
      this.frame = 0;
      this.elapsedMs = 0;
    }
  }

  public update(deltaMs: number) {
    const config = PLAYER_ANIMATIONS[this.currentState];
    if (!config) return;

    this.elapsedMs += deltaMs;

    if (this.elapsedMs >= config.frameDuration) {
      this.elapsedMs = 0;
      if (this.frame < config.frames - 1) {
        this.frame++;
      } else if (config.loop) {
        this.frame = 0;
      }
    }
  }

  public isFinished(): boolean {
    const config = PLAYER_ANIMATIONS[this.currentState];
    if (!config) return true;
    return !config.loop && this.frame === config.frames - 1;
  }

  public getFrameIndex(): number {
    return this.frame;
  }

  public getCurrentState(): AnimationState {
    return this.currentState;
  }

  public reset() {
    this.frame = 0;
    this.elapsedMs = 0;
  }
}
