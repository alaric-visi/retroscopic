import beadFrag from './shaders/bead.frag.glsl?raw';
import beadVert from './shaders/bead.vert.glsl?raw';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import chordFrag from './shaders/chord.frag.glsl?raw';
import chordVert from './shaders/chord.vert.glsl?raw';
import detailLib from './shaders/detail.glsl?raw';
import dotFrag from './shaders/dot.frag.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import moteVert from './shaders/mote.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import railFrag from './shaders/rail.frag.glsl?raw';
import railVert from './shaders/rail.vert.glsl?raw';
import ribbonLib from './shaders/ribbon.glsl?raw';
import skinFrag from './shaders/skin.frag.glsl?raw';
import skinVert from './shaders/skin.vert.glsl?raw';
import starVert from './shaders/star.vert.glsl?raw';
import strandFrag from './shaders/strand.frag.glsl?raw';
import strandVert from './shaders/strand.vert.glsl?raw';

import { SHADER_CONSTANTS } from './constants';
import {
  FRAME_BLOCK_BINDING, createCopies, createProgram, createSmoothSurface, createTarget, deleteSmoothSurface, deleteTarget,
  resolveSurface, type Copies, type GL, type Program, type SmoothSurface, type Surface, type Target,
} from './gl';
import { CHORD_LAYOUT, POINTS, RAIL_LAYOUT, STRAND_LAYOUT, TORI, createHypersphere } from './hypersphere';
import { TURNS, zoomAt } from './motion';

const FOCAL = 0.2375; // share of the window's shorter side
const MOTES = 26_000;
const STARS = 2600;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.75; // how much of each wider level reaches the one above
const SURROUND_LEVEL = 3; // the level wide enough to say how crowded a place is

const { TRAIL_STEPS, CHORD_STEPS, RAIL_PERIODS, RAIL_POINTS, RAIL_SIDES, SKIN_STEPS, SKIN_ROWS } = SHADER_CONSTANTS;

/** Vertices in a strip two wide and `steps` long. */
const strip = (steps: number): number => 2 * (steps + 1);

const TURN_FLOATS = TURNS * 16;
const FRAME_BLOCK_FLOATS = TURN_FLOATS + 4;

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly smooth: SmoothSurface;
  readonly scene: Target;
  readonly bloom: readonly Target[];
}

export class Renderer {
  private readonly programs;
  private readonly strands: Copies;
  private readonly chords: Copies;
  private readonly rails: Copies;
  private readonly emptyVao: WebGLVertexArrayObject; // for shapes that are made up in the shaders
  private readonly frameBlock = new Float32Array(FRAME_BLOCK_FLOATS);
  private targets: Targets | null = null;

  constructor(private readonly gl: GL) {
    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, this.frameBlock.byteLength, gl.DYNAMIC_DRAW);

    this.programs = {
      rail: createProgram(gl, railVert, detailLib + railFrag),
      star: createProgram(gl, starVert, dotFrag),
      skin: createProgram(gl, skinVert, detailLib + skinFrag),
      chord: createProgram(gl, ribbonLib + chordVert, chordFrag),
      strand: createProgram(gl, ribbonLib + strandVert, strandFrag),
      mote: createProgram(gl, moteVert, dotFrag),
      bead: createProgram(gl, beadVert, detailLib + beadFrag),
      bloom: createProgram(gl, fullscreenVert, bloomFrag),
      present: createProgram(gl, fullscreenVert, presentFrag),
    };

    gl.useProgram(this.programs.skin.handle);
    gl.uniform1fv(this.programs.skin.uniforms['uTori[0]'], TORI);

    const { strands, chords, rails } = createHypersphere();
    this.strands = createCopies(gl, strands, STRAND_LAYOUT);
    this.chords = createCopies(gl, chords, CHORD_LAYOUT);
    this.rails = createCopies(gl, rails, RAIL_LAYOUT, RAIL_SIDES);
    this.emptyVao = gl.createVertexArray();
  }

  /** `sceneScale` is the share of display resolution given to the scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const w = Math.max(1, Math.round(width * sceneScale));
    const h = Math.max(1, Math.round(height * sceneScale));
    if (this.targets?.scene.w === w && this.targets.scene.h === h) return;
    this.freeTargets();
    const { gl } = this;
    this.targets = {
      smooth: createSmoothSurface(gl, w, h),
      scene: createTarget(gl, w, h),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) =>
        createTarget(gl, Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))),
    };
  }

  /** `turns` comes from Motion. `detail`, from 0 to 1, thins out the finest parts. */
  render(seconds: number, turns: Float32Array, detail: number): void {
    if (!this.targets) return;
    const { smooth, scene, bloom } = this.targets;
    this.writeFrameBlock(seconds, turns, scene);
    this.drawScene(smooth, detail);
    resolveSurface(this.gl, smooth, scene);
    this.drawBloom(scene, bloom);
    this.present(scene, bloom);
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(seconds: number, turns: Float32Array, { w, h }: Surface): void {
    this.frameBlock.set(turns);
    this.frameBlock.set([w, h, Math.min(w, h) * FOCAL * zoomAt(seconds), seconds], TURN_FLOATS);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, this.frameBlock);
  }

  // ---- passes ---------------------------------------------------------------

  /** Solid rails first, so that they hide what is behind them. Everything after adds its light on top. */
  private drawScene(surface: SmoothSurface, detail: number): void {
    const { gl, programs, strands, chords, rails } = this;
    const { TRIANGLE_STRIP, POINTS: DOTS } = gl;
    this.drawInto(surface);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
    gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.enable(gl.DEPTH_TEST);
    this.draw(programs.rail, TRIANGLE_STRIP, strip(RAIL_PERIODS * (RAIL_POINTS - 1)), rails.count, rails.vao);

    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // opaque where a shader says so, otherwise light on light
    this.draw(programs.star, DOTS, STARS);
    this.draw(programs.skin, TRIANGLE_STRIP, strip(SKIN_STEPS), TORI.length * SKIN_ROWS);
    this.draw(programs.chord, TRIANGLE_STRIP, strip(CHORD_STEPS), chords.count, chords.vao);
    const companions = Math.round((strands.count - POINTS) * detail);
    this.draw(programs.strand, TRIANGLE_STRIP, strip(TRAIL_STEPS), POINTS + companions, strands.vao);
    this.draw(programs.mote, DOTS, Math.round(MOTES * detail));
    this.draw(programs.bead, TRIANGLE_STRIP, 4, POINTS, strands.vao);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
  }

  private drawBloom(scene: Target, levels: readonly Target[]): void {
    const { gl, programs: { bloom } } = this;
    const blur = (source: Target, destination: Target, gain: number): void => {
      gl.useProgram(bloom.handle);
      gl.uniform1f(bloom.uniforms.uGain, gain);
      this.fullscreen(bloom, destination, { uSource: source });
    };
    levels.forEach((level, i) => blur(i === 0 ? scene : levels[i - 1], level, 1));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = levels.length - 1; i > 0; i--) blur(levels[i], levels[i - 1], BLOOM_SPREAD);
    gl.disable(gl.BLEND);
  }

  private present(scene: Target, bloom: readonly Target[]): void {
    const { gl, programs: { present } } = this;
    gl.useProgram(present.handle);
    gl.uniform2f(present.uniforms.uPageSize, window.innerWidth, window.innerHeight);
    this.fullscreen(present, null, { uScene: scene, uGlow: bloom[0], uSurround: bloom[SURROUND_LEVEL] });
  }

  // ---- drawing helpers --------------------------------------------------------

  /** Aims at a surface, or at the canvas when that is null. */
  private drawInto(surface: Surface | null): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, surface?.fb ?? null);
    gl.viewport(0, 0, surface?.w ?? gl.canvas.width, surface?.h ?? gl.canvas.height);
  }

  private draw(program: Program, shape: GLenum, vertices: number, copies = 1, vao = this.emptyVao): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(shape, 0, vertices, copies);
  }

  private fullscreen(program: Program, destination: Target | null, textures: Record<string, Target>): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    Object.entries(textures).forEach(([name, { tex }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(program.uniforms[name], unit);
    });
    this.drawInto(destination);
    this.draw(program, gl.TRIANGLES, 3);
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { smooth, scene, bloom } = this.targets;
    deleteSmoothSurface(this.gl, smooth);
    for (const target of [scene, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}
