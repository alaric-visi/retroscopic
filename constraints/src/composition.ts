/**
 * The design in numbers. One unit is 100 pixels of the original drawing, which was shown
 * enlarged three times in a window 900 pixels tall.
 */
const PHI = (1 + Math.sqrt(5)) / 2;
const TAU = Math.PI * 2;

export const VIEW_HEIGHT = 3; // units across the window's shorter side

const ARMS = 8;
const NESTED = 5; // vortices inside each vortex
const RINGS = 12;
const SPIRALS = 2;
const RING_RIDERS = 5; // beads on each ring
const SPIRAL_CORNERS = 13; // beads on each spiral, one per quarter turn

/** Handed to every shader as `const float`, so each number is written down once. */
export const SHADER_CONSTANTS = {
  PHI,
  TAU,
  SITES: 6,
  ORBIT: 2.25,
  VORTEX_RADIUS: 0.8,
  CORE_RADIUS: 0.5,
  RINGS,
  RING_RADIUS: 1.5,
  RING_BREATH: 0.3,
  SPIRAL_RADIUS: 3.15,
  SPIRAL_TURNS: 3,
  FLORETS: 1040,
  NEEDLES: 9000,
  SPARKS: 5200,
  CORONA_HAIRS: 420,
  RIBBON_ROWS: 12, // points along each corona hair
  DIAL_STEPS: 240, // straight pieces around each dial
} as const;

const DRAWING_SPEED = 1.2; // the original added 0.02 per frame, at 60 frames a second

/** The angles that drive everything, wrapped so they stay precise over days of running. */
export function motionAt(seconds: number): readonly [orbit: number, spinInward: number, spinOutward: number, breath: number] {
  const t = seconds * DRAWING_SPEED;
  const orbit = t * 0.2;
  const wrap = (angle: number): number => angle % TAU;
  return [wrap(orbit), wrap(t / PHI - orbit), wrap(t * PHI + orbit), wrap(t)];
}

const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
const around = (count: number): number[] => range(count).map(i => (i * TAU) / count);

/** The angles leading from an outer vortex to each one nested `level` deep inside it. */
function nestings(level: number): readonly (readonly [number, number])[] {
  if (level === 0) return [[0, 0]];
  if (level === 1) return around(NESTED).map(first => [first, 0]);
  return around(NESTED).flatMap(first => around(NESTED).map(second => [first, second] as const));
}

/** Per vortex at one level: site, sense (-1 inward, 1 outward), level, seed, two nesting angles. */
function vortices(level: number): number[][] {
  return range(SHADER_CONSTANTS.SITES).flatMap(site =>
    [-1, 1].flatMap(sense =>
      nestings(level).map((angles, i) => [site, sense, level, (site * 7 + sense * 3 + i * 5) % 31, ...angles])));
}

export const VORTEX_LAYOUT = [4, 3] as const;
export const armInstances = (level: number): number[][] =>
  vortices(level).flatMap(vortex => around(ARMS).map(arm => [...vortex, arm]));
export const hubInstances = (): number[][] => [0, 1].flatMap(vortices).map(vortex => [...vortex, 0]);

export const FLORET_LAYOUT = [1] as const;
export const floretInstances = (): number[][] => range(SHADER_CONSTANTS.FLORETS).map(i => [i]);

/** A cable is a ring (0 to 11) or one of the spirals after them. */
export const CABLE_LAYOUT = [2] as const;
export const cableInstances = (): number[][] => range(RINGS + SPIRALS).map(cable => [cable, 0]);
/** Beads sit on a cable at a fraction of its length. */
export const beadInstances = (): number[][] => [
  ...range(RINGS).flatMap(ring => range(RING_RIDERS).map(i => [ring, (i * (PHI - 1)) % 1])),
  ...range(SPIRALS).flatMap(spiral => range(SPIRAL_CORNERS).map(i => [RINGS + spiral, i / (SPIRAL_CORNERS - 1)])),
];
