import { COUNTS } from './counts';
import type { Stage } from './stage';
import { TAU, type Vec3 } from './vector';

export interface Phase {
  readonly title: string;
  readonly tilt: number; // how far the view leans back, in radians
  readonly wordSize: number;
  /** Where word `index` is heading, `seconds` after the middle of the phase. */
  readonly place: (index: number, seconds: number, stage: Stage) => Vec3;
}

export interface Cluster {
  readonly centre: Vec3;
  readonly radius: number;
  readonly label: string;
}

/** The last one has no words, as in the original. */
const CLUSTERS = [
  { across: -0.5, up: 0.12, radius: 205, label: 'PSYCHO KILLER CLUSTER' },
  { across: 0.5, up: -0.16, radius: 205, label: 'CHICKEN DINNER CLUSTER' },
  { across: 0.02, up: 0.42, radius: 95, label: 'OTHER CLUSTER' },
] as const;

export const clusterOf = (word: number): number => Math.floor(word / 2);

const clusterCentre = (cluster: number, { halfWidth, halfHeight }: Stage): Vec3 =>
  [CLUSTERS[cluster].across * halfWidth, CLUSTERS[cluster].up * halfHeight, 0];

/** `clock` counts as the original's `time` did. */
export function clustersAt(clock: number, stage: Stage): Cluster[] {
  return CLUSTERS.map(({ radius, label }, i) => ({
    centre: clusterCentre(i, stage),
    radius: radius * (1 + Math.sin(clock * 0.005 + i) * 0.07),
    label,
  }));
}

export const AXIS_LENGTH = 200;

/** Directions of the twelve axes of embedding space. */
export function axesAt(clock: number): Vec3[] {
  return Array.from({ length: COUNTS.AXES }, (_, axis) => {
    const angle = -((axis / COUNTS.AXES) * TAU + clock * 0.002);
    const rise = 0.32 * Math.sin(axis * 2.4);
    return [Math.cos(angle) * Math.cos(rise), Math.sin(angle) * Math.cos(rise), Math.sin(rise)];
  });
}

/** Quarter turns that put PSYCHO on the left and DINNER on the right, so that words hardly cross between phases. */
const RING = [-1, 0, 2, 1] as const;

/** A point on an ellipse, clockwise from the top. */
const onRing = (index: number, turned: number, across: number, up: number): [number, number] => {
  const angle = (RING[index] * TAU) / 4 + turned;
  return [Math.sin(angle) * across, Math.cos(angle) * up];
};

export const PHASES: readonly Phase[] = [
  {
    title: 'VECTORIZATION',
    tilt: 0.06,
    wordSize: 0.98,
    place: (index, _seconds, { halfWidth, halfHeight }) => {
      const along = ((index + 0.5) / COUNTS.WORDS) * 2 - 1;
      return halfWidth >= halfHeight ? [along * halfWidth * 0.96, 0, 0] : [0, (-along * 0.85 - 0.05) * halfHeight, 0];
    },
  },
  {
    title: 'EMBEDDING SPACE',
    tilt: 0.42,
    wordSize: 0.84,
    place: (index, seconds, { halfWidth, halfHeight }) => {
      const [x, y] = onRing(index, seconds * 0.16, halfWidth * 0.58, halfHeight * 0.46);
      return [x, y - halfHeight * 0.06, Math.sin(seconds * 0.5 + index * 1.7) * 60];
    },
  },
  {
    title: 'SEMANTIC CLUSTERING',
    tilt: 0.3,
    wordSize: 0.62,
    place: (index, seconds, stage) => {
      const [x, y] = clusterCentre(clusterOf(index), stage);
      const angle = seconds * 0.24 + (index % 2) * Math.PI + 0.6;
      return [x - Math.cos(angle) * 108, y + Math.sin(angle) * 90, 110 + Math.sin(angle) * 30];
    },
  },
  {
    title: 'VECTOR TRANSFORMATION',
    tilt: 0.36,
    wordSize: 0.8,
    place: (index, seconds, { halfWidth, halfHeight }) => {
      const reach = 0.5 + Math.sin(seconds * 0.5 + index) * 0.1;
      const [x, y] = onRing(index, seconds * 0.32, halfWidth * reach * 1.1, halfHeight * reach * 0.86);
      return [x, y - halfHeight * 0.09, Math.sin(seconds * 0.7 + index * 1.7) * 90];
    },
  },
];
