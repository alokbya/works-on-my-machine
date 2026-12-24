// Keyboard and mouse for walking and looking around. It asks `isActive` before every key, so the phone game, the code
// editor and all text fields keep their own keys.

interface Options {
  readonly surface: HTMLElement;
  /** Whether the player looks around the room with empty hands. */
  readonly isActive: () => boolean;
  /** A key that is not for walking or turning. Returns whether it did something. */
  readonly onKey: (key: string) => boolean;
  /** A click on the scene, in pixels from its corner, or null while the mouse is caught. */
  readonly onClick: (at: { x: number; y: number } | null) => "catch-mouse" | "done";
  readonly onMouseCaught: (caught: boolean) => void;
}

const WALK = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] } as const;
const TURN = { ArrowLeft: 1, ArrowRight: -1 } as const;
/** Whoever walks with these has the other hand on the mouse. The arrow keys work without a mouse. */
const WITH_MOUSE = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
const RADIANS_PER_PIXEL = 0.0021;
/** Some browsers report one huge movement right after they catch the mouse. */
const LARGEST_MOVE = 160;
const CLICK_DISTANCE = 5;

const isTextField = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export class Controls {
  readonly #held = new Set<string>();
  /** Keys that went down since the last picture. A quick press can be over before a slow computer draws the next one. */
  readonly #tapped = new Set<string>();
  readonly #stop = new AbortController();
  readonly #options: Options;
  #look = { x: 0, y: 0 };
  #drag: { x: number; y: number; moved: boolean } | null = null;

  constructor(options: Options) {
    this.#options = options;
    const { surface, isActive, onKey, onClick, onMouseCaught } = options;
    const { signal } = this.#stop;

    window.addEventListener("keydown", (event) => {
      if (event.code === "Escape" && this.mouseCaught) {
        this.releaseMouse(); // Browsers do this by themselves. This is for the ones that pass the key on instead.
      }
      if (!isActive() || isTextField(event.target) || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.code in WALK || event.code in TURN || event.code.startsWith("Shift")) {
        // A key that repeats is still held from before the player sat down or paused, so it does not count again.
        if (!event.repeat) {
          this.#held.add(event.code);
          this.#tapped.add(event.code);
          if (WITH_MOUSE.has(event.code)) {
            this.catchMouse();
          }
        }
        event.preventDefault(); // Arrow keys would also scroll.
      } else if (!event.repeat && onKey(event.code.replace(/^Key/, ""))) {
        event.preventDefault();
      }
    }, { signal });
    window.addEventListener("keyup", (event) => this.#held.delete(event.code), { signal });
    window.addEventListener("blur", () => this.letGo(), { signal });

    surface.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) {
        return;
      }
      if (this.mouseCaught) {
        onClick(null);
      } else {
        this.#drag = { x: event.offsetX, y: event.offsetY, moved: false };
        surface.setPointerCapture(event.pointerId);
      }
    }, { signal });
    surface.addEventListener("pointerup", (event) => {
      const drag = this.#drag;
      this.#drag = null;
      if (drag && !drag.moved && onClick({ x: event.offsetX, y: event.offsetY }) === "catch-mouse") {
        this.catchMouse();
      }
    }, { signal });
    surface.addEventListener("pointercancel", () => { this.#drag = null; }, { signal });
    surface.addEventListener("pointermove", (event) => {
      if (this.mouseCaught) {
        this.#lookBy(event.movementX, event.movementY);
      } else if (this.#drag && isActive()) {
        // Dragging also works where the browser does not let a page catch the mouse.
        this.#drag.moved ||= Math.hypot(event.offsetX - this.#drag.x, event.offsetY - this.#drag.y) > CLICK_DISTANCE;
        if (this.#drag.moved) {
          this.#lookBy(-event.movementX * 1.6, -event.movementY * 1.6);
        }
      }
    }, { signal });
    document.addEventListener("pointerlockchange", () => {
      if (!this.mouseCaught) {
        this.letGo();
      }
      onMouseCaught(this.mouseCaught);
    }, { signal });
  }

  get mouseCaught(): boolean {
    return document.pointerLockElement === this.#options.surface;
  }

  /**
   * From now on the mouse aims. The browser refuses this right after Escape, or without a recent click or key. The next
   * click or walking key tries again, and dragging and the arrow keys always work.
   */
  catchMouse(): void {
    if (this.mouseCaught || navigator.userActivation?.isActive === false) {
      return;
    }
    try {
      void Promise.resolve(this.#options.surface.requestPointerLock()).catch(() => {});
    } catch {
      // This browser cannot do it.
    }
  }

  /** Forgets every held key, so the player has to press again. */
  letGo(): void {
    this.#held.clear();
    this.#tapped.clear();
  }

  releaseMouse(): void {
    this.letGo();
    this.#drag = null;
    if (this.mouseCaught) {
      document.exitPointerLock();
    }
  }

  #lookBy(x: number, y: number): void {
    const limit = (value: number) => Math.max(-LARGEST_MOVE, Math.min(LARGEST_MOVE, value));
    this.#look.x -= limit(x) * RADIANS_PER_PIXEL;
    this.#look.y -= limit(y) * RADIANS_PER_PIXEL;
  }

  /** Whether a walking key is down, or the player did something since the last picture. */
  get isUsed(): boolean {
    return this.#held.size > 0 || this.#tapped.size > 0 || this.#look.x !== 0 || this.#look.y !== 0;
  }

  /** How far the mouse turned the view since the last call, in radians. */
  takeLook(): { x: number; y: number } {
    const look = this.#look;
    this.#look = { x: 0, y: 0 };
    return look;
  }

  /** What the keys ask for in this picture. -1 to 1: to the right, forward, and turning left. */
  walking(): { right: number; forward: number; turn: number; hurry: boolean } {
    let right = 0;
    let forward = 0;
    let turn = 0;
    const keys = new Set([...this.#held, ...this.#tapped]);
    this.#tapped.clear();
    for (const code of keys) {
      const [r, f] = WALK[code as keyof typeof WALK] ?? [0, 0];
      right += r;
      forward += f;
      turn += TURN[code as keyof typeof TURN] ?? 0;
    }
    const length = Math.max(1, Math.hypot(right, forward));
    return { right: right / length, forward: Math.max(-1, Math.min(1, forward / length)), turn: Math.sign(turn), hurry: [...keys].some((code) => code.startsWith("Shift")) };
  }

  dispose(): void {
    this.releaseMouse();
    this.#stop.abort();
  }
}
