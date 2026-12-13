import { hashFloat, hash3, valueNoise } from "../core/hash";
import { sampleMacro, SPAWN } from "./districts";
import { CHUNK, District, Item, Solid, isProtocol } from "./tiles";

/**
 * Bump this whenever generation output changes. Saves store it, because a
 * save only records differences from what the generator produces (see
 * docs/design/04-world.md §4).
 */
export const GENERATOR_VERSION = 1;

export interface Chunk {
  cx: number;
  cy: number;
  ground: Uint8Array; // District per tile
  solid: Uint8Array; // Solid per tile
  item: Uint8Array; // Item per tile
  /** Incremented on every change; renderers rebuild when it moves. */
  version: number;
}

export const tileIndex = (lx: number, ly: number) => ly * CHUNK + lx;

/** Spawn clearing radius, in tiles. */
const SPAWN_CLEAR = 10;
/** A dormant node is always placed here so the opening works on every seed. */
export const FIRST_NODE = { x: Math.floor(SPAWN.x) + 5, y: Math.floor(SPAWN.y) + 2 };

/**
 * City block layout. Blocks are aligned to world coordinates, not chunks,
 * so buildings continue seamlessly across chunk borders.
 */
function blockSolid(seed: number, x: number, y: number, d: District): boolean {
  const protocol = isProtocol(d);
  const B = protocol ? 14 : 20; // block size
  const S = protocol ? 3 : 4; // street width
  const bx = Math.floor(x / B);
  const by = Math.floor(y / B);
  const lx = x - bx * B;
  const ly = y - by * B;
  if (lx < S || ly < S) return false; // street
  const kind = hashFloat(seed ^ 0xb10c, bx, by);
  if (kind < 0.18) return false; // plaza / open lot
  const inset = 1 + Math.floor(hashFloat(seed ^ 0x1e5e, bx, by) * 3);
  const inner = lx >= S + inset && lx < B - inset && ly >= S + inset && ly < B - inset;
  if (!inner) return false;
  if (kind > 0.85) {
    // Courtyard building: hollow center with a gap (doorway) on one side.
    const cIn = inset + 3;
    const inCourt = lx >= S + cIn && lx < B - cIn && ly >= S + cIn && ly < B - cIn;
    const door = ly === Math.floor((S + B) / 2) && lx < S + cIn;
    if (inCourt || door) return false;
  }
  if (d === District.Ruins) {
    // Collapsed: noise eats chunks out of buildings.
    if (valueNoise(seed ^ 0x2a2a, x, y, 6) > 0.55) return false;
  }
  return true;
}

/** Sparse debris in the Null: small rectangles, one candidate per 16x16 cell. */
function nullSolid(seed: number, x: number, y: number): boolean {
  const C = 16;
  const cx = Math.floor(x / C);
  const cy = Math.floor(y / C);
  if (hashFloat(seed ^ 0xdeb5, cx, cy) > 0.3) return false;
  const w = 1 + Math.floor(hashFloat(seed ^ 0x0a01, cx, cy) * 4);
  const h = 1 + Math.floor(hashFloat(seed ^ 0x0a02, cx, cy) * 4);
  const ox = cx * C + 2 + Math.floor(hashFloat(seed ^ 0x0a03, cx, cy) * (C - w - 4));
  const oy = cy * C + 2 + Math.floor(hashFloat(seed ^ 0x0a04, cx, cy) * (C - h - 4));
  return x >= ox && x < ox + w && y >= oy && y < oy + h;
}

const FRAGMENT_DENSITY: Record<District, number> = {
  [District.Null]: 0.007,
  [District.Ruins]: 0.012,
  [District.Creative]: 0.004,
  [District.Exchange]: 0.004,
  [District.Surveillance]: 0.005,
  [District.Protocol1]: 0.01,
  [District.Protocol2]: 0.012,
  [District.Protocol3]: 0.015,
};

/** Dormant nodes: one candidate per 40x40 cell, in the Null and the Ruins. */
function isDormantNodeSite(seed: number, x: number, y: number, d: District): boolean {
  if (x === FIRST_NODE.x && y === FIRST_NODE.y) return true;
  if (d !== District.Null && d !== District.Ruins) return false;
  const C = 40;
  const cx = Math.floor(x / C);
  const cy = Math.floor(y / C);
  if (hashFloat(seed ^ 0x40de, cx, cy) > 0.35) return false;
  const nx = cx * C + 4 + (hash3(seed ^ 0x40df, cx, cy) % (C - 8));
  const ny = cy * C + 4 + (hash3(seed ^ 0x40e0, cx, cy) % (C - 8));
  return x === nx && y === ny;
}

export function generateChunk(seed: number, cx: number, cy: number): Chunk {
  const n = CHUNK * CHUNK;
  const chunk: Chunk = {
    cx,
    cy,
    ground: new Uint8Array(n),
    solid: new Uint8Array(n),
    item: new Uint8Array(n),
    version: 0,
  };
  for (let ly = 0; ly < CHUNK; ly++) {
    for (let lx = 0; lx < CHUNK; lx++) {
      const x = cx * CHUNK + lx;
      const y = cy * CHUNK + ly;
      const i = tileIndex(lx, ly);
      const m = sampleMacro(seed, x + 0.5, y + 0.5);
      chunk.ground[i] = m.district;

      let solid = Solid.Empty;
      if (m.firewall) solid = Solid.Firewall;
      else if (m.district === District.Null) solid = nullSolid(seed, x, y) ? Solid.Wall : Solid.Empty;
      else solid = blockSolid(seed, x, y, m.district) ? Solid.Wall : Solid.Empty;

      const nearSpawn = Math.hypot(x + 0.5 - SPAWN.x, y + 0.5 - SPAWN.y) < SPAWN_CLEAR;
      if (nearSpawn && solid === Solid.Wall) solid = Solid.Empty;

      if (solid === Solid.Empty && isDormantNodeSite(seed, x, y, m.district)) {
        chunk.item[i] = Item.DormantNode;
        solid = Solid.Structure;
      } else if (solid === Solid.Empty && hashFloat(seed ^ 0xf7a6, x, y) < FRAGMENT_DENSITY[m.district as District]) {
        chunk.item[i] = Item.Fragment;
      }
      chunk.solid[i] = solid;
    }
  }
  return chunk;
}
