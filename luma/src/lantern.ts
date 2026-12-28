import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

/**
 * The mesh of one shard, stored once and bent to fit each triangle by `lantern.vert.glsl`.
 *
 * Points are not in space but relative to the triangle: an edge number, how far along that
 * edge, how far in towards the middle (0 = edge, 1 = centre), and an offset from there.
 */
const enum Finish { Metal, Polished, Wire, Globe, Distant } // Distant: metal and wire too small to tell apart
const enum Axes { Edge, Corner }

type Pair = readonly [number, number];
type Triple = readonly [number, number, number];

/** One straight piece of a cross-section: from [in, up] to [in, up]. */
interface Strip {
  readonly from: Pair;
  readonly to: Pair;
  readonly finish: Finish;
}

interface Point {
  readonly edge: number;
  readonly along: number;
  readonly inset: number;
  readonly layer: number;       // how far it lifts off when the shard opens
  readonly offset: Triple;
}

const RAIL = strips([
  [-0.05, 0.07], [0.0, 0.13], [0.07, 0.13], [0.085, 0.09], [0.125, 0.09], [0.14, 0.13], [0.2, 0.13], [0.25, 0.06],
], [Finish.Polished, Finish.Metal, Finish.Metal, Finish.Wire, Finish.Metal, Finish.Metal, Finish.Polished]);
const PLAIN_RAIL = strips([[-0.05, 0.05], [0.0, 0.12], [0.06, 0.12], [0.14, 0.12], [0.25, 0.05]],
  [Finish.Polished, Finish.Metal, Finish.Wire, Finish.Polished]);
const PLAIN_RING = strips([[0.5, 0.04], [0.58, 0.04]], [Finish.Metal]);
const INNER_RING = strips([[0.7, 0.04], [0.78, 0.04]], [Finish.Metal]);
const DISTANT_RAIL = strips([[-0.05, 0.1], [0.25, 0.1]], [Finish.Distant]);

const LAMP = strips([
  [0, 1.3], [0.22, 1.28], [0.3, 1.12], [0.62, 1.0], [0.66, 0.86], [0.56, 0.8],
  [0.82, 0.55], [0.95, 0.24], [1.14, 0.2], [1.2, 0.1], [1.2, 0],
], [
  Finish.Polished, Finish.Metal, Finish.Metal, Finish.Polished, Finish.Metal,
  Finish.Globe, Finish.Globe, Finish.Metal, Finish.Polished, Finish.Metal,
]);
const PLAIN_LAMP = strips([[0, 1.2], [0.6, 0.95], [0.95, 0.24], [1.2, 0]], [Finish.Polished, Finish.Globe, Finish.Metal]);
const DISTANT_LAMP = strips([[0, 1], [1, 0]], [Finish.Globe]);

/** From closest to furthest. */
export function lanternGeometries(): BufferGeometry[] {
  const near = new Builder();
  near.triangle(RAIL, 0);
  near.triangle(ring(0.36, 0.05), 1);
  near.triangle(ring(0.56, 0.045), -1);
  near.triangle(ring(0.74, 0.04), 2);
  near.triangle(gem(0.86), 0);
  near.clamps();
  near.lamps(LAMP, 14);

  const middle = new Builder();
  middle.triangle(PLAIN_RAIL, 0);
  middle.triangle(PLAIN_RING, 1);
  middle.triangle(INNER_RING, -1);
  middle.lamps(PLAIN_LAMP, 6);

  const far = new Builder();
  far.triangle(DISTANT_RAIL, 0);
  far.lamps(DISTANT_LAMP, 5);

  return [near, middle, far].map(builder => builder.build());
}

function strips(points: readonly Pair[], finishes: readonly Finish[]): Strip[] {
  return finishes.map((finish, i) => ({ from: points[i], to: points[i + 1], finish }));
}

const ring = (inset: number, width: number): Strip[] => strips(
  [[inset - width * 0.4, 0.02], [inset, 0.045], [inset + width, 0.045], [inset + width * 1.4, 0.02]],
  [Finish.Polished, Finish.Metal, Finish.Polished]);

const gem = (inset: number): Strip[] => strips([[inset, 0], [inset + 0.03, 0.05], [1, 0.12]], [Finish.Polished, Finish.Globe]);

class Builder {
  private readonly place: number[] = [];
  private readonly offset: number[] = [];
  private readonly normal: number[] = [];
  private readonly kind: number[] = [];
  private readonly index: number[] = [];

  /** Runs a cross-section round all three edges, on both faces, and closes the sides between them. */
  triangle(section: readonly Strip[], layer: number): void {
    const inner = section[section.length - 1].to, outer = section[0].from;
    const sides = [
      { from: [outer[0], 0], to: outer, finish: Finish.Metal } as const,
      { from: inner, to: [inner[0], 0], finish: Finish.Metal } as const,
    ].filter(({ from }) => from[0] < 1); // at the very centre there is no hole to close
    for (const strip of [...section, ...sides]) for (const face of [1, -1]) for (let edge = 0; edge < 3; edge++) {
      const point = (along: number, [inset, up]: Pair): Point =>
        ({ edge, along, inset, layer, offset: [0, 0, up * face] });
      const [inwards, up] = stripNormal(strip), flat: Triple = [0, inwards, up * face];
      this.quad([point(0, strip.from), point(1, strip.from), point(1, strip.to), point(0, strip.to)],
        [flat, flat, flat, flat], strip.finish, Axes.Edge);
    }
  }

  /** Little straps that grip the rail on either side of the middle of each edge. */
  clamps(): void {
    const x = 0.05, low = -0.08, high = 0.28, up = 0.165;
    for (let edge = 0; edge < 3; edge++) for (const along of [0.3, 0.7]) for (const face of [1, -1]) {
      const at = (dx: number, dy: number, dz: number): Point =>
        ({ edge, along, inset: 0, layer: 0, offset: [dx, dy, dz * face] });
      const wall = (corners: [Point, Point, Point, Point], normal: Triple): void =>
        this.quad(corners, [normal, normal, normal, normal], Finish.Polished, Axes.Edge);
      wall([at(-x, low, up), at(x, low, up), at(x, high, up), at(-x, high, up)], [0, 0, face]);
      wall([at(-x, low, 0), at(x, low, 0), at(x, low, up), at(-x, low, up)], [0, -1, 0]);
      wall([at(-x, high, 0), at(x, high, 0), at(x, high, up), at(-x, high, up)], [0, 1, 0]);
      for (const side of [1, -1])
        wall([at(x * side, low, 0), at(x * side, high, 0), at(x * side, high, up), at(x * side, low, up)], [side, 0, 0]);
    }
  }

  /** Turns a cross-section on a lathe, at every corner. */
  lamps(section: readonly Strip[], sides: number): void {
    for (let edge = 0; edge < 3; edge++) for (const face of [1, -1]) for (const strip of section) for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
      const [out, up] = stripNormal(strip);
      const point = (angle: number, [radius, height]: Pair): Point =>
        ({ edge, along: 0, inset: 0, layer: 0, offset: [Math.cos(angle) * radius, Math.sin(angle) * radius, height * face] });
      const normal = (angle: number): Triple => [Math.cos(angle) * out, Math.sin(angle) * out, up * face];
      this.quad([point(a, strip.from), point(b, strip.from), point(b, strip.to), point(a, strip.to)],
        [normal(a), normal(b), normal(b), normal(a)], strip.finish, Axes.Corner);
    }
  }

  build(): BufferGeometry {
    return new BufferGeometry()
      .setIndex(this.index)
      .setAttribute('position', new Float32BufferAttribute(this.offset, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.normal, 3))
      .setAttribute('aPlace', new Float32BufferAttribute(this.place, 4))
      .setAttribute('aKind', new Float32BufferAttribute(this.kind, 2));
  }

  private quad(points: readonly Point[], normals: readonly Triple[], finish: Finish, axes: Axes): void {
    const first = this.kind.length / 2;
    const [p, q, r, s] = facesOut(points, normals[0]) ? [0, 1, 2, 3] : [3, 2, 1, 0];
    this.index.push(first + p, first + q, first + r, first + p, first + r, first + s);
    points.forEach(({ edge, along, inset, layer, offset }, i) => {
      this.place.push(edge, along, inset, layer);
      this.offset.push(...offset);
      this.normal.push(...normals[i]);
      this.kind.push(finish, axes);
    });
  }
}

/** Whether the points run anticlockwise seen from the side the normal is on, so that back faces can be skipped. */
function facesOut(points: readonly Point[], normal: Triple): boolean {
  const [a, b, c, d] = points.map(({ along, inset, offset: [x, y, z] }) => new Vector3(along * 9 + x, inset + y, z));
  return c.sub(a).cross(d.sub(b)).dot(new Vector3(...normal)) > 0;
}

/** Points away from the solid, given that sections run from the outside in (or the top down). */
function stripNormal({ from, to }: Strip): Pair {
  const across = to[0] - from[0], up = to[1] - from[1], length = Math.hypot(across, up);
  return [-up / length, across / length];
}
