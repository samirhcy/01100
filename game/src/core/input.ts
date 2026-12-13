/**
 * Raw input state. Movement is read every simulation step; discrete actions
 * (key presses, clicks, wheel) are queued and drained once per frame.
 * Uses KeyboardEvent.code (physical key) so WASD works on any layout.
 */
export type InputAction =
  | { type: "key"; code: string; shift: boolean; ctrl: boolean }
  | { type: "click"; button: number; x: number; y: number }
  | { type: "wheel"; dy: number };

export class Input {
  private down = new Set<string>();
  private queue: InputAction[] = [];
  mouse = { x: -1, y: -1, inside: false };

  constructor(target: Window, canvas: HTMLCanvasElement) {
    target.addEventListener("keydown", (e) => {
      if (["Tab", "Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
      if (e.ctrlKey && e.code === "KeyS") e.preventDefault();
      if (!e.repeat) this.queue.push({ type: "key", code: e.code, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey });
      this.down.add(e.code);
    });
    target.addEventListener("keyup", (e) => this.down.delete(e.code));
    target.addEventListener("blur", () => this.down.clear());
    canvas.addEventListener("mousemove", (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = true;
    });
    canvas.addEventListener("mouseleave", () => (this.mouse.inside = false));
    canvas.addEventListener("mousedown", (e) => {
      this.queue.push({ type: "click", button: e.button, x: e.clientX, y: e.clientY });
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.queue.push({ type: "wheel", dy: e.deltaY });
      },
      { passive: false },
    );
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  drain(): InputAction[] {
    const q = this.queue;
    this.queue = [];
    return q;
  }

  /** Normalized movement vector from WASD / arrow keys. */
  moveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.isDown("KeyW") || this.isDown("ArrowUp")) y -= 1;
    if (this.isDown("KeyS") || this.isDown("ArrowDown")) y += 1;
    if (this.isDown("KeyA") || this.isDown("ArrowLeft")) x -= 1;
    if (this.isDown("KeyD") || this.isDown("ArrowRight")) x += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }
}
