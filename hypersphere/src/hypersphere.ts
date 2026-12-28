/**
 * What lives on the hypersphere: the set of 4D points at a distance of one from the middle.
 * Everything here is worked out once, at start-up, and packed for the graphics chip.
 */
type Vec4 = readonly [number, number, number, number];

/** The same for every visit, so that the piece can be compared with itself. */
const SEED = 0x5eed;

export const POINTS = 1800;
const COMETS = 108;
const COMPANIONS = 4; // finer strands beside each main one
const COMPANION_SPREAD = 0.014; // radians

/** Floats per attribute: the point; then its light, heat, width and a random number. */
export const STRAND_LAYOUT = [4, 4] as const;
/** The two ends of a chord. */
export const CHORD_LAYOUT = [4, 4] as const;
/** Which torus a ring winds round, where on it the ring starts, and its thickness. */
export const RAIL_LAYOUT = [3] as const;

/** Tori by angle: 0 and π/2 are bare circles, and π/4 is the widest, exactly half-way between. */
export const TORI = [Math.PI / 8, Math.PI / 4, (Math.PI * 3) / 8] as const;
const RAILS_PER_TORUS = [8, 16, 8] as const;
const RAIL_THICKNESS = [0.0050, 0.0062, 0.0050] as const;

export interface Hypersphere {
  /** Main strands first, then their companions, so that any shorter run is evenly thinned out. */
  readonly strands: Float32Array;
  readonly chords: Float32Array;
  readonly rails: Float32Array;
}

export function createHypersphere(): Hypersphere {
  const random = seededRandom(SEED);
  const points = Array.from({ length: POINTS }, () => scatter(random));
  const comets = new Set<number>();
  while (comets.size < COMETS) comets.add(Math.floor(random() * POINTS));

  const strand = (point: Vec4, i: number, share: number): number[] => {
    const comet = comets.has(i);
    return [...point, brightness(points[i]) * share * (comet ? 1.7 : 1), comet ? 1 : 0, share, random()];
  };
  const main = points.flatMap((point, i) => strand(point, i, 1));
  const companions = Array.from({ length: COMPANIONS }, () =>
    points.flatMap((point, i) => strand(beside(point, random), i, 0.3 + 0.25 * random())));

  return {
    strands: new Float32Array([main, ...companions].flat()),
    chords: new Float32Array(points.flatMap((point, i) => (i % 3 === 0 ? [...point, ...points[(i * 73 + 97) % POINTS]] : []))),
    rails: new Float32Array(TORI.flatMap((torus, t) =>
      Array.from({ length: RAILS_PER_TORUS[t] }, (_, i) => [torus, (i / RAILS_PER_TORUS[t]) * Math.PI, RAIL_THICKNESS[t]]).flat())),
  };
}

/** A point anywhere on the hypersphere, with no direction favoured. */
function scatter(random: () => number): Vec4 {
  return unit([gauss(random), gauss(random), gauss(random), gauss(random)]);
}

function beside(point: Vec4, random: () => number): Vec4 {
  const [x, y, z, w] = point;
  const nudge = (): number => gauss(random) * COMPANION_SPREAD;
  return unit([x + nudge(), y + nudge(), z + nudge(), w + nudge()]);
}

function unit([x, y, z, w]: Vec4): Vec4 {
  const length = Math.hypot(x, y, z, w) || 1;
  return [x / length, y / length, z / length, w / length];
}

/**
 * Every point has a colour, from its place on the hypersphere, but the tube shows only how bright
 * that colour looks: yellows are strong and blues are faint.
 */
function brightness([x, y, z, w]: Vec4): number {
  const hue = (Math.atan2(y, x) + Math.atan2(w, z)) / (Math.PI * 2);
  const channel = (shift: number): number => {
    const distance = Math.abs((((hue + shift) % 1) + 1) % 1 - 0.5) * 6;
    return 0.2 + 0.8 * Math.min(Math.max(distance - 1, 0), 1);
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2 / 3) + 0.0722 * channel(1 / 3);
}

function gauss(random: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(random() * Math.PI * 2);
}

/** Mulberry32: small, quick, and plenty random for scattering dots. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
