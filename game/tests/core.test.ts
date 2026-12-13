import { describe, expect, it } from "vitest";
import { consumeTime } from "../src/core/loop";
import { Rng } from "../src/core/rng";

describe("consumeTime (fixed timestep)", () => {
  const step = 1 / 60;

  it("runs the same number of steps per second at 60 Hz and 144 Hz", () => {
    const run = (hz: number) => {
      let acc = 0;
      let total = 0;
      for (let i = 0; i < hz; i++) {
        const r = consumeTime(acc, 1 / hz, step, 0.25);
        acc = r.accumulator;
        total += r.steps;
      }
      return total;
    };
    expect(Math.abs(run(60) - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(run(144) - 60)).toBeLessThanOrEqual(1);
  });

  it("caps a long stall instead of simulating it all", () => {
    expect(consumeTime(0, 10, step, 0.25).steps).toBe(15);
  });

  it("ignores negative frame times", () => {
    expect(consumeTime(0, -1, step, 0.25).steps).toBe(0);
  });
});

describe("Rng", () => {
  it("is deterministic for a seed", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it("stays in range", () => {
    const r = new Rng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
  });
});
