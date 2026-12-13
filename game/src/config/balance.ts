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
  links: {
    maxHp: 100,
    regenPerSec: 3, // while the link's network is powered
  },
  malware: {
    eater: {
      hp: 30,
      speed: 2.6, // tiles/s
      radius: 0.35,
      chewPerSec: 14, // link hp per second while chewing
      biteDps: 6, // integrity per second while touching the player
      senseRange: 16, // tiles: how far they notice links
      reward: 15, // data on kill
      lightBurnDps: 12, // damage per second inside a powered light's core
    },
    spawnIntervalSec: 5,
    spawnMinDist: 18,
    spawnMaxDist: 28,
    despawnDist: 55,
    baseMax: 2, // eaters allowed around you once you have links
    perLink: 0.5, // more links, more eaters
    hardMax: 16,
  },
  purge: {
    energyCost: 8,
    radius: 3.2,
    damage: 40,
    cooldownSec: 0.6,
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
