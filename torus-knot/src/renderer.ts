import { Draw } from './draw';
import {
  FRAME_BLOCK_BINDING, SmoothCanvas, createProgram, deleteTargets, lightTarget, sceneTarget, shadowTarget,
  type GL, type LightTarget, type Program, type SceneTarget, type Size,
} from './gl';
import { Mesh } from './mesh';
import { buildPieces, foldNumbers, knotLamps, type Finish, type Piece } from './scene';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import coreFrag from './shaders/core.frag.glsl?raw';
import foldLib from './shaders/fold.glsl?raw';
import gemFrag from './shaders/gem.frag.glsl?raw';
import hazeFrag from './shaders/haze.frag.glsl?raw';
import lightLib from './shaders/light.glsl?raw';
import moteFrag from './shaders/mote.frag.glsl?raw';
import moteVert from './shaders/mote.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import shadowFrag from './shaders/shadow.frag.glsl?raw';
import solidFrag from './shaders/solid.frag.glsl?raw';
import solidVert from './shaders/solid.vert.glsl?raw';
import { COUNTS } from './shared';
import { keyLight, placeMatrix, screenMatrix, shadowMatrix, type View } from './view';

const SHADOW_SIDE = 2048;
const SHADOW_REACH = 6.8; // from the middle to the outside of the outer ring
const HAZE_SHRINK = 4;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.8; // how much of each wider level reaches the one above
const MOTES = 1400;
const FRAME_BLOCK_FLOATS = 60 + COUNTS.KNOT_LIGHTS * 4;

/** Everything whose size follows the window. */
interface Canvases {
  readonly smooth: SmoothCanvas;
  readonly scene: SceneTarget;
  readonly haze: LightTarget;
  readonly bloom: readonly LightTarget[];
}

/** A piece once its model is on the graphics chip. The page's own copy is let go. */
interface Prop extends Omit<Piece, 'model'> {
  readonly mesh: Mesh;
}

type Pass = Finish | 'shadow' | 'mote' | 'haze' | 'bloom' | 'present';

export class Renderer {
  private readonly draw: Draw;
  private readonly props: readonly Prop[];
  private readonly passes: Readonly<Record<Pass, Program>>;
  private readonly shadow: ReturnType<typeof shadowTarget>;
  private canvases: Canvases | null = null;

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, FRAME_BLOCK_FLOATS * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW);
    gl.enable(gl.CULL_FACE);
    const draw = this.draw = new Draw(gl);
    this.props = buildPieces().map(({ model, ...piece }) => ({ ...piece, mesh: new Mesh(gl, model) }));
    this.shadow = shadowTarget(gl, SHADOW_SIDE);
    const looks = lightLib + foldLib;
    const shape = lightLib + solidVert;
    this.passes = {
      shadow: createProgram(gl, `#define SHADOW\n${solidVert}`, shadowFrag),
      solid: createProgram(gl, shape, looks + solidFrag),
      core: createProgram(gl, shape, looks + coreFrag),
      shell: createProgram(gl, shape, `#define BALL_SHAPED\n${looks}${coreFrag}`),
      gem: createProgram(gl, shape, looks + gemFrag),
      mote: createProgram(gl, lightLib + moteVert, moteFrag),
      haze: draw.pass(lightLib + hazeFrag),
      bloom: draw.pass(bloomFrag),
      present: draw.pass(presentFrag),
    };
  }

  /** `sceneScale` is the share of display resolution given to the scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const size = { w: Math.max(1, Math.round(width * sceneScale)), h: Math.max(1, Math.round(height * sceneScale)) };
    const now = this.canvases?.scene;
    if (now?.w === size.w && now.h === size.h) return;
    if (this.canvases) deleteCanvases(this.gl, this.canvases);
    this.canvases = createCanvases(this.gl, size);
  }

  /** `dot` is how many display pixels make one page pixel. */
  render(seconds: number, view: View, dot: number): void {
    const { canvases, draw, passes, shadow } = this;
    if (!canvases) return;
    const { smooth, scene, haze, bloom } = canvases;
    this.writeFrameBlock(seconds, view, scene.h);
    this.drawShadow(seconds);
    smooth.begin();
    this.drawScene(seconds);
    smooth.resolve(scene);
    draw.fill(passes.haze, haze, { uShadow: shadow.depth, uDepth: scene.depth });
    this.drawBloom(scene, bloom);
    draw.fill(passes.present, null, { uScene: scene.light, uHaze: haze.light, uBloom: bloom[0].light }, { uDot: dot });
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(seconds: number, view: View, height: number): void {
    const { gl } = this;
    const key = keyLight(seconds);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, new Float32Array([
      ...screenMatrix(view), ...shadowMatrix(key, SHADOW_REACH),
      ...view.eye, seconds,
      ...view.forward, height / 2 / Math.hypot(...view.up),
      ...view.right, 0,
      ...view.up, 0,
      ...key, 0,
      ...foldNumbers(seconds),
      ...knotLamps(seconds).flatMap(({ at, glow }) => [...at, glow]),
    ]));
  }

  private drawShadow(seconds: number): void {
    const { gl, shadow, passes, props } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb);
    gl.viewport(0, 0, shadow.w, shadow.h);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); // so that surfaces do not speckle themselves with shadow
    gl.polygonOffset(2, 4);
    for (const prop of props) if (prop.finish === 'solid') this.drawProp(prop, passes.shadow, seconds);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  private drawScene(seconds: number): void {
    const { gl, draw, passes, shadow, props } = this;
    for (const prop of props) this.drawProp(prop, passes[prop.finish], seconds);
    gl.depthMask(false);
    draw.added(() => draw.points(passes.mote, MOTES, { uShadow: shadow.depth }));
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
  }

  private drawProp({ mesh, size = 0, cut, place }: Prop, program: Program, seconds: number): void {
    const { gl, draw, shadow, passes } = this;
    const { axes, at } = place(seconds);
    draw.use(program, program === passes.shadow ? {} : { uShadow: shadow.depth }, { uSize: size }, mesh.corners);
    gl.uniformMatrix4fv(program.uniforms.uPlace, false, placeMatrix(axes, at));
    if (cut) {
      gl.uniform4fv(program.uniforms['uSlabs[0]'], cut.flat());
      gl.uniform1i(program.uniforms.uSlabCount, cut.length);
    }
    mesh.draw();
  }

  private drawBloom(scene: SceneTarget, levels: readonly LightTarget[]): void {
    const { draw, passes } = this;
    const blur = ({ light }: LightTarget, destination: LightTarget, extract: number, gain: number): void =>
      draw.fill(passes.bloom, destination, { uSource: light }, { uExtract: extract, uGain: gain });
    levels.forEach((level, i) => blur(i === 0 ? scene : levels[i - 1], level, i === 0 ? 1 : 0, 1));
    draw.added(() => {
      for (let i = levels.length - 1; i > 0; i--) blur(levels[i], levels[i - 1], 0, BLOOM_SPREAD);
    });
  }
}

const shrunk = ({ w, h }: Size, by: number): Size => ({ w: Math.max(1, Math.ceil(w / by)), h: Math.max(1, Math.ceil(h / by)) });

function createCanvases(gl: GL, size: Size): Canvases {
  return {
    smooth: new SmoothCanvas(gl, size),
    scene: sceneTarget(gl, size),
    haze: lightTarget(gl, shrunk(size, HAZE_SHRINK)),
    bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => lightTarget(gl, shrunk(size, 2 ** (i + 1)))),
  };
}

function deleteCanvases(gl: GL, { smooth, scene, haze, bloom }: Canvases): void {
  smooth.delete();
  deleteTargets(gl, scene, haze, ...bloom);
}
