import { Balance } from "../config/balance";

export const CHUNK = Balance.world.chunkSize;
export const WORLD_CHUNKS = Balance.world.sizeInChunks;
export const WORLD_TILES = CHUNK * WORLD_CHUNKS;

/** Ground layer: which district a tile belongs to. Drives color and rules. */
export enum District {
  Null = 0,
  Ruins = 1,
  Creative = 2,
  Exchange = 3,
  Surveillance = 4,
  Protocol1 = 5,
  Protocol2 = 6,
  Protocol3 = 7,
}

/** Solid layer: what blocks movement and sight. */
export enum Solid {
  Empty = 0,
  Wall = 1,
  Firewall = 2, // indestructible Protocol perimeter
  Structure = 3, // occupied by a player-built entity
}

/** Item layer: pickups lying on the ground. */
export enum Item {
  None = 0,
  Fragment = 1,
  DormantNode = 2, // an old node you can reboot; becomes yours
}

export interface DistrictInfo {
  name: string;
  /** Floor color (hex). */
  floor: number;
  /** Grid line color (hex). */
  grid: number;
  /** Wall color (hex). */
  wall: number;
  canBuild: boolean;
  /** Heat multiplier when seen building. 0 = unwatched. */
  heat: number;
}

/** Color = function and ownership (GDD v0.1, Q34). */
export const DISTRICTS: Record<District, DistrictInfo> = {
  [District.Null]: { name: "THE NULL", floor: 0x080808, grid: 0x3a3a3a, wall: 0xb0b0b0, canBuild: true, heat: 0 },
  [District.Ruins]: { name: "THE RUINS", floor: 0x0b0907, grid: 0x3d3020, wall: 0xb08a55, canBuild: true, heat: 0.5 },
  [District.Creative]: { name: "CREATIVE DISTRICT", floor: 0x0b0612, grid: 0x40225e, wall: 0xb36bff, canBuild: true, heat: 1 },
  [District.Exchange]: { name: "EXCHANGE DISTRICT", floor: 0x04100a, grid: 0x1b5634, wall: 0x2fe08a, canBuild: true, heat: 2 },
  [District.Surveillance]: { name: "SURVEILLANCE DISTRICT", floor: 0x040a12, grid: 0x183c6c, wall: 0x3d8bff, canBuild: true, heat: 3 },
  [District.Protocol1]: { name: "PROTOCOL SECTOR I", floor: 0x120406, grid: 0x5a1824, wall: 0xff3344, canBuild: false, heat: 5 },
  [District.Protocol2]: { name: "PROTOCOL SECTOR II", floor: 0x14040a, grid: 0x661634, wall: 0xff2a6a, canBuild: false, heat: 8 },
  [District.Protocol3]: { name: "PROTOCOL CORE", floor: 0x16020c, grid: 0x7a1244, wall: 0xff1f8f, canBuild: false, heat: 12 },
};

export const isProtocol = (d: District) => d >= District.Protocol1;
