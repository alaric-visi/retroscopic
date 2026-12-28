import type { View } from './camera';
import { BALL_COPY, CELL, FIELD, SIGHT } from './constants';

const REACH = Math.ceil(SIGHT / CELL) * CELL + CELL; // how far to look, each way
const CELL_RADIUS = 2.4; // a hub, its stays, three struts and one ball

// Distances at which plainer meshes take over. Triangles much smaller than a pixel cost a great deal and show nothing.
const CLOSE_UP = 2.4;
const NEARBY = 5;
const MIDDLE = 14;
const STAYS_END = 11;

/** Every kind of part, nearest first so that what is hidden is skipped early. */
export const GROUPS = [
  'closeStruts', 'closeBalls', 'nearStruts', 'nearBalls', 'hubs', 'stays', 'middleStruts', 'middleBalls', 'farStruts',
  'farBalls',
] as const;
export type Group = (typeof GROUPS)[number];

/** Floats per copy: where its middle is, and which axis it runs along, or BALL_COPY. */
export const INSTANCE_FLOATS = 4;

/** A list of copies that is refilled every frame without making new arrays. */
export class Copies {
  private data = new Float32Array(256 * INSTANCE_FLOATS);
  count = 0;

  clear(): void { this.count = 0; }

  add(x: number, y: number, z: number, axis: number): void {
    const at = this.count * INSTANCE_FLOATS;
    if (at === this.data.length) {
      const larger = new Float32Array(this.data.length * 2);
      larger.set(this.data);
      this.data = larger;
    }
    this.data[at] = x;
    this.data[at + 1] = y;
    this.data[at + 2] = z;
    this.data[at + 3] = axis;
    this.count++;
  }

  get filled(): Float32Array { return this.data.subarray(0, this.count * INSTANCE_FLOATS); }
}

/** The part of space the camera can see. Written without small arrays: it is asked thousands of times a frame. */
class Sight {
  private readonly wideMargin: number;
  private readonly highMargin = Math.hypot(1, FIELD);
  private readonly wide: number;

  constructor(private readonly view: View, aspect: number) {
    this.wide = FIELD * aspect;
    this.wideMargin = Math.hypot(1, this.wide);
  }

  /** How far away a point is, or Infinity when a ball of that radius round it is out of view. */
  distance(x: number, y: number, z: number, radius: number): number {
    const { eye, axes: [right, up, forward] } = this.view;
    const dx = x - eye[0];
    const dy = y - eye[1];
    const dz = z - eye[2];
    const depth = dx * forward[0] + dy * forward[1] + dz * forward[2];
    if (depth < -radius || depth - radius > SIGHT) return Infinity;
    if (Math.abs(dx * right[0] + dy * right[1] + dz * right[2]) > depth * this.wide + radius * this.wideMargin) return Infinity;
    if (Math.abs(dx * up[0] + dy * up[1] + dz * up[2]) > depth * FIELD + radius * this.highMargin) return Infinity;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return distance - radius > SIGHT ? Infinity : distance;
  }
}

/** Works out which parts of the endless lattice are in view, and how much detail each one needs. */
export class VisibleParts {
  readonly groups = Object.fromEntries(GROUPS.map(group => [group, new Copies()])) as Record<Group, Copies>;

  collect(view: View, aspect: number): void {
    for (const group of GROUPS) this.groups[group].clear();
    const sight = new Sight(view, aspect);
    // Hubs sit on odd whole numbers and balls on even ones.
    const [cx, cy, cz] = view.eye.map(value => Math.floor(value / CELL) * CELL + 1);
    for (let x = cx - REACH; x <= cx + REACH; x += CELL) {
      for (let y = cy - REACH; y <= cy + REACH; y += CELL) {
        for (let z = cz - REACH; z <= cz + REACH; z += CELL) {
          if (sight.distance(x, y, z, CELL_RADIUS) < Infinity) this.addCell(x, y, z, sight);
        }
      }
    }
  }

  private addCell(x: number, y: number, z: number, sight: Sight): void {
    const { groups } = this;
    if (sight.distance(x, y, z, 0.4) < MIDDLE) groups.hubs.add(x, y, z, 0);
    if (sight.distance(x, y, z, 1.75) < STAYS_END) groups.stays.add(x, y, z, 0);
    this.addStrut(x + 1, y, z, 0, sight);
    this.addStrut(x, y + 1, z, 1, sight);
    this.addStrut(x, y, z + 1, 2, sight);
    this.addBall(x + 1, y + 1, z + 1, sight);
  }

  private addStrut(x: number, y: number, z: number, axis: number, sight: Sight): void {
    const { closeStruts, nearStruts, middleStruts, farStruts } = this.groups;
    const distance = sight.distance(x, y, z, 1.05);
    if (distance === Infinity) return;
    byDistance(distance, closeStruts, nearStruts, middleStruts, farStruts).add(x, y, z, axis);
  }

  private addBall(x: number, y: number, z: number, sight: Sight): void {
    const { closeBalls, nearBalls, middleBalls, farBalls } = this.groups;
    const distance = sight.distance(x, y, z, 0.55);
    if (distance === Infinity) return;
    byDistance(distance, closeBalls, nearBalls, middleBalls, farBalls).add(x, y, z, BALL_COPY);
  }
}

function byDistance(distance: number, close: Copies, near: Copies, middle: Copies, far: Copies): Copies {
  if (distance < CLOSE_UP) return close;
  if (distance < NEARBY) return near;
  return distance < MIDDLE ? middle : far;
}
