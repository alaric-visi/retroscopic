import type { Station } from './mesh';
import { TAU, add, along, between, cross, minus, normalized, scaled, type Axes, type Vec3 } from './vector';

const TABLE = 4096;

/** A closed line through space that can be walked at an even pace. `part` goes from 0 to 1, once round. */
export class Spine {
  readonly length: number;
  private readonly points: readonly Vec3[];
  private readonly axes: readonly Axes[];

  constructor(curve: (part: number) => Vec3) {
    const raw = Array.from({ length: TABLE + 1 }, (_, i) => curve(i / TABLE));
    const travelled = [0];
    for (let i = 1; i <= TABLE; i++) travelled.push(travelled[i - 1] + Math.hypot(...minus(raw[i], raw[i - 1])));
    this.length = travelled[TABLE];
    let k = 0;
    this.points = raw.map((_, i) => {
      const wanted = i / TABLE * this.length;
      while (k < TABLE - 1 && travelled[k + 1] < wanted) k++;
      return between(raw[k], raw[k + 1], (wanted - travelled[k]) / (travelled[k + 1] - travelled[k]));
    });
    this.axes = this.points.map((point, i) => {
      const run = normalized(minus(this.points[(i + 1) % TABLE], this.points[(i + TABLE - 1) % TABLE]));
      const side = normalized(cross(point, run)); // the knot never points at the middle, so this never vanishes
      return [side, cross(run, side), run];
    });
  }

  at(part: number): Vec3 {
    return this.blended(this.points, part);
  }

  /** Across, up (away from the middle of the piece) and along. */
  axesAt(part: number): Axes {
    const place = wrapped(part) * TABLE;
    const [a, b] = [this.axes[Math.floor(place)], this.axes[Math.floor(place) + 1]];
    const blend = (i: 0 | 1 | 2): Vec3 => normalized(between(a[i], b[i], place % 1));
    return [blend(0), blend(1), blend(2)];
  }

  /** On a tube around the line: `turn` goes from 0 to 1, once round the tube. */
  around(part: number, turn: number, radius: number): Place & { readonly run: Vec3 } {
    const axes = this.axesAt(part);
    const out = along(axes, [Math.cos(turn * TAU), Math.sin(turn * TAU), 0]);
    return { at: add(this.at(part), scaled(out, radius)), out, run: axes[2] };
  }

  /** Stations round a hoop that circles the line, for turned parts. Their outlines run along the line and out from it. */
  hoop(part: number, sides: number): Station[] {
    return Array.from({ length: sides + 1 }, (_, i) => this.onHoop(part, i / sides, 0));
  }

  onHoop(part: number, turn: number, radius: number): Station {
    const { at, out, run } = this.around(part, turn, radius);
    return { at, axes: [run, out, cross(run, out)], length: part };
  }

  private blended(table: readonly Vec3[], part: number): Vec3 {
    const place = wrapped(part) * TABLE;
    return between(table[Math.floor(place)], table[Math.floor(place) + 1], place % 1);
  }
}

interface Place {
  readonly at: Vec3;
  readonly out: Vec3;
}

/** Axes for something wound round a line and back to its start, which runs through each place in turn. */
export function woundAxes(places: readonly Place[]): Axes[] {
  const around = places.length - 1; // the last place is the first again
  return places.map(({ out }, i) => {
    const run = normalized(minus(places[(i + 1) % around].at, places[(i + around - 1) % around].at));
    const across = normalized(cross(out, run));
    return [across, cross(run, across), run];
  });
}

const wrapped = (part: number): number => part - Math.floor(part);
