import { unit, type Vec3 } from './vector';

// Numbers the page and the shaders both need. gl.ts writes them all into every shader.

export const COUNTS = {
  NODES: 65, // cloth points along each side
  PEARLS: 13, // along each side, as in the original grid
  PULSES: 4, // how many can be under way at once
  STRANDS: 288, // of fringe along each side
  STRAND_JOINTS: 14,
  LOOM_THREADS: 340,
  LOOM_JOINTS: 120,
  FIBRES: 170,
  FIBRE_JOINTS: 16,
  MOTES: 6000,
} as const;

const HALF_SPREAD = 268; // where the edges of the silk would like to be, from its middle
const SLACK = 1.22; // how much more cloth there is than that, which is what makes it fold

export const MEASURES = {
  HALF_SPREAD,
  REST: (2 * HALF_SPREAD * SLACK) / (COUNTS.NODES - 1), // between neighbouring cloth points
  PULSE_SECONDS_TO_CORNER: 0.4,
} as const;

/** The way to the lamp. */
export const LAMP: Vec3 = unit([-0.5, 0.62, 0.6]);
