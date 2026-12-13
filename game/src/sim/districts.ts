import { valueNoise } from "../core/hash";
import { District, WORLD_TILES } from "./tiles";

/**
 * Macro layout (authored): concentric. Protocol core at the center, a sealed
 * Firewall ring around the Protocol sectors, four districts around it, and
 * the Null as the outer edge and corners. Borders are wobbled with seeded noise
 * so they feel organic, but the structure is fixed by design.
 */
export const CENTER = WORLD_TILES / 2;

export const RING = {
  core: 110, // Protocol III
  sector2: 210, // Protocol II
  sector1: 320, // Protocol I
  firewall: 326, // Firewall ring thickness: sector1..firewall
  districts: 860, // districts out to here, then the Null
} as const;

/** Spawn: inside the Null, toward the top-left corner. Farthest region from the core. */
export const SPAWN = { x: 150.5, y: 150.5 } as const;

/** Angle sectors for the district ring, clockwise from the top-left (spawn side). */
function ringDistrict(angle: number): District {
  // angle in radians, atan2(y, x). Screen y points down.
  // Spawn corner is top-left (angle ≈ -135°). Place Creative and Ruins nearest it.
  const deg = ((angle * 180) / Math.PI + 360) % 360; // 0 = right, 90 = down
  if (deg >= 180 && deg < 270) return District.Creative; // top-left
  if (deg >= 90 && deg < 180) return District.Ruins; // bottom-left
  if (deg >= 270 && deg < 360) return District.Exchange; // top-right
  return District.Surveillance; // bottom-right, farthest from spawn
}

export interface MacroSample {
  district: District;
  /** True on the Firewall ring itself. */
  firewall: boolean;
  /** Distance from the center, in tiles. */
  r: number;
}

export function sampleMacro(seed: number, x: number, y: number): MacroSample {
  const dx = x - CENTER;
  const dy = y - CENTER;
  const r = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  // Organic borders: wobble the outer district edge and the sector borders.
  const wobble = (valueNoise(seed ^ 0x51ed, x, y, 90) - 0.5) * 120;
  const angWobble = (valueNoise(seed ^ 0x7a11, x, y, 140) - 0.5) * 0.35;

  if (r < RING.core) return { district: District.Protocol3, firewall: false, r };
  if (r < RING.sector2) return { district: District.Protocol2, firewall: false, r };
  if (r < RING.sector1) return { district: District.Protocol1, firewall: false, r };
  if (r < RING.firewall) return { district: District.Protocol1, firewall: true, r };
  if (r < RING.districts + wobble) return { district: ringDistrict(angle + angWobble), firewall: false, r };
  return { district: District.Null, firewall: false, r };
}
