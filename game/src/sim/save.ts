import { Chunk, GENERATOR_VERSION } from "./generate";
import { Network } from "./network";
import { World } from "./world";

/**
 * Save format: seed + generator version + only the chunks the player changed
 * + all entities and state (docs/design/04-world.md §4).
 */
export const SAVE_SCHEMA = 1;

export interface SaveData {
  schema: number;
  generator: number;
  seed: number;
  time: number;
  heat: number;
  player: World["player"];
  network: ReturnType<Network["toJSON"]>;
  chunks: Array<{ cx: number; cy: number; ground: string; solid: string; item: string }>;
}

const toB64 = (a: Uint8Array) => {
  let s = "";
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function serialize(world: World): SaveData {
  const chunks: SaveData["chunks"] = [];
  for (const k of [...world.modified].sort()) {
    const [cx, cy] = k.split(",").map(Number);
    const c = world.chunk(cx, cy)!;
    chunks.push({ cx, cy, ground: toB64(c.ground), solid: toB64(c.solid), item: toB64(c.item) });
  }
  return {
    schema: SAVE_SCHEMA,
    generator: GENERATOR_VERSION,
    seed: world.seed,
    time: world.time,
    heat: world.heat,
    player: { ...world.player },
    network: world.network.toJSON(),
    chunks,
  };
}

export class SaveVersionError extends Error {}

export function deserialize(data: SaveData): World {
  if (data.schema !== SAVE_SCHEMA) throw new SaveVersionError(`Unsupported save schema ${data.schema}`);
  if (data.generator !== GENERATOR_VERSION) {
    // Future: run generator migrations here. Until one exists, refuse rather than corrupt.
    throw new SaveVersionError(`Save made with generator v${data.generator}, this build is v${GENERATOR_VERSION}`);
  }
  const world = new World(data.seed);
  world.time = data.time;
  world.heat = data.heat;
  world.player = { ...data.player };
  world.network = Network.fromJSON(data.network);
  for (const c of data.chunks) {
    const chunk: Chunk = {
      cx: c.cx,
      cy: c.cy,
      ground: fromB64(c.ground),
      solid: fromB64(c.solid),
      item: fromB64(c.item),
      version: 0,
    };
    world.setChunk(chunk);
  }
  return world;
}
