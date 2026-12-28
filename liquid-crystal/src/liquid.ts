import type { Draw } from './draw';
import { createPair, createTarget, type Pair, type Program, type Target } from './gl';
import moleculesFrag from './shaders/molecules.frag.glsl?raw';
import fingerprintFrag from './shaders/fingerprint.frag.glsl?raw';

const MOLECULES_SIZE = 256;
const FINGERPRINT_SIZE = 1536;
const STEPS_PER_SECOND = 60;
const MOST_STEPS_PER_FRAME = 2;
const WARM_UP_STEPS = 240; // enough for the noise it starts from to settle into threads
const FINGERPRINT_WARM_UP_STEPS = 40;

/**
 * The simulated liquid. Both images tile, and have a fixed size, so the cost is
 * the same on every screen.
 */
export class Liquid {
  private readonly moleculesPass: Program;
  private readonly fingerprintPass: Program;
  private readonly moleculesPair: Pair;
  private readonly fingerprintPair: Pair;
  private steps = 0;
  private owed = 0; // steps still to take, as a fraction

  constructor(private readonly draw: Draw) {
    this.moleculesPass = draw.pass(moleculesFrag);
    this.fingerprintPass = draw.pass(fingerprintFrag);
    this.moleculesPair = createPair(() => createTarget(draw.gl, 4, MOLECULES_SIZE, MOLECULES_SIZE, true));
    this.fingerprintPair = createPair(() => createTarget(draw.gl, 1, FINGERPRINT_SIZE, FINGERPRINT_SIZE, true));
    for (let i = 0; i < WARM_UP_STEPS; i++) this.stepMolecules();
    for (let i = 0; i < FINGERPRINT_WARM_UP_STEPS; i++) this.stepFingerprint();
  }

  /** RG: which way the molecules point, as a doubled angle whose length is how well they agree. BA: flow. */
  get molecules(): Target { return this.moleculesPair.latest; }

  /** Height of the fine stripes, from -1 to 1. */
  get fingerprint(): Target { return this.fingerprintPair.latest; }

  /** Runs at the same pace whatever the refresh rate. */
  advance(seconds: number): void {
    this.owed = Math.min(this.owed + seconds * STEPS_PER_SECOND, MOST_STEPS_PER_FRAME);
    for (; this.owed >= 0.999; this.owed--) {
      this.stepMolecules();
      this.stepFingerprint();
    }
  }

  private stepMolecules(): void {
    this.moleculesPair.advance((next, latest) =>
      this.draw.fill(this.moleculesPass, next, { uMolecules: latest }, { uStep: this.steps++ }));
  }

  private stepFingerprint(): void {
    this.fingerprintPair.advance((next, latest) =>
      this.draw.fill(this.fingerprintPass, next, { uMolecules: this.molecules, uFingerprint: latest }, { uStep: this.steps }));
  }
}
