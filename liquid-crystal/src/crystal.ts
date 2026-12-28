/** The crystal's slowly drifting shape, and the window we see it through. */
interface Drift {
  readonly min: number;
  readonly max: number;
  readonly cyclesPerSecond: number;
  readonly phase: number;
}

const drift = (min: number, max: number, pace: number, phase: number): Drift =>
  ({ min, max, cyclesPerSecond: pace * 0.03, phase });

const SHAPE = {
  startDepth: drift(0.175, 0.8, 1.0, 0.0),
  foldX: drift(1.1, 3.2, 0.5, 1.05),
  foldY: drift(4.85, 6.0, 0.4, 2.09),
  shrink: drift(4.0, 5.75, 0.5, 3.14),
  toneOffset: drift(0.0, 1.0, 0.45, 4.19),
  toneScale: drift(1.2, 4.0, 0.15, 5.24),
} as const;

const VIEW = {
  x: drift(-1.02, -0.52, 0.31, 0.4),
  y: drift(-0.06, 0.2, 0.43, 0.0),
  height: drift(1.0, 1.5, 0.23, 5.2),
} as const;

const valueAt = ({ min, max, cyclesPerSecond, phase }: Drift, seconds: number): number =>
  min + (max - min) * (Math.sin(seconds * cyclesPerSecond * Math.PI * 2 + phase) + 1) / 2;

type Values<T> = { readonly [Name in keyof T]: number };

const valuesAt = <T extends Readonly<Record<string, Drift>>>(drifts: T, seconds: number): Values<T> =>
  Object.fromEntries(Object.entries(drifts).map(([name, d]) => [name, valueAt(d, seconds)])) as Values<T>;

export type Shape = Values<typeof SHAPE>;
export type View = Values<typeof VIEW>;

export const shapeAt = (seconds: number): Shape => valuesAt(SHAPE, seconds);
/** Centre and height of the window, in the crystal's own units. */
export const viewAt = (seconds: number): View => valuesAt(VIEW, seconds);
