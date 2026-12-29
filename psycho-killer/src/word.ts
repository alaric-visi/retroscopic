import { COUNTS } from './counts';
import { clusterOf } from './phases';
import { TAU, add, cross, easing, mix, scale, unit, type Vec3 } from './vector';

const { DIMENSIONS } = COUNTS;
const RADIUS_PER_MAGNITUDE = 40;
const RESULTANT_GAIN = 5; // the sum of a vector is short, so its arrow is drawn longer

const dimensions = <T>(make: (i: number) => T): T[] => Array.from({ length: DIMENSIONS }, (_, i) => make(i));
const magnitudeOf = (values: readonly number[]): number => Math.hypot(...values);

/** Where a word is, and how it is turned. */
export interface Pose {
  readonly centre: Vec3;
  readonly size: number;
}

/** What drives a word at one moment. */
export interface Drive {
  readonly clock: number;
  readonly frames: number; // how many of the original's frames this step covers
  readonly step: number; // seconds
  readonly target: Pose;
  readonly transformed: number; // 0 to 1: how far the transformation has taken hold
}

/** A word as a vector of 16 values, shown as an instrument with 16 spokes. */
export class Word {
  readonly brightness: number;
  values: readonly number[];
  centre: Vec3;
  size: number;
  radius: number;
  right: Vec3 = [1, 0, 0];
  up: Vec3 = [0, 1, 0];
  tips: readonly Vec3[]; // of the spokes
  private embedding: readonly number[];
  private goal: readonly number[];
  private rotation = 0;
  private readonly matrix = dimensions(() => Math.random() * 0.5 + 0.5);
  private readonly pulses = dimensions(() => Math.random() * TAU);

  constructor(readonly text: string, private readonly index: number, pose: Pose) {
    this.brightness = clusterOf(index) === 0 ? 0.55 : 1; // the original's two colours, seen through its filter
    this.values = this.embedding = this.goal = embed(text);
    this.centre = pose.centre;
    this.size = pose.size;
    this.radius = magnitudeOf(this.values) * RADIUS_PER_MAGNITUDE;
    this.tips = this.placeTips();
  }

  /** A slightly different vector for the same word. The spokes move to it. */
  reembed(): void {
    this.goal = embed(this.text);
  }

  advance({ clock, frames, step, target, transformed }: Drive): void {
    const approach = easing(step, 0.5);
    this.centre = mix(this.centre, target.centre, approach);
    const beat = Math.sin(clock * 0.01 + this.radius / RADIUS_PER_MAGNITUDE) * 0.04;
    this.size += (target.size * (1 + beat) - this.size) * approach;
    this.rotation += 0.008 * frames;

    this.embedding = this.embedding.map((value, i) => value + (this.goal[i] - value) * approach);
    this.radius = magnitudeOf(this.embedding) * RADIUS_PER_MAGNITUDE;
    this.values = this.embedding.map((value, i) => {
      const morph = this.matrix[i] * (1 + 0.5 * Math.sin(clock * 0.02 + this.index + i));
      return value * (1 + (morph - 1) * transformed) + Math.sin(clock * 0.003 + i) * 0.02;
    });
    this.pulses.forEach((pulse, i) => { this.pulses[i] = (pulse + 0.04 * frames) % TAU; });
    this.lean(clock);
    this.tips = this.placeTips();
  }

  /** The sum of the 16 spokes, as an arrow from the centre. */
  resultant(): Vec3 {
    const sum = this.values.reduce<[number, number]>(([x, y], value, i) =>
      [x + Math.cos(this.angle(i)) * value, y + Math.sin(this.angle(i)) * value], [0, 0]);
    const length = Math.min((Math.hypot(...sum) / DIMENSIONS) * RESULTANT_GAIN, 0.7) * this.radius;
    return scale(this.offset(Math.atan2(sum[1], sum[0]), length, 0), this.size);
  }

  /** A point given by its angle, its distance from the axis and its height above the face. */
  private point(angle: number, reach: number, height: number): Vec3 {
    return add(this.centre, scale(this.offset(angle, reach, height), this.size));
  }

  /** The tip of each spoke. Positive values stand further forward. */
  private placeTips(): Vec3[] {
    return this.values.map((value, i) => {
      const reach = Math.abs(value) * 70 + 15 + Math.sin(this.pulses[i]) * 5;
      return this.point(this.angle(i), reach, 22 + value * 9);
    });
  }

  private offset(angle: number, reach: number, height: number): Vec3 {
    const flat = add(scale(this.right, Math.cos(angle) * reach), scale(this.up, Math.sin(angle) * reach));
    return add(flat, scale(cross(this.right, this.up), height));
  }

  private angle(dimension: number): number {
    return -((dimension / DIMENSIONS) * TAU + this.rotation); // clockwise, as on the original's canvas
  }

  /** Each instrument nods on its own, so that its face catches the light. */
  private lean(clock: number): void {
    const nod = Math.sin(clock * 0.009 + this.index * 1.9) * 0.2;
    const sway = Math.sin(clock * 0.007 + this.index * 2.7) * 0.24;
    const face = unit([Math.sin(sway), Math.sin(nod), 1]);
    this.right = unit(cross([0, 1, 0], face));
    this.up = cross(face, this.right);
  }
}

function embed(text: string): number[] {
  return dimensions(i => {
    const base = Math.sin(text.charCodeAt(0) + i) * 0.8;
    const semantic = Math.cos(text.length + i * 0.7) * 0.6;
    return base + semantic + (Math.random() - 0.5) * 0.4;
  });
}

/** Cosine similarity: 1 for the same direction, 0 for unrelated, -1 for opposite. */
export function similarity(a: Word, b: Word): number {
  const product = a.values.reduce((sum, value, i) => sum + value * b.values[i], 0);
  return product / (magnitudeOf(a.values) * magnitudeOf(b.values));
}
