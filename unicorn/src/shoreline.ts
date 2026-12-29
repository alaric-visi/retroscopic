import { TAU, WORLD_LENGTH } from './shared';

/*
 * The water's edge and the dunes. The edge is defined once and used twice: as a function here, for placing
 * splashes, and as shader code. z is measured along the beach, x out to sea.
 */

interface Wave {
  readonly size: number;
  /** Whole waves along the beach before it repeats. */
  readonly count: number;
  readonly speed: number;
  readonly phase: number;
}

export const SHORE = 0.55; // average water's edge

const EDGE: readonly Wave[] = [
  { size: 0.95, count: 0, speed: 0.52, phase: 0 },
  { size: 0.45, count: 0, speed: 0.83, phase: 1.7 },
  { size: 0.38, count: 13, speed: 0.35, phase: 0 },
  { size: 0.18, count: 43, speed: -0.2, phase: 0 },
];
const DUNES: readonly Wave[] = [
  { size: 0.55, count: 4, speed: 0, phase: 0 },
  { size: 0.35, count: 11, speed: 0, phase: 1 },
  { size: 0.22, count: 25, speed: 0, phase: 0 },
];

const frequency = (wave: Wave): number => (wave.count * TAU) / WORLD_LENGTH;

/** How far out the water's edge is, `along` the beach. */
export const shoreEdge = (along: number, time: number): number =>
  EDGE.reduce((x, w) => x + w.size * Math.sin(along * frequency(w) + time * w.speed + w.phase), SHORE);

const number = (n: number): string => n.toFixed(6);
const sumGlsl = (waves: readonly Wave[]): string =>
  waves.map(w => `${number(w.size)}*sin(along*${number(frequency(w))} + uTime*${number(w.speed)} + ${number(w.phase)})`).join(' + ');

export const shoreGlsl = `
const float SHORE = ${number(SHORE)};
float shoreEdge(float along){ return SHORE + ${sumGlsl(EDGE)}; }
float duneHeight(float x, float along){
  float rise = (1.0 - smoothstep(-24.0, -13.0, x))*1.5 + (1.0 - smoothstep(-65.0, -30.0, x))*3.5;
  return rise * (1.0 + ${sumGlsl(DUNES)});
}`;
