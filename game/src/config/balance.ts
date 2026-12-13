/**
 * Single source of truth for every tunable number in the game.
 * Gameplay code reads from here and never hardcodes balance values.
 * Units: tiles, seconds, and per-second rates.
 */
export const Balance = {
  world: {
    chunkSize: 32,
    sizeInChunks: 64, // 64 * 32 = 2048 tiles per side (~7 min walk)
  },
  player: {
    radius: 0.38, // tiles
    maxSpeed: 5, // tiles/s
    accel: 40, // tiles/s²
    damping: 10, // 1/s
    maxIntegrity: 100,
    maxEnergy: 100,
    energyDrainPerSec: 0.35, // always-on upkeep of your own core
    energyRefillPerSec: 12, // while within range of your powered network
    refillRange: 6, // tiles from a powered node
    baseLightRadius: 7, // tiles
    minLightFraction: 0.35, // light radius at 0 integrity, as a fraction of base
    pickupRange: 0.9,
    interactRange: 2.2, // tiles, to reboot a dormant node
  },
  resources: {
    fragmentValue: 10, // data per fragment
  },
  structures: {
    generator: { cost: 60, output: 10, lightRadius: 3 },
    relay: { cost: 15, output: 0, lightRadius: 1.5 },
    lamp: { cost: 20, output: 0, lightRadius: 9, draw: 2 },
    maxLinkLength: 12, // tiles
    buildRange: 8, // how far from the player you can place things
  },
  render: {
    pixelsPerTile: 36,
    maxLights: 48,
    viewMarginChunks: 1,
  },
  save: {
    autosaveIntervalSec: 30,
  },
} as const;
