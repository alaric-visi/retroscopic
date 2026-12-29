import type { GL, Target } from './gl';
import type { View } from './orbit';
import { COUNTS, FIREFLIES } from './shared';
import { dot, normalized } from './vector';

const { SIDE } = COUNTS;
const REACH = 2.5; // how far wings and feelers stick out, times half a body length
const LAG_ROOM = 4; // units. The places read back are a few frames old

/** Which fireflies get which model. Those out of view are in none of the lists. */
export interface Role {
  readonly who: Uint32Array;
  count: number;
}

/** The first two models are for fireflies at least this long on screen, in pixels, and no more than so many of them. */
const CLOSE_UPS = [{ pixels: 42, most: 1_000 }, { pixels: 15, most: 9_000 }] as const;
const [ROOMY, CROWDED] = [0.8, 0.9]; // shares of the most allowed, between which the sizes asked for stay put
const ADJUSTMENT = 1.03; // a frame, so that few change model at once

/**
 * Chooses a model for each firefly by its size on screen. The places live on the graphics chip,
 * so they are read back a few frames late, which never holds up a frame.
 */
export class Casting {
  readonly roles: readonly Role[] = [...CLOSE_UPS.map(({ most }) => most), FIREFLIES]
    .map(most => ({ who: new Uint32Array(most), count: 0 }));
  private readonly buffer: WebGLBuffer;
  private readonly places: Float32Array;
  private pending: WebGLSync | null = null;
  private strictness = [1, 1]; // times the size asked for above

  constructor(private readonly gl: GL, startingPlaces: Float32Array) {
    this.places = startingPlaces.slice();
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, this.places.byteLength, gl.STREAM_READ);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }

  /** Collects the last places asked for if they have arrived, and then asks for the next. */
  follow(swarm: Target): void {
    const { gl, buffer, pending } = this;
    if (pending) {
      if (gl.getSyncParameter(pending, gl.SYNC_STATUS) !== gl.SIGNALED) return;
      gl.deleteSync(pending);
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    if (pending) gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.places);
    gl.bindFramebuffer(gl.FRAMEBUFFER, swarm.fb); // reads its first image, the places
    gl.readPixels(0, 0, SIDE, SIDE, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }

  /** `pixels` is how many one unit covers, one unit from the eye. `detail` is how many of the better models to allow. */
  choose({ eye, forward, right, up }: View, pixels: number, detail: number): void {
    const { places, roles: [close, middling, far] } = this;
    const most = CLOSE_UPS.map(role => role.most * detail);
    const nearEnough = CLOSE_UPS.map((role, i) => 2 * pixels / (role.pixels * this.strictness[i]));
    const [wide, tall] = [Math.hypot(...right), Math.hypot(...up)];
    const [across, upward] = [normalized(right), normalized(up)];
    // How much further from the edge of the picture a point must be, for its distance to that edge to be one unit.
    const [slantX, slantY] = [Math.hypot(1, wide), Math.hypot(1, tall)];
    const [eyeX, eyeY, eyeZ] = [dot(eye, across), dot(eye, upward), dot(eye, forward)];
    close.count = middling.count = far.count = 0;

    // Runs 65,536 times a frame, so it is written out plainly and makes no objects.
    for (let who = 0, i = 0; who < FIREFLIES; who++, i += 4) {
      const x = places[i], y = places[i + 1], z = places[i + 2], half = 0.5 + places[i + 3];
      const depth = x * forward[0] + y * forward[1] + z * forward[2] - eyeZ;
      const room = half * REACH + LAG_ROOM;
      if (depth < -room) continue;
      if (Math.abs(x * across[0] + y * across[1] + z * across[2] - eyeX) > depth * wide + room * slantX) continue;
      if (Math.abs(x * upward[0] + y * upward[1] + z * upward[2] - eyeY) > depth * tall + room * slantY) continue;
      const role = depth < half * nearEnough[0] && close.count < most[0] ? close
        : depth < half * nearEnough[1] && middling.count < most[1] ? middling : far;
      role.who[role.count++] = who;
    }
    this.strictness = this.strictness.map((strictness, i) => adjusted(strictness, this.roles[i].count / most[i]));
  }
}

/** Asks for bigger fireflies as a model nears the most allowed, so that none is refused it at random. */
function adjusted(strictness: number, used: number): number {
  if (used > CROWDED) return strictness * ADJUSTMENT;
  if (used < ROOMY) return Math.max(1, strictness / ADJUSTMENT);
  return strictness;
}
