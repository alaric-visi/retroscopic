import { SHADER_CONSTANTS, trailAge } from './constants';

/** A trail needs one rotation per point on it, and one more to give the last point a direction. */
export const TURNS = SHADER_CONSTANTS.TRAIL_STEPS + 2;
const TURN_FLOATS = 16;

/** The six planes of 4D space, each with its own steady turn and slow wobble. Applied in this order. */
const PLANES = [
  { axes: [0, 1], speed: 0.6, reach: 0.35, rate: 0.9, phase: 0 },
  { axes: [2, 3], speed: 0.8, reach: 0.25, rate: 1.2, phase: Math.PI / 2 },
  { axes: [0, 2], speed: 0.5, reach: 0.30, rate: 0.7, phase: 0 },
  { axes: [1, 3], speed: 0.7, reach: 0.20, rate: 0.6, phase: 1.0 + Math.PI / 2 },
  { axes: [0, 3], speed: 0.9, reach: 0.15, rate: 0.5, phase: 0.7 },
  { axes: [1, 2], speed: 1.1, reach: 0.10, rate: 0.4, phase: 1.4 + Math.PI / 2 },
] as const;

const TILT_REACH = [0.21, 0.175] as const; // radians added to the first two planes
const TILT_SPEED = 7; // how briskly the tilt follows the pointer

/** The turning of the hypersphere: a function of time alone, plus a lean towards the pointer. */
export class Motion {
  private readonly target: [number, number] = [0, 0];
  private readonly tilt: [number, number] = [0, 0];
  private readonly turns = new Float32Array(TURNS * TURN_FLOATS); // reused every frame

  constructor(source: Window) {
    source.addEventListener('pointermove', ({ clientX, clientY }) => {
      this.target[0] = (clientX / source.innerWidth) * 2 - 1;
      this.target[1] = (clientY / source.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  follow(step: number): void {
    const share = 1 - Math.exp(-TILT_SPEED * step);
    for (const i of [0, 1] as const) this.tilt[i] += (this.target[i] - this.tilt[i]) * share;
  }

  /** 4×4 matrices for now and for every moment a trail passes through, newest first. */
  turnsAt(seconds: number): Float32Array {
    for (let i = 0; i < TURNS; i++) this.writeTurn(i * TURN_FLOATS, seconds - trailAge(i));
    return this.turns;
  }

  private writeTurn(offset: number, seconds: number): void {
    const m = this.turns;
    for (let i = 0; i < TURN_FLOATS; i++) m[offset + i] = i % 5 === 0 ? 1 : 0;
    PLANES.forEach(({ axes: [a, b], speed, reach, rate, phase }, plane) => {
      const lean = plane < 2 ? this.tilt[plane] * TILT_REACH[plane] : 0;
      const angle = speed * seconds + reach * Math.sin(rate * seconds + phase) + lean;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      for (let column = offset; column < offset + TURN_FLOATS; column += 4) {
        const p = m[column + a], q = m[column + b];
        m[column + a] = cos * p - sin * q;
        m[column + b] = sin * p + cos * q;
      }
    });
  }
}

/** The view slowly zooms in and out. */
export function zoomAt(seconds: number): number {
  return 1 + 0.12 * Math.sin(seconds * 0.9) + 0.05 * Math.sin(seconds * 0.37 + 1.4);
}
