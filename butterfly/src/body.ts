import { InstancedBufferGeometry, QuadraticBezierCurve3, SphereGeometry, Vector3 } from 'three';
import { Along, instanced, type Cord, type Hair } from './parts';
import type { Random } from './random';

const ABDOMEN_BEADS = 8, BEAD_SPACING = 0.24;
const CLUB_BEADS = 5;

type Finish = 'plate' | 'stripe' | 'eye';
const FINISH_CODE: Record<Finish, number> = { plate: 0, stripe: 1, eye: 2 };

/** A stretched ball. The whole body is made of these. */
interface Ball {
  readonly centre: Vector3;
  readonly radii: Vector3;
  readonly brightness: number;
  readonly finish: Finish;
  readonly fur?: { readonly hairs: number; readonly length: number };
}

export interface Body {
  readonly balls: InstancedBufferGeometry;
  readonly cords: Cord[];
  readonly hairs: Hair[];
}

export function buildBody(random: Random): Body {
  const balls = [...headAndThorax(), ...abdomen(), ...antennaClubs()];
  return { balls: ballGeometry(balls), cords: bodyCords(), hairs: balls.flatMap(ball => fur(ball, random)) };
}

function headAndThorax(): Ball[] {
  const eyes = [-1, 1].map((side): Ball => ({
    centre: new Vector3(side * 0.085, 0.025, 0.575), radii: new Vector3(0.066, 0.078, 0.070), brightness: 0.30, finish: 'eye',
  }));
  return [
    { centre: new Vector3(0, 0, 0.52), radii: new Vector3(0.13, 0.13, 0.13), brightness: 0.16, finish: 'plate', fur: { hairs: 900, length: 0.07 } },
    { centre: new Vector3(0, 0, 0.28), radii: new Vector3(0.128, 0.176, 0.192), brightness: 0.16, finish: 'plate', fur: { hairs: 3200, length: 0.12 } },
    ...eyes,
  ];
}

function abdomen(): Ball[] {
  return Array.from({ length: ABDOMEN_BEADS }, (_, i): Ball[] => {
    const r = 0.12 * (1 - (i / (ABDOMEN_BEADS - 1)) * 0.82), z = 0.08 - i * BEAD_SPACING;
    const bead: Ball = {
      centre: new Vector3(0, 0, z), radii: new Vector3(0.72 * r, 1.05 * r, r), brightness: i % 2 ? 0.34 : 0.18, finish: 'plate',
      fur: { hairs: Math.round(2600 * r), length: 0.45 * r },
    };
    if (i === 0 || i === ABDOMEN_BEADS - 1) return [bead];
    return [bead, {
      centre: new Vector3(0, r * 0.9, z), radii: new Vector3(0.18 * r, 0.225 * r, 0.63 * r), brightness: 0.55, finish: 'stripe',
    }];
  }).flat();
}

const antenna = (side: number): Along => new Along(t =>
  new Vector3(side * (0.05 + t * 0.38), t * 0.05, 0.52 - t * 0.55 + t * t * 0.15));

function antennaClubs(): Ball[] {
  return [-1, 1].flatMap(side => Array.from({ length: CLUB_BEADS }, (_, i): Ball => {
    const size = 0.024 * (1 - 0.13 * i);
    return {
      centre: antenna(side).getPoint(1 - i * 0.034), radii: new Vector3(size, size, size), brightness: 0.55, finish: 'stripe',
    };
  }));
}

function bodyCords(): Cord[] {
  const tail = 0.08 - (ABDOMEN_BEADS - 1) * BEAD_SPACING;
  const proboscis = new Along(t => {
    const angle = 1.6 * Math.PI * 2 * t, r = 0.075 * (1 - 0.72 * t);
    return new Vector3(0, -0.10 - 0.075 + r * Math.cos(angle), 0.62 + r * Math.sin(angle));
  });
  return [
    { curve: new Along(t => new Vector3(0, 0, 0.12 + (tail - 0.12) * t)), from: 0.045, to: 0.010, brightness: 0.26, rings: 90, steps: 120 },
    ...[-1, 1].map((side): Cord => ({ curve: antenna(side), from: 0.009, to: 0.006, brightness: 0.30, rings: 34, steps: 48 })),
    { curve: proboscis, from: 0.011, to: 0.005, brightness: 0.40, rings: 60, steps: 72 },
    {
      curve: new QuadraticBezierCurve3(new Vector3(-0.08, 0.16, 0.38), new Vector3(0, 0.18, 0.28), new Vector3(0.08, 0.16, 0.18)),
      from: 0.012, to: 0.012, brightness: 0.55, rings: 12,
    },
  ];
}

function fur({ centre, radii, fur: coat, brightness }: Ball, random: Random): Hair[] {
  if (!coat) return [];
  return Array.from({ length: coat.hairs }, (): Hair => {
    const y = 1 - 2 * random(), angle = random() * Math.PI * 2, ring = Math.sqrt(1 - y * y);
    const onBall = new Vector3(ring * Math.cos(angle), y, ring * Math.sin(angle));
    const growth = onBall.clone().divide(radii).normalize();
    growth.add(new Vector3((random() - 0.5) * 0.5, (random() - 0.5) * 0.5, -0.9)).normalize(); // combed towards the tail
    return {
      root: onBall.multiply(radii).add(centre), growth: growth.multiplyScalar(coat.length * (0.55 + 0.6 * random())),
      width: 0.0032, brightness: brightness * (0.8 + 1.4 * random()),
    };
  });
}

function ballGeometry(balls: readonly Ball[]): InstancedBufferGeometry {
  return instanced(new SphereGeometry(1, 32, 20), {
    aCentre: [balls.flatMap(({ centre }) => centre.toArray()), 3],
    aRadii: [balls.flatMap(({ radii }) => radii.toArray()), 3],
    aLook: [balls.flatMap(({ brightness, finish }) => [brightness, FINISH_CODE[finish]]), 2],
  });
}
