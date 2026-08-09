import { InputAction } from '../types';

export class InputManager {
  private keyMap: Map<string, InputAction> = new Map([
    ['ArrowLeft', InputAction.MOVE_LEFT],
    ['a', InputAction.MOVE_LEFT],
    ['A', InputAction.MOVE_LEFT],
    ['ArrowRight', InputAction.MOVE_RIGHT],
    ['d', InputAction.MOVE_RIGHT],
    ['D', InputAction.MOVE_RIGHT],
    ['ArrowUp', InputAction.JUMP],
    ['w', InputAction.JUMP],
    ['W', InputAction.JUMP],
    [' ', InputAction.JUMP],
    ['Spacebar', InputAction.JUMP],
    ['f', InputAction.FIRE],
    ['F', InputAction.FIRE],
    ['Shift', InputAction.FIRE],
    ['Enter', InputAction.START],
  ]);

  private actionStates: Map<InputAction, boolean> = new Map();
  private justPressedActions: Set<InputAction> = new Set();

  constructor() {
    Object.values(InputAction).forEach(action => {
      this.actionStates.set(action, false);
    });
    this.initListeners();
  }

  private initListeners() {
    window.addEventListener('keydown', (e) => this.handleKeyDown(e));
    window.addEventListener('keyup', (e) => this.handleKeyUp(e));
    window.addEventListener('blur', () => this.resetInputs());
    window.addEventListener('visibilitychange', () => this.resetInputs());
  }

  private handleKeyDown(e: KeyboardEvent) {
    const action = this.keyMap.get(e.key);
    if (action && !this.actionStates.get(action)) {
      this.actionStates.set(action, true);
      this.justPressedActions.add(action);
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    const action = this.keyMap.get(e.key);
    if (action) {
      this.actionStates.set(action, false);
    }
  }

  public setActionState(action: InputAction, state: boolean) {
    if (state && !this.actionStates.get(action)) {
      this.justPressedActions.add(action);
    }
    this.actionStates.set(action, state);
  }

  public isPressed(action: InputAction): boolean {
    return this.actionStates.get(action) || false;
  }

  public wasJustPressed(action: InputAction): boolean {
    return this.justPressedActions.has(action);
  }

  public update() {
    this.justPressedActions.clear();
  }

  private resetInputs() {
    this.actionStates.forEach((_, action) => {
      this.actionStates.set(action, false);
    });
    this.justPressedActions.clear();
  }
}

export const inputManager = new InputManager();
