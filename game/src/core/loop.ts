/**
 * Fixed-timestep game loop.
 *
 * Simulation always advances in equal steps (default 1/60 s), no matter the
 * monitor's refresh rate. Rendering happens once per animation frame and gets
 * an `alpha` (0..1) describing how far we are between two simulation steps,
 * for optional interpolation.
 *
 * Why: the legacy code moved everything "per frame", so on a 144 Hz screen the
 * whole game ran ~2.4x faster than on a 60 Hz one. This loop removes that.
 */
export interface LoopCallbacks {
  /** Advance the simulation by exactly `dt` seconds. */
  update(dt: number): void;
  /** Draw the current state. `alpha` = leftover fraction of a step. */
  render(alpha: number): void;
}

export interface LoopOptions {
  /** Seconds per simulation step. */
  step?: number;
  /** Cap on real time consumed per frame, so a stalled tab doesn't "catch up" for seconds. */
  maxFrameTime?: number;
}

/**
 * Pure accumulator logic, separated from requestAnimationFrame so it can be unit-tested.
 * Returns how many simulation steps to run and the new accumulator value.
 */
export function consumeTime(
  accumulator: number,
  frameTime: number,
  step: number,
  maxFrameTime: number,
): { steps: number; accumulator: number } {
  let acc = accumulator + Math.min(Math.max(frameTime, 0), maxFrameTime);
  let steps = 0;
  while (acc >= step) {
    acc -= step;
    steps++;
  }
  return { steps, accumulator: acc };
}

export function startLoop(cb: LoopCallbacks, opts: LoopOptions = {}): () => void {
  const step = opts.step ?? 1 / 60;
  const maxFrameTime = opts.maxFrameTime ?? 0.25;
  let accumulator = 0;
  let last = performance.now();
  let rafId = 0;
  let running = true;

  const frame = (now: number) => {
    if (!running) return;
    const result = consumeTime(accumulator, (now - last) / 1000, step, maxFrameTime);
    last = now;
    accumulator = result.accumulator;
    for (let i = 0; i < result.steps; i++) cb.update(step);
    cb.render(accumulator / step);
    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);
  return () => {
    running = false;
    cancelAnimationFrame(rafId);
  };
}
