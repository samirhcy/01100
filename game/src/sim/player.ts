import { Balance } from "../config/balance";
import { Solid } from "./tiles";
import type { World } from "./world";

const blocks = (s: Solid) => s !== Solid.Empty;

/** True if a circle at (x, y) overlaps any blocking tile. */
export function circleHitsSolid(world: World, x: number, y: number, r: number): boolean {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!blocks(world.solid(tx, ty))) continue;
      // Closest point on the tile to the circle center.
      const cx = Math.max(tx, Math.min(x, tx + 1));
      const cy = Math.max(ty, Math.min(y, ty + 1));
      if ((cx - x) ** 2 + (cy - y) ** 2 < r * r) return true;
    }
  }
  return false;
}

/** Move the player for one step: acceleration, damping, speed cap, then per-axis collision. */
export function movePlayer(world: World, move: { x: number; y: number }, dt: number) {
  const p = world.player;
  const B = Balance.player;
  p.vx += move.x * B.accel * dt;
  p.vy += move.y * B.accel * dt;
  const damp = Math.exp(-B.damping * dt);
  p.vx *= damp;
  p.vy *= damp;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > B.maxSpeed) {
    p.vx = (p.vx / speed) * B.maxSpeed;
    p.vy = (p.vy / speed) * B.maxSpeed;
  }
  // Sub-step so a fast move can never tunnel through a 1-tile wall.
  const dist = Math.hypot(p.vx, p.vy) * dt;
  const steps = Math.max(1, Math.ceil(dist / (B.radius * 0.5)));
  const sx = (p.vx * dt) / steps;
  const sy = (p.vy * dt) / steps;
  for (let i = 0; i < steps; i++) {
    if (!circleHitsSolid(world, p.x + sx, p.y, B.radius)) p.x += sx;
    else p.vx = 0;
    if (!circleHitsSolid(world, p.x, p.y + sy, B.radius)) p.y += sy;
    else p.vy = 0;
  }
}
