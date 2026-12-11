export interface InputSnapshot {
  moveX: number;
  moveY: number;
  interactPressed: boolean;
  interactHeld: boolean;
  interactReleased: boolean;
  breatheHeld: boolean;
  cuadernoPressed: boolean;
  pausePressed: boolean;
}

export class InputManager {
  private keysDown = new Set<string>();
  private queuedInteract = false;
  private queuedInteractRelease = false;
  private queuedCuaderno = false;
  private queuedPause = false;
  private prevPadButtons: boolean[] = [];

  // Virtual touch state
  private touchVec = { x: 0, y: 0 };
  private touchInteractHeld = false;
  private touchBreatheHeld = false;

  public suspended = false;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (this.isTypingTarget(e.target)) return;

    const code = e.code;
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Space",
        "Tab",
      ].includes(code)
    ) {
      if (!this.suspended || code === "Tab") {
        e.preventDefault();
      }
    }

    if (e.repeat) return;
    this.keysDown.add(code);

    if (this.suspended) return;

    if (code === "KeyE" || code === "Enter") {
      this.queuedInteract = true;
    } else if (code === "Tab" || code === "KeyJ") {
      this.queuedCuaderno = true;
    } else if (code === "Escape" || code === "KeyP") {
      this.queuedPause = true;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    if (this.keysDown.has(code) && (code === "KeyE" || code === "Enter")) {
      this.queuedInteractRelease = true;
    }
    this.keysDown.delete(code);
  };

  private readonly onBlur = () => {
    this.keysDown.clear();
    this.touchVec.x = 0;
    this.touchVec.y = 0;
    this.touchInteractHeld = false;
    this.touchBreatheHeld = false;
  };

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  destroy(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
  }

  setTouchStick(x: number, y: number): void {
    this.touchVec.x = x;
    this.touchVec.y = y;
  }

  setTouchInteract(down: boolean): void {
    if (down && !this.touchInteractHeld) this.queuedInteract = true;
    if (!down && this.touchInteractHeld) this.queuedInteractRelease = true;
    this.touchInteractHeld = down;
  }

  setTouchBreathe(down: boolean): void {
    this.touchBreatheHeld = down;
  }

  triggerCuaderno(): void {
    this.queuedCuaderno = true;
  }

  triggerPause(): void {
    this.queuedPause = true;
  }

  clearPressed(): void {
    this.queuedInteract = false;
    this.queuedInteractRelease = false;
    this.queuedCuaderno = false;
    this.queuedPause = false;
  }

  poll(): InputSnapshot {
    if (this.suspended) {
      this.clearPressed();
      return {
        moveX: 0,
        moveY: 0,
        interactPressed: false,
        interactHeld: false,
        interactReleased: false,
        breatheHeld: false,
        cuadernoPressed: false,
        pausePressed: false,
      };
    }

    let mx = 0;
    let my = 0;
    if (this.keysDown.has("KeyW") || this.keysDown.has("ArrowUp")) my -= 1;
    if (this.keysDown.has("KeyS") || this.keysDown.has("ArrowDown")) my += 1;
    if (this.keysDown.has("KeyA") || this.keysDown.has("ArrowLeft")) mx -= 1;
    if (this.keysDown.has("KeyD") || this.keysDown.has("ArrowRight")) mx += 1;

    if (Math.hypot(this.touchVec.x, this.touchVec.y) > 0.12) {
      mx = this.touchVec.x;
      my = this.touchVec.y;
    }

    let padInteractHeld = false;
    let padBreatheHeld = false;
    let padInteractPressed = false;
    let padInteractReleased = false;
    let padCuaderno = false;
    let padPause = false;

    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads.find((g) => g && g.connected);
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.hypot(ax, ay) > 0.22) {
        mx = ax;
        my = ay;
      } else {
        if (pad.buttons[12]?.pressed) my -= 1;
        if (pad.buttons[13]?.pressed) my += 1;
        if (pad.buttons[14]?.pressed) mx -= 1;
        if (pad.buttons[15]?.pressed) mx += 1;
      }
      const btn = (i: number) => Boolean(pad.buttons[i]?.pressed);
      const was = (i: number) => Boolean(this.prevPadButtons[i]);
      padInteractHeld = btn(0);
      padBreatheHeld = btn(3) || btn(2);
      padInteractPressed = padInteractHeld && !was(0);
      padInteractReleased = !padInteractHeld && was(0);
      padCuaderno = btn(8) && !was(8);
      padPause = btn(9) && !was(9);
      this.prevPadButtons = pad.buttons.map((b) => b.pressed);
    }

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const interactHeld =
      this.keysDown.has("KeyE") ||
      this.keysDown.has("Enter") ||
      this.touchInteractHeld ||
      padInteractHeld;
    const breatheHeld =
      this.keysDown.has("Space") || this.touchBreatheHeld || padBreatheHeld;

    const snapshot: InputSnapshot = {
      moveX: mx,
      moveY: my,
      interactPressed: this.queuedInteract || padInteractPressed,
      interactHeld,
      interactReleased: this.queuedInteractRelease || padInteractReleased,
      breatheHeld,
      cuadernoPressed: this.queuedCuaderno || padCuaderno,
      pausePressed: this.queuedPause || padPause,
    };

    this.clearPressed();
    return snapshot;
  }
}
