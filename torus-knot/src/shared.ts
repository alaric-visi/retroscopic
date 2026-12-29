/** Numbers the page and the shaders both need. gl.ts writes them into every shader. */
export const COUNTS = {
  KNOT_LIGHTS: 24, // points along the knot that light what is near them
  SLABS: 16, // the most pairs of opposite faces a gem can have
  CLASPS: 12, // that hold the knot's weave
} as const;

export const LENGTHS = {
  RIBBON_HALF_WIDTH: 0.112,
  RACE_RADIUS: 4.3, // the inner ring
  NEAR: 1, // nothing closer to the eye than this is drawn
  FAR: 30, // or further than this
} as const;

/** What a corner of a model belongs to. The shaders finish and light each part differently. */
export const PARTS = {
  STRAND: 0, STEEL: 1, LAMP: 2, PLATE: 3, BALL: 4, CABLE: 5, RAIL: 6, CORE: 7, GEM: 8,
} as const;
export type Part = (typeof PARTS)[keyof typeof PARTS];
