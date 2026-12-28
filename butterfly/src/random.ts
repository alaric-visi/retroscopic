import { MathUtils } from 'three';

export type Random = () => number;

/** The same sequence on every visit, so the piece always looks the same. */
export function seededRandom(seed: number): Random {
  MathUtils.seededRandom(seed);
  return () => MathUtils.seededRandom();
}
