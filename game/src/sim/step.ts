import { Balance } from "../config/balance";
import { SPAWN } from "./districts";
import { applyCommand, Command, CommandResult } from "./commands";
import { updateMalware } from "./malware";
import { movePlayer } from "./player";
import { CHUNK, Item } from "./tiles";
import type { World } from "./world";

export interface Intent {
  move: { x: number; y: number };
  commands: Command[];
}

/** Results of this step's commands, in order (the UI shows failures). */
export type StepResult = CommandResult[];

/** Advance the simulation by exactly `dt` seconds. */
export function step(world: World, dt: number, intent: Intent): StepResult {
  const results = intent.commands.map((c) => applyCommand(world, c));
  world.time += dt;

  movePlayer(world, intent.move, dt);
  collectPickups(world);
  updateMalware(world, dt);
  updateEnergy(world, dt);
  world.heat = Math.max(0, world.heat - 1.5 * dt);

  return results;
}

function collectPickups(world: World) {
  const p = world.player;
  const r = Balance.player.pickupRange;
  for (let ty = Math.floor(p.y - r); ty <= Math.floor(p.y + r); ty++) {
    for (let tx = Math.floor(p.x - r); tx <= Math.floor(p.x + r); tx++) {
      if (world.item(tx, ty) !== Item.Fragment) continue;
      if (Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y) > r) continue;
      world.setTile(tx, ty, { item: Item.None });
      p.data += Balance.resources.fragmentValue;
      world.emit({ text: `+${Balance.resources.fragmentValue} DATA`, kind: "info", sound: "pickup" });
    }
  }
}

/** Nearest powered node the player controls, within `range` tiles. */
export function nearestPoweredNode(world: World, range: number) {
  const p = world.player;
  let best: { id: number; d: number } | undefined;
  for (const n of world.network.nodes.values()) {
    if (n.owner !== "player") continue;
    const d = Math.hypot(n.x + 0.5 - p.x, n.y + 0.5 - p.y);
    if (d <= range && (!best || d < best.d) && world.network.isPowered(n.id)) best = { id: n.id, d };
  }
  return best;
}

function updateEnergy(world: World, dt: number) {
  const p = world.player;
  const B = Balance.player;
  const connected = nearestPoweredNode(world, B.refillRange) !== undefined;
  if (connected) p.energy = Math.min(B.maxEnergy, p.energy + B.energyRefillPerSec * dt);
  else p.energy = Math.max(0, p.energy - B.energyDrainPerSec * dt);

  // Out of energy: your core starts degrading.
  if (p.energy <= 0) p.integrity = Math.max(0, p.integrity - 2 * dt);
  else if (connected) p.integrity = Math.min(B.maxIntegrity, p.integrity + 4 * dt);

  if (p.integrity <= 0) reboot(world);
}

/** Failure state (GDD Q26): not death, a restore. You lose what you carried. */
function reboot(world: World) {
  const p = world.player;
  const lost = Math.floor(p.data / 2);
  p.data -= lost;
  // Restore at the nearest powered node you own, otherwise the spawn.
  let target: { x: number; y: number } = { x: SPAWN.x, y: SPAWN.y };
  let bestD = Infinity;
  for (const n of world.network.nodes.values()) {
    if (n.owner !== "player" || !world.network.isPowered(n.id)) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      bestD = d;
      target = { x: n.x + 0.5, y: n.y + 1.5 };
    }
  }
  p.x = target.x;
  p.y = target.y;
  p.vx = p.vy = 0;
  p.integrity = Balance.player.maxIntegrity;
  p.energy = Balance.player.maxEnergy * 0.5;
  world.emit({ text: `CORE INSTANCE RESTORED. ${lost} DATA LOST.`, kind: "bad", sound: "error" });
}

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  color: number;
}

/** Everything that emits light this frame. The player's light shrinks with integrity. */
export function lightSources(world: World, max: number): LightSource[] {
  const p = world.player;
  const B = Balance.player;
  const frac = B.minLightFraction + (1 - B.minLightFraction) * (p.integrity / B.maxIntegrity);
  const out: LightSource[] = [{ x: p.x, y: p.y, radius: B.baseLightRadius * frac, color: 0xffffff }];
  const viewR = CHUNK * 1.5;
  for (const n of world.network.nodes.values()) {
    if (out.length >= max) break;
    if (Math.abs(n.x - p.x) > viewR || Math.abs(n.y - p.y) > viewR) continue;
    if (!world.network.isPowered(n.id)) continue;
    const r = n.kind === "core" ? 5 : Balance.structures[n.kind].lightRadius;
    out.push({ x: n.x + 0.5, y: n.y + 0.5, radius: r, color: 0x00f3ff });
  }
  return out;
}
