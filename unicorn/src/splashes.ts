import { Vector3, type Scene } from 'three';
import { Decals } from './decals';
import { DROPLET, GRIT, MIST, Motes, SPARKLE } from './motes';
import { TAU, rand } from './shared';
import { shoreEdge } from './shoreline';

const PRINT_SECONDS = 11;
const HORN_SPARKLES_PER_SECOND = 60, HOOF_SPARKLES_PER_SECOND = 9;
const BREATH_SECONDS = 1 / 1.5; // a galloping horse breathes once a stride

/** What the unicorn does to the world: splashes, prints, kicked sand, sparkles and breath. */
export class Splashes {
  private readonly motes = new Motes();
  private readonly prints = new Decals('HOOFPRINT', 80);
  private readonly rings = new Decals('RING', 24);
  private time = 0;
  private scroll = 0;
  private dt = 0;

  constructor(scene: Scene) {
    scene.add(this.motes.mesh, this.prints.mesh, this.rings.mesh);
  }

  begin(dt: number, time: number, scroll: number): void {
    this.dt = dt; this.time = time; this.scroll = scroll;
  }

  /** A hoof touches down. */
  readonly landed = (at: Vector3, side: number): void => {
    const along = at.z + this.scroll, depth = at.x - shoreEdge(along, this.time);
    this.prints.stamp(at.x, along, 0.27, side * 0.06, this.time, this.time + this.untilWashedAway(at.x, along));
    if (depth > -0.05) this.splash(at, along);
    else this.kick(at, depth > -1);
  };

  /** A hoof in flight sheds light, and drips. */
  readonly airborne = (at: Vector3): void => {
    if (Math.random() < this.dt * HOOF_SPARKLES_PER_SECOND) {
      this.motes.spawn(SPARKLE, at, [rand(-0.2, 0.2), rand(0, 0.4), rand(-0.2, 0.2)], rand(0.02, 0.035), rand(0.6, 1.2));
    }
    if (Math.random() < this.dt * 22) this.motes.spawn(DROPLET, at, [rand(-0.3, 0.3), rand(-0.2, 0.5), rand(-0.5, 1.5)], rand(0.004, 0.008), 0.8);
  };

  update(groundSpeed: number, hornTip: Vector3, nostrils: readonly Vector3[]): void {
    const { motes, dt, time } = this;
    for (let due = dt * HORN_SPARKLES_PER_SECOND; due > Math.random(); due--) {
      motes.spawn(SPARKLE, hornTip, [rand(-0.35, 0.35), rand(-0.1, 0.45), rand(-0.3, 0.3)], rand(0.018, 0.05), rand(1.1, 2.2));
    }
    if ((time % BREATH_SECONDS) / BREATH_SECONDS < 0.3) {
      for (const nostril of nostrils) {
        if (Math.random() < dt * 40) motes.spawn(MIST, nostril, [Math.sign(nostril.x) * rand(0.3, 0.7), rand(-0.6, -0.2), rand(3.2, 4.2)], rand(0.04, 0.07), rand(0.5, 0.8));
      }
    }
    motes.update(dt, groundSpeed);
  }

  /** A crown of water: a wide low sheet, a tall thin plume, and mist. */
  private splash(at: Vector3, along: number): void {
    const { motes } = this;
    for (let i = 0; i < 190; i++) {
      const angle = rand(0, TAU), tall = Math.random() ** 2, out = rand(0.6, 2.2) * (1 - tall * 0.6);
      motes.spawn(
        DROPLET, _from.set(at.x + Math.cos(angle) * 0.07, 0.03, at.z + Math.sin(angle) * 0.07),
        [Math.cos(angle) * out, rand(0.7, 1.9) + tall * 2.6, Math.sin(angle) * out + rand(-0.6, 1.8)], 0.002 + 0.008 * Math.random() ** 3, rand(0.5, 1.2),
      );
    }
    for (let i = 0; i < 6; i++) motes.spawn(MIST, at, [rand(-0.8, 0.8), rand(0.5, 1.6), rand(-0.6, 1.4)], rand(0.06, 0.13), rand(0.35, 0.7));
    for (let i = 0; i < 5; i++) motes.spawn(SPARKLE, at, [rand(-0.4, 0.4), rand(0.5, 1.4), rand(-0.4, 0.4)], rand(0.025, 0.045), rand(0.8, 1.5));
    this.rings.stamp(at.x, along, rand(1.0, 1.5), rand(0, TAU), this.time, this.time + 1.2);
  }

  /** Sand thrown back off the hoof: clods when damp, a spray when dry. */
  private kick(at: Vector3, damp: boolean): void {
    for (let i = 0; i < 46; i++) {
      const size = (damp ? 0.004 : 0.003) + (damp ? 0.011 : 0.006) * Math.random() ** 3;
      this.motes.spawn(GRIT, at, [rand(-0.7, 0.7), rand(0.4, 2.1), rand(-0.6, 1.6)], size, rand(0.4, 0.8));
    }
  }

  /** Seconds until the sea next covers a print. */
  private untilWashedAway(x: number, along: number): number {
    for (let ahead = 0.4; ahead < PRINT_SECONDS; ahead += 0.15) if (shoreEdge(along, this.time + ahead) < x - 0.1) return ahead + 0.3;
    return PRINT_SECONDS;
  }
}

const _from = new Vector3();
