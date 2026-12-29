import { COUNTS } from './counts';
import { PHASES, clusterOf, clustersAt, type Cluster, type Phase } from './phases';
import type { Stage } from './stage';
import { add, easing, mix, scale, sub, unit, type Vec3 } from './vector';
import { Word, similarity, type Pose } from './word';

const TEXT = 'PSYCHO KILLER CHICKEN DINNER';
const FRAMES_PER_SECOND = 30; // the original counted frames; this is its pace on any screen
const CLOCK_PER_FRAME = 2;
const PHASE_SECONDS = 6;
const ECHO_SECONDS = 0.09;
const LINK_THRESHOLD = 0.4; // similarity needed for a link in embedding space
const BOW = 0.22; // how far a link arches towards the eye, over its length
const SPENT = 1000; // age of a burst that is long over

/** A ring left behind by a word that has moved on. */
export interface Echo {
  readonly centre: Vec3;
  readonly radius: number;
}

export interface Burst {
  readonly at: readonly [number, number];
  readonly age: number;
  readonly seed: number;
}

export interface Link {
  readonly from: Vec3;
  readonly to: Vec3;
  readonly strength: number; // 0 hides it
  readonly similarity: number;
}

const pairs = Array.from({ length: COUNTS.WORDS }, (_, a) => a)
  .flatMap(a => Array.from({ length: COUNTS.WORDS - a - 1 }, (_, i) => [a, a + i + 1] as const));

/** Everything that changes over time. Knows nothing about how it is drawn. */
export class Show {
  readonly words: readonly Word[];
  /** Newest first, one row per word. */
  readonly echoes: Echo[][];
  bursts: readonly Burst[] = Array.from({ length: COUNTS.BURSTS }, () => ({ at: [0, 0], age: SPENT, seed: 0 }));
  seconds = 0;
  /** How strongly each phase is felt. They add up to one, and cross over smoothly. */
  weights: readonly number[] = PHASES.map((_, i) => (i === 0 ? 1 : 0));
  phaseAge = 0;
  echoAge = 0; // 0 to 1: how far along the next echo is
  clusters: readonly Cluster[];
  /** Every pair of words, then each word's tether to its cluster. */
  links: readonly Link[];
  private current = 0;

  constructor(private stage: Stage) {
    this.words = TEXT.split(' ').map((text, i) => new Word(text, i, this.target(i)));
    this.echoes = this.words.map(word => Array.from({ length: COUNTS.ECHOES }, () => echoOf(word)));
    this.clusters = clustersAt(this.clock, stage);
    this.links = this.joinWords();
  }

  get phase(): Phase {
    return PHASES[this.current];
  }

  /** Counts as the original's `time` did. */
  get clock(): number {
    return this.seconds * FRAMES_PER_SECOND * CLOCK_PER_FRAME;
  }

  get tilt(): number {
    return PHASES.reduce((sum, { tilt }, i) => sum + tilt * this.weights[i], 0);
  }

  burst(x: number, y: number): void {
    this.bursts = [{ at: [x, y], age: 0, seed: Math.random() * 100 }, ...this.bursts.slice(0, -1)];
  }

  /** `step` is in seconds. */
  advance(step: number, stage: Stage): void {
    this.stage = stage;
    this.seconds += step;
    this.phaseAge += step;
    if (this.phaseAge >= PHASE_SECONDS) this.nextPhase();
    const settle = easing(step, 0.4);
    this.weights = this.weights.map((weight, i) => weight + ((i === this.current ? 1 : 0) - weight) * settle);
    this.bursts = this.bursts.map(burst => ({ ...burst, age: Math.min(burst.age + step, SPENT) }));

    const { clock, weights } = this;
    this.words.forEach((word, i) => word.advance({
      clock, step, frames: step * FRAMES_PER_SECOND, target: this.target(i), transformed: weights[3],
    }));
    this.clusters = clustersAt(clock, stage);
    this.links = this.joinWords();
    this.leaveEchoes(step);
  }

  private nextPhase(): void {
    this.phaseAge = 0;
    this.current = (this.current + 1) % PHASES.length;
    if (this.current === 0) this.words.forEach(word => word.reembed());
  }

  private target(index: number): Pose {
    const { place, wordSize } = this.phase;
    return { centre: place(index, this.phaseAge - PHASE_SECONDS / 2, this.stage), size: wordSize };
  }

  private joinWords(): Link[] {
    const [vectorizing, embedding, clustering] = this.weights;
    const between = pairs.map(([a, b]) => {
      const [first, second] = [this.words[a], this.words[b]];
      const alike = similarity(first, second);
      const chained = b === a + 1 ? vectorizing * (0.35 + 0.65 * Math.abs(alike)) : 0;
      const drawn = embedding * smoothstep(LINK_THRESHOLD - 0.1, LINK_THRESHOLD + 0.1, Math.abs(alike)) * Math.abs(alike);
      const direction = unit(sub(second.centre, first.centre));
      return {
        from: add(first.centre, scale(direction, rim(first))),
        to: sub(second.centre, scale(direction, rim(second))),
        strength: chained + drawn,
        similarity: alike,
      };
    });
    const tethers = this.words.map((word, i) => {
      const { centre } = this.clusters[clusterOf(i)];
      const outward = unit(sub(word.centre, centre));
      return {
        from: add(centre, scale(outward, 16)),
        to: sub(word.centre, scale(outward, rim(word))),
        strength: clustering * 0.55,
        similarity: 1,
      };
    });
    return [...between, ...tethers];
  }

  private leaveEchoes(step: number): void {
    this.echoAge += step / ECHO_SECONDS;
    if (this.echoAge < 1) return;
    this.echoAge %= 1;
    this.words.forEach((word, i) => {
      this.echoes[i].unshift(echoOf(word));
      this.echoes[i].pop();
    });
  }
}

const rim = (word: Word): number => word.radius * word.size * 1.12;
const echoOf = (word: Word): Echo => ({ centre: word.centre, radius: word.radius * word.size });

function smoothstep(from: number, to: number, x: number): number {
  const t = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

/** How far the middle of a link arches towards the eye. */
export const bowOf = ({ from, to }: Link): number => Math.hypot(...sub(to, from)) * BOW;

/** Above the middle of a link, or to the right of one that runs upwards. */
export function labelPoint(link: Link, clearance: number): Vec3 {
  const [x, y] = unit(sub(link.to, link.from));
  const side: Vec3 = Math.abs(x) > 0.3 ? [-y * Math.sign(x), Math.abs(x), 0] : [Math.abs(y), -x * Math.sign(y), 0];
  return add(add(mix(link.from, link.to, 0.5), [0, 0, bowOf(link)]), scale(side, clearance));
}
