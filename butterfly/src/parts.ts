import {
  BufferGeometry, CircleGeometry, Curve, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Vector2, Vector3,
} from 'three';
import type { Random } from './random';
import { onPanel, onPlan, outlineCurve, outlineSides, panelNormal, spanInside, veinCurves, type Panel } from './wing-shape';
import type { WingPlan } from './wings';

const SHEET_LENGTH = 160, SHEET_WIDTH = 48;
const CORD_SIDES = 8;
const SHORTEST_VEIN = 0.08; // as a fraction of the whole vein
const QUILL_BARBS = 150;    // on each side of the shaft
const BARB_SLANT = 0.075;
const SHAFT = 0;            // the shaft's barb number
const SHAFT_STEPS = 40;
const HAIR_STEPS = 4;
const FRINGE_HAIRS = 1500;
const ROOT_FUR_HAIRS = 700;

/** A round cord that tapers along a curve: veins, antennae, spine, proboscis. */
export interface Cord {
  readonly curve: Curve<Vector3>;
  readonly from: number;      // radius at each end
  readonly to: number;
  readonly brightness: number;
  readonly rings: number;     // raised rings along the length
  readonly steps?: number;
}

export interface Hair {
  readonly root: Vector3;
  readonly growth: Vector3;   // direction and length
  readonly width: number;
  readonly brightness: number;
}

/** The membrane: a fine grid stretched between a panel's leading and trailing sides. */
export function sheetGeometry(plan: WingPlan, panel: Panel): BufferGeometry {
  const [leading, trailing] = outlineSides(plan, panel.outline, SHEET_LENGTH);
  const position: number[] = [], normal: number[] = [], flat: number[] = [];
  leading.forEach((from, i) => {
    for (let j = 0; j <= SHEET_WIDTH; j++) {
      const point = new Vector2().lerpVectors(from, trailing[i], j / SHEET_WIDTH);
      position.push(...onPanel(panel, point).toArray());
      normal.push(...panelNormal(panel, point).toArray());
      flat.push(point.x, point.y);
    }
  });
  return build({ position: [position, 3], normal: [normal, 3], aPlan: [flat, 2] }, gridIndex(SHEET_LENGTH, SHEET_WIDTH));
}

/** Veins as raised cords, cut where they run off the panel. */
export function veinGeometry(plan: WingPlan, panel: Panel): BufferGeometry {
  const cords = (veins: WingPlan['veins'], look: Pick<Cord, 'from' | 'to' | 'brightness'>): Cord[] =>
    veinCurves(plan, veins).flatMap((vein): Cord[] => {
      const [start, end] = spanInside(plan, panel.outline, vein);
      if (end - start < SHORTEST_VEIN) return [];
      const curve = new Along(t => onPanel(panel, vein.getPoint(start + (end - start) * t)));
      return [{ curve, ...look, rings: 0, steps: 40 }];
    });
  return cordGeometry([
    ...cords(plan.veins, { from: 0.017, to: 0.006, brightness: 0.20 }),
    ...cords(plan.crossVeins, { from: 0.009, to: 0.007, brightness: 0.16 }),
  ]);
}

export function cordGeometry(cords: readonly Cord[]): BufferGeometry {
  const position: number[] = [], normal: number[] = [], look: number[] = [], index: number[] = [];
  for (const { curve, from, to, brightness, rings, steps = 24 } of cords) {
    const { normals, binormals } = curve.computeFrenetFrames(steps, false);
    const first = position.length / 3;
    for (let i = 0; i <= steps; i++) {
      const along = i / steps, centre = curve.getPointAt(along);
      const radius = from + (to - from) * along;
      for (let j = 0; j <= CORD_SIDES; j++) {
        const angle = (j / CORD_SIDES) * Math.PI * 2;
        const out = normals[i].clone().multiplyScalar(Math.cos(angle)).addScaledVector(binormals[i], Math.sin(angle));
        normal.push(...out.toArray());
        position.push(...out.multiplyScalar(radius).add(centre).toArray());
        look.push(along, brightness, rings);
      }
    }
    index.push(...gridIndex(steps, CORD_SIDES).map(i => i + first));
  }
  return build({ position: [position, 3], normal: [normal, 3], aLook: [look, 3] }, index);
}

/**
 * One feather, repeated for every blade. x is -1..1 across, y is -1..1 along, and the
 * vertex shader stretches it to the blade's real size.
 */
export function quillGeometry(plan: WingPlan, random: Random): InstancedBufferGeometry {
  const position: number[] = [], barb: number[] = [], index: number[] = [];
  /** A ribbon through pairs of points, left then right. */
  const ribbon = (id: number, points: [x: number, y: number][]): void => {
    const first = barb.length;
    for (const [x, y] of points) {
      position.push(x, y, 0);
      barb.push(id);
    }
    index.push(...gridIndex(points.length / 2 - 1, 1).map(i => i + first));
  };

  const pitch = 2 / QUILL_BARBS;
  for (let i = 0; i < QUILL_BARBS; i++) {
    const root = -1 + pitch * (i + 0.5);
    for (const side of [-1, 1]) {
      // Barbs sweep away from the middle of the blade, towards whichever tip is nearer.
      const across = (out: number, half: number) => [-half, half].map((offset): [number, number] =>
        [side * out, root + Math.sign(root) * BARB_SLANT * out * out + offset * pitch]);
      ribbon(side * (1 + i / QUILL_BARBS), [...across(0, 0.5), ...across(0.4, 0.5), ...across(0.75, 0.4), ...across(1, 0.1)]);
    }
  }
  ribbon(SHAFT, Array.from({ length: SHAFT_STEPS + 1 }, (_, i) => -1 + (2 * i) / SHAFT_STEPS)
    .flatMap((y): [number, number][] => [[-1, y], [1, y]]));

  const place: number[] = [], look: number[] = [];
  for (const { spots, brightness, height } of [...plan.rows, ...(plan.eyespot ? [plan.eyespot.blade] : [])]) {
    for (const [x, y, halfWidth] of spots) {
      const centre = onPlan(plan, x, y);
      place.push(centre.x, height, -centre.y, halfWidth);
      look.push(brightness, random());
    }
  }
  return instanced(build({ position: [position, 3], aBarb: [barb, 1] }, index), { aPlace: [place, 4], aLook: [look, 2] });
}

/** Loose scales, each starting from a random place along a random vein. */
export function flakeGeometry(plan: WingPlan, wing: Panel, count: number, random: Random): InstancedBufferGeometry {
  const origins = Array.from({ length: count }, () => {
    const [from, , to] = plan.veins[Math.floor(random() * plan.veins.length)];
    const t = Math.sqrt(random());
    const start = onPlan(plan, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t);
    return [...onPanel(wing, start).toArray(), random()];
  }).flat();
  return instanced(new CircleGeometry(1, 7), { aOrigin: [origins, 4] });
}

/** Hairs along the wing's edge, and fur where it meets the body. */
export function wingHairs(plan: WingPlan, wing: Panel, random: Random): Hair[] {
  const edge = outlineCurve(plan, wing.outline).getSpacedPoints(FRINGE_HAIRS);
  const fringe = edge.slice(1).flatMap((point, i): Hair[] => {
    const outward = point.clone().sub(edge[i]).normalize();
    outward.set(-outward.y, outward.x);                          // the outline runs clockwise
    if (point.x < 0.12 * plan.width) return [];
    const patch = Math.sin(i * 0.105) > 0.15 ? 1 : 0;            // light and dark patches, as on a real wing
    const length = 0.028 + 0.030 * random() + 0.016 * patch;
    const lean = (random() - 0.5) * 0.5;
    const growth = new Vector3(outward.x + lean, (random() - 0.5) * 0.35, -outward.y + lean).multiplyScalar(length);
    return [{ root: onPanel(wing, point), growth, width: 0.0028, brightness: 0.16 + 0.50 * patch }];
  });
  const [, rootY] = plan.veins[0][0];
  const rootFur = Array.from({ length: ROOT_FUR_HAIRS }, (): Hair => {
    const reach = random() ** 1.7;
    const point = onPlan(plan, 0.02 + 0.30 * reach, rootY + (random() - 0.5) * 0.16 * (1 - 0.5 * reach) - 0.05 * reach);
    const growth = new Vector3(0.10, 0.045 + 0.03 * random(), (random() - 0.5) * 0.08).multiplyScalar(1.1 - 0.6 * reach);
    return { root: onPanel(wing, point), growth, width: 0.0035, brightness: 0.18 + 0.25 * random() };
  });
  return [...fringe, ...rootFur];
}

export function hairGeometry(hairs: readonly Hair[], random: Random): InstancedBufferGeometry {
  const strand: number[] = [];
  for (let i = 0; i <= HAIR_STEPS; i++) for (const side of [-1, 1]) strand.push(side, i / HAIR_STEPS, 0);
  return instanced(build({ position: [strand, 3] }, gridIndex(HAIR_STEPS, 1)), {
    aRoot: [hairs.flatMap(({ root }) => root.toArray()), 3],
    aGrowth: [hairs.flatMap(({ growth }) => growth.toArray()), 3],
    aLook: [hairs.flatMap(({ width, brightness }) => [width, brightness, random()]), 3],
  });
}

// ---- helpers --------------------------------------------------------------------

type Attributes = Record<string, readonly [values: number[], size: number]>;

function build(attributes: Attributes, index: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const [name, [values, size]] of Object.entries(attributes)) {
    geometry.setAttribute(name, new Float32BufferAttribute(values, size));
  }
  geometry.setIndex(index);
  return geometry;
}

/** Repeats `template` once for every entry in the per-copy attributes. */
export function instanced(template: BufferGeometry, perCopy: Attributes): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(template.getIndex());
  for (const [name, attribute] of Object.entries(template.attributes)) geometry.setAttribute(name, attribute);
  for (const [name, [values, size]] of Object.entries(perCopy)) {
    geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(values), size));
    geometry.instanceCount = values.length / size;
  }
  return geometry;
}

/** Two triangles for every cell of a (rows + 1) × (columns + 1) grid of points. */
function gridIndex(rows: number, columns: number): number[] {
  const index: number[] = [], stride = columns + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns; j++) {
      const a = i * stride + j;
      index.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  return index;
}

/** A curve given as a function of 0..1. */
export class Along extends Curve<Vector3> {
  constructor(private readonly at: (t: number) => Vector3) { super(); }
  override getPoint(t: number): Vector3 { return this.at(t); }
}
