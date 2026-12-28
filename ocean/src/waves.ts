import type { Draw } from './draw';
import { Pair, createTarget, type Program, type Target } from './gl';
import evolveFrag from './shaders/evolve.frag.glsl?raw';
import fourierFrag from './shaders/fourier.frag.glsl?raw';
import spectrumFrag from './shaders/spectrum.frag.glsl?raw';
import rippleFrag from './shaders/ripple.frag.glsl?raw';

// Both must match shaders/common.glsl.
const TABLE_SIZE = 256;
const TABLES = 3;
const ANISOTROPY = 4; // extra samples along the line of sight, so that flat, far water stays sharp

/**
 * Wind waves, from 61 units long down to a fiftieth of one. Each of the three tables is a square patch of sea
 * that repeats, and holds the sum of thousands of separate waves, added up by a Fourier transform.
 */
export class Waves {
  private readonly passes: Record<'evolve' | 'fourier' | 'ripple', Program>;
  private readonly spectrum: Target;
  private readonly moved: Pair;
  private readonly ripples: Pair;

  constructor(private readonly draw: Draw) {
    const { gl } = draw;
    const table = (wrap: GLenum, mipmaps = false): Target =>
      createTarget(gl, { channels: 4, w: TABLE_SIZE, h: TABLE_SIZE, layers: TABLES, wrap, mipmaps });
    this.passes = { evolve: draw.pass(evolveFrag), fourier: draw.pass(fourierFrag), ripple: draw.pass(rippleFrag) };
    this.spectrum = table(gl.CLAMP_TO_EDGE);
    this.moved = new Pair(() => table(gl.REPEAT));
    this.ripples = new Pair(() => this.sharpAtAnAngle(table(gl.REPEAT, true)));

    const spectrum = draw.pass(spectrumFrag);
    draw.fill(spectrum, this.spectrum, {});
    gl.deleteProgram(spectrum.handle); // the mix of waves never changes, only their timing
  }

  /** How far each point of the water is moved: x, height, z. */
  get movement(): Target { return this.moved.latest; }

  /** Slope in x and z, foam, and the slope squared. */
  get detail(): Target { return this.ripples.latest; }

  /** Works out the waves for the moment in the Frame block. `step` is the time since the last call, for the foam. */
  advance(step: number): void {
    const { draw, moved, ripples, passes } = this;
    moved.advance(next => draw.fill(passes.evolve, next, { uSpectrum: this.spectrum }));
    for (const upright of [0, 1]) {
      for (let span = 2; span <= TABLE_SIZE; span *= 2) {
        moved.advance((next, latest) => draw.fill(passes.fourier, next, { uSource: latest }, { uSpan: span, uUpright: upright }));
      }
    }
    ripples.advance((next, latest) => {
      draw.fill(passes.ripple, next, { uMovement: moved.latest, uBefore: latest }, { uStep: step });
      draw.shrinkCopies(next);
    });
  }

  private sharpAtAnAngle(target: Target): Target {
    const { gl } = this.draw;
    const extension = gl.getExtension('EXT_texture_filter_anisotropic');
    if (extension) {
      gl.bindTexture(target.kind, target.tex);
      gl.texParameterf(target.kind, extension.TEXTURE_MAX_ANISOTROPY_EXT, ANISOTROPY);
    }
    return target;
  }
}
