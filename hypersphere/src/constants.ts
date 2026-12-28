/** Numbers that TypeScript and the shaders must agree on. Each becomes a `const float` in every shader. */
export const SHADER_CONSTANTS = {
  TRAIL_STEPS: 54, // straight pieces in one trail
  TRAIL_SECONDS: 1.4,
  TRAIL_CROWDING: 1.25, // above 1 puts more of the pieces near the head
  CHORD_STEPS: 64,
  RAIL_PERIODS: 24, // identical sections in one rail
  RAIL_POINTS: 16, // in one section; the length of PROFILE in rail.vert.glsl
  RAIL_SIDES: 10,
  SKIN_STEPS: 216, // round a membrane, one way
  SKIN_ROWS: 120, // and the other way
} as const;

/** How long ago a trail passed through its nth point, in seconds. The same sum is in common.glsl. */
export function trailAge(step: number): number {
  const { TRAIL_STEPS, TRAIL_SECONDS, TRAIL_CROWDING } = SHADER_CONSTANTS;
  return TRAIL_SECONDS * (step / TRAIL_STEPS) ** TRAIL_CROWDING;
}
