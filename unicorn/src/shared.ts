import { Vector3 } from 'three';

export const TAU = Math.PI * 2;

export type Vec3 = readonly [x: number, y: number, z: number];

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const rand = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

export const SUN_DIRECTION = new Vector3(0.34, 0.1, -0.93).normalize();

/**
 * The unicorn stays put and the beach scrolls past it. The beach repeats after this many metres, which keeps
 * the numbers small, so detail stays sharp however long the page is open.
 */
export const WORLD_LENGTH = 512;
