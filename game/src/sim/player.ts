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

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Move any circular body by its velocity for one step, sliding along walls.
 * Sub-steps so a fast move can never tunnel through a 1-tile wall.
 * Returns true if it hit something.
 */
export function moveBody(world: World, b: Body, r: number, dt: number): boolean {
  let hit = false;
  const dist = Math.hypot(b.vx, b.vy) * dt;
  const steps = Math.max(1, Math.ceil(dist / (r * 0.5)));
  const sx = (b.vx * dt) / steps;
  const sy = (b.vy * dt) / steps;
  for (let i = 0; i < steps; i++) {
    if (!circleHitsSolid(world, b.x + sx, b.y, r)) b.x += sx;
    else (b.vx = 0), (hit = true);
    if (!circleHitsSolid(world, b.x, b.y + sy, r)) b.y += sy;
    else (b.vy = 0), (hit = true);
  }
  return hit;
}

/** Move the player for one step: acceleration, damping, speed cap, then collision. */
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
  moveBody(world, p, B.radius, dt);
}
