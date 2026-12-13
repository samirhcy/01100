import { Balance } from "../config/balance";
import { SPAWN } from "./districts";
import { Chunk, generateChunk, tileIndex } from "./generate";
import { Network } from "./network";
import { CHUNK, District, Item, Solid, WORLD_CHUNKS, WORLD_TILES } from "./tiles";

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  integrity: number;
  energy: number;
  data: number;
}

/** A short-lived message for the player (feeds the HUD alert strip). */
export interface WorldEvent {
  text: string;
  kind: "info" | "good" | "bad";
  sound?: "connect" | "pickup" | "build" | "error" | "reboot";
}

/**
 * The entire game state as plain data plus a few helpers.
 * Systems read and change it; renderers only read it.
 */
export class World {
  readonly seed: number;
  player: Player;
  network = new Network();
  time = 0; // simulated seconds
  heat = 0; // Protocol attention (0..100), decays over time
  private chunks = new Map<string, Chunk>();
  /** Chunks changed by the player. Only these are saved. */
  readonly modified = new Set<string>();
  /** Events produced during the last simulation steps; drained by the UI. */
  events: WorldEvent[] = [];

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.player = {
      x: SPAWN.x,
      y: SPAWN.y,
      vx: 0,
      vy: 0,
      integrity: Balance.player.maxIntegrity,
      energy: Balance.player.maxEnergy,
      data: 0,
    };
  }

  static key(cx: number, cy: number) {
    return `${cx},${cy}`;
  }

  inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < WORLD_TILES && y < WORLD_TILES;
  }

  /** Get (and lazily generate) a chunk. Undefined outside the world. */
  chunk(cx: number, cy: number): Chunk | undefined {
    if (cx < 0 || cy < 0 || cx >= WORLD_CHUNKS || cy >= WORLD_CHUNKS) return undefined;
    const k = World.key(cx, cy);
    let c = this.chunks.get(k);
    if (!c) {
      c = generateChunk(this.seed, cx, cy);
      this.chunks.set(k, c);
    }
    return c;
  }

  /** Replace a chunk wholesale (used by save/load). */
  setChunk(c: Chunk) {
    const k = World.key(c.cx, c.cy);
    this.chunks.set(k, c);
    this.modified.add(k);
  }

  loadedChunks(): IterableIterator<Chunk> {
    return this.chunks.values();
  }

  /** Drop unmodified chunks far from the player; they regenerate identically. */
  evictFar(maxDistChunks: number) {
    const pcx = Math.floor(this.player.x / CHUNK);
    const pcy = Math.floor(this.player.y / CHUNK);
    for (const [k, c] of this.chunks) {
      if (this.modified.has(k)) continue;
      if (Math.abs(c.cx - pcx) > maxDistChunks || Math.abs(c.cy - pcy) > maxDistChunks) this.chunks.delete(k);
    }
  }

  private locate(x: number, y: number): { c: Chunk; i: number } | undefined {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!this.inBounds(tx, ty)) return undefined;
    const c = this.chunk(Math.floor(tx / CHUNK), Math.floor(ty / CHUNK))!;
    return { c, i: tileIndex(tx - c.cx * CHUNK, ty - c.cy * CHUNK) };
  }

  district(x: number, y: number): District {
    const t = this.locate(x, y);
    return t ? (t.c.ground[t.i] as District) : District.Null;
  }

  solid(x: number, y: number): Solid {
    const t = this.locate(x, y);
    return t ? (t.c.solid[t.i] as Solid) : Solid.Firewall; // world edge is impassable
  }

  item(x: number, y: number): Item {
    const t = this.locate(x, y);
    return t ? (t.c.item[t.i] as Item) : Item.None;
  }

  /** All tile writes go through here so the chunk is marked for saving. */
  setTile(x: number, y: number, patch: { solid?: Solid; item?: Item }) {
    const t = this.locate(x, y);
    if (!t) return;
    if (patch.solid !== undefined) t.c.solid[t.i] = patch.solid;
    if (patch.item !== undefined) t.c.item[t.i] = patch.item;
    t.c.version++;
    this.modified.add(World.key(t.c.cx, t.c.cy));
  }

  emit(e: WorldEvent) {
    this.events.push(e);
  }
}
