/**
 * World tiles use screen-style coordinates (x right, y down).
 * Three.js uses y up. Every conversion goes through here.
 */
export const toSceneY = (tileY: number) => -tileY;

/** Layer depths (z). The camera looks down -z; larger z draws on top. */
export const Z = {
  floor: 0,
  items: 0.5,
  walls: 1,
  links: 1.5,
  nodes: 2,
  player: 3,
  ghost: 4,
} as const;
