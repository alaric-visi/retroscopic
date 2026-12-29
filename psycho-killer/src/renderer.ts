import arrowVert from './shaders/arrow.vert.glsl?raw';
import ballLib from './shaders/ball.glsl?raw';
import beadVert from './shaders/bead.vert.glsl?raw';
import bezelVert from './shaders/bezel.vert.glsl?raw';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import bulbFrag from './shaders/bulb.frag.glsl?raw';
import bulbVert from './shaders/bulb.vert.glsl?raw';
import cableVert from './shaders/cable.vert.glsl?raw';
import chartFrag from './shaders/chart.frag.glsl?raw';
import chartVert from './shaders/chart.vert.glsl?raw';
import coilVert from './shaders/coil.vert.glsl?raw';
import cupVert from './shaders/cup.vert.glsl?raw';
import domeFrag from './shaders/dome.frag.glsl?raw';
import domeVert from './shaders/dome.vert.glsl?raw';
import echoVert from './shaders/echo.vert.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import glyphFrag from './shaders/glyph.frag.glsl?raw';
import glyphVert from './shaders/glyph.vert.glsl?raw';
import hubVert from './shaders/hub.vert.glsl?raw';
import lightFrag from './shaders/light.frag.glsl?raw';
import moteFrag from './shaders/mote.frag.glsl?raw';
import moteVert from './shaders/mote.vert.glsl?raw';
import needleVert from './shaders/needle.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import rodVert from './shaders/rod.vert.glsl?raw';
import ruleLib from './shaders/rule.glsl?raw';
import satelliteVert from './shaders/satellite.vert.glsl?raw';
import sheetFrag from './shaders/sheet.frag.glsl?raw';
import sheetVert from './shaders/sheet.vert.glsl?raw';
import solidFrag from './shaders/solid.frag.glsl?raw';
import solidLib from './shaders/solid.glsl?raw';
import sparkVert from './shaders/spark.vert.glsl?raw';
import spokeLib from './shaders/spoke.glsl?raw';
import studVert from './shaders/stud.vert.glsl?raw';
import trailFrag from './shaders/trail.frag.glsl?raw';
import turnedLib from './shaders/turned.glsl?raw';
import warpLib from './shaders/warp.glsl?raw';

import { EYE_DISTANCE, driftingCamera, type Camera } from './camera';
import { COUNTS } from './counts';
import {
  FRAME_BLOCK_BINDING, createLetterTexture, createProgram, createSceneBuffer, createTarget, deleteSceneBuffer,
  deleteTarget, meshPart, proceduralPart, signalFormat, streamedPart,
  type GL, type Part, type Picture, type Program, type SceneBuffer, type SignalFormat, type Target,
} from './gl';
import { MOST_GLYPHS, writeLabels } from './labels';
import { ATLAS_COLUMNS, ATLAS_ROWS, GLYPH_LAYOUT, Lettering, drawAtlas } from './lettering';
import { ARROW, BEZEL, CUP, HUB, ROD, ballMesh, sheetMesh, strandMesh, turnedMesh } from './meshes';
import { AXIS_LENGTH, axesAt } from './phases';
import { bowOf, type Show } from './show';
import type { Stage } from './stage';
import { scale } from './vector';

const BLOOM_LEVELS = 5;
const BLOOM_SPREAD = 0.72; // how much of each wider level reaches the one above
const TRAIL_DECAY_PER_FRAME = 0.9; // at 60 fps
const {
  WORDS, DIMENSIONS, CLUSTERS, LINKS, ECHOES, BURSTS, SPARKS, AXES, STUDS, SATELLITES, NEEDLES, MOTES, ECHO_SEGMENTS,
  GLYPH_SLICES,
} = COUNTS;
const NODES = WORDS * DIMENSIONS;
const FRAME_BLOCK_FLOATS =
  16 + 4 * (4 + 4 * WORDS + NODES + CLUSTERS + 2 * LINKS + AXES + WORDS * ECHOES + BURSTS);

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly multisampled: SceneBuffer;
  readonly scene: Target;
  readonly bloom: readonly Target[];
  trail: Target;
  previousTrail: Target;
}

export class Renderer {
  private readonly format: SignalFormat;
  private readonly letters = new Lettering(MOST_GLYPHS);
  private readonly letterTexture: Picture;
  private readonly glyphs: Program;
  private readonly solids: readonly Part[];
  private readonly lights: readonly Part[]; // drawn after the solids and added to them
  private readonly passes: Record<'trail' | 'bloom' | 'present', Program>;
  private readonly fullscreenVao: WebGLVertexArrayObject;
  private readonly frameBlock = new Float32Array(FRAME_BLOCK_FLOATS);
  private targets: Targets | null = null;

  constructor(private readonly gl: GL) {
    this.format = signalFormat(gl);
    this.letterTexture = createLetterTexture(gl, drawAtlas());
    this.glyphs = createProgram(gl, glyphVert, glyphFrag);
    this.solids = solidParts(gl);
    this.lights = [
      ...lightParts(gl),
      streamedPart(gl, this.glyphs, GLYPH_SLICES * 6, this.letters, GLYPH_LAYOUT),
    ];
    this.passes = {
      trail: createProgram(gl, fullscreenVert, trailFrag),
      bloom: createProgram(gl, fullscreenVert, bloomFrag),
      present: createProgram(gl, fullscreenVert, presentFrag),
    };
    this.fullscreenVao = gl.createVertexArray();

    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_BLOCK_BINDING, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, this.frameBlock.byteLength, gl.DYNAMIC_DRAW);
  }

  /** `sceneScale` is the share of display resolution given to the 3D scene. */
  resize(width: number, height: number, sceneScale: number): void {
    const w = Math.max(1, Math.round(width * sceneScale));
    const h = Math.max(1, Math.round(height * sceneScale));
    if (this.targets?.scene.w === w && this.targets.scene.h === h) return;
    this.freeTargets();
    const { gl, format } = this;
    const reduced = (level: number): Target =>
      createTarget(gl, format, Math.max(1, w >> level), Math.max(1, h >> level));
    this.targets = {
      multisampled: createSceneBuffer(gl, format, w, h),
      scene: createTarget(gl, format, w, h),
      trail: reduced(1),
      previousTrail: reduced(1),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => reduced(i + 1)),
    };
  }

  /** `step` is the time since the last frame, in seconds. */
  render(show: Show, stage: Stage, step: number): void {
    if (!this.targets) return;
    const camera = driftingCamera(show.seconds, show.tilt, stage);
    this.writeFrameBlock(show, camera, stage, this.targets.scene);
    writeLabels(this.letters, show, camera, stage);
    this.drawScene(this.targets);
    this.drawTrail(this.targets, step);
    this.drawBloom(this.targets);
    this.present(this.targets);
  }

  /** The order here must match the Frame block in shaders/common.glsl. */
  private writeFrameBlock(show: Show, camera: Camera, stage: Stage, { h }: Target): void {
    const { words, links } = show;
    const pixelsPerUnit = (EYE_DISTANCE / stage.halfHeight) * (h / 2);
    this.frameBlock.set([
      ...camera.viewProjection,
      ...camera.eye, show.seconds,
      stage.halfWidth, stage.halfHeight, pixelsPerUnit, show.clock,
      ...show.weights,
      show.echoAge, 0, 0, 0,
      ...words.flatMap(word => [...word.centre, word.size]),
      ...words.flatMap(word => [...word.right, word.radius]),
      ...words.flatMap(word => [...word.up, word.brightness]),
      ...words.flatMap(word => [...word.resultant(), 0]),
      ...words.flatMap(word => word.tips.flatMap((tip, i) => [...tip, word.values[i]])),
      ...show.clusters.flatMap(({ centre, radius }) => [...centre, radius]),
      ...links.flatMap(({ from, strength }) => [...from, strength]),
      ...links.flatMap(link => [...link.to, bowOf(link)]),
      ...axesAt(show.clock).flatMap(direction => [...scale(direction, AXIS_LENGTH * show.weights[1]), 0]),
      ...show.echoes.flat().flatMap(({ centre, radius }) => [...centre, radius]),
      ...show.bursts.flatMap(({ at, age, seed }) => [...at, age, seed]),
    ]);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, this.frameBlock);
  }

  // ---- passes ---------------------------------------------------------------

  private drawScene({ multisampled, scene }: Targets): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, multisampled.fb);
    gl.viewport(0, 0, scene.w, scene.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    this.drawParts(this.solids);
    this.bindPictures(this.glyphs, { uLetters: this.letterTexture });
    gl.uniform2f(this.glyphs.uniforms.uAtlas, ATLAS_COLUMNS, ATLAS_ROWS);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.drawParts(this.lights);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fb);
    gl.blitFramebuffer(0, 0, scene.w, scene.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // Lets tile-based GPUs skip writing the multisampled data out to memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }

  private drawTrail(targets: Targets, step: number): void {
    const { trail } = this.passes;
    [targets.trail, targets.previousTrail] = [targets.previousTrail, targets.trail];
    this.gl.useProgram(trail.handle);
    this.gl.uniform1f(trail.uniforms.uDecay, Math.pow(TRAIL_DECAY_PER_FRAME, step * 60));
    this.fullscreen(trail, targets.trail, { uScene: targets.scene, uPrevious: targets.previousTrail });
  }

  private drawBloom({ scene, bloom: levels }: Targets): void {
    const { gl, passes: { bloom } } = this;
    const blur = (source: Target, destination: Target, extract: number, gain: number): void => {
      gl.useProgram(bloom.handle);
      gl.uniform1f(bloom.uniforms.uExtract, extract);
      gl.uniform1f(bloom.uniforms.uGain, gain);
      this.fullscreen(bloom, destination, { uSource: source });
    };
    levels.forEach((level, i) => blur(i === 0 ? scene : levels[i - 1], level, i === 0 ? 1 : 0, 1));
    gl.enable(gl.BLEND);
    for (let i = levels.length - 1; i > 0; i--) blur(levels[i], levels[i - 1], 0, BLOOM_SPREAD);
    gl.disable(gl.BLEND);
  }

  private present({ scene, trail, bloom }: Targets): void {
    const { present } = this.passes;
    this.gl.useProgram(present.handle);
    this.gl.uniform2f(present.uniforms.uPageSize, window.innerWidth, window.innerHeight);
    this.fullscreen(present, null, { uScene: scene, uTrail: trail, uBloom: bloom[0] });
  }

  // ---- drawing helpers --------------------------------------------------------

  private drawParts(parts: readonly Part[]): void {
    for (const { program, draw } of parts) {
      this.gl.useProgram(program.handle);
      draw();
    }
  }

  /** Makes `program` current and gives it its pictures, by the names they have in the shader. */
  private bindPictures(program: Program, pictures: Record<string, Picture>): void {
    const { gl } = this;
    gl.useProgram(program.handle);
    Object.entries(pictures).forEach(([name, { tex }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(program.uniforms[name], unit);
    });
  }

  /** Runs a program over every pixel of `destination`, or of the canvas when that is null. */
  private fullscreen(program: Program, destination: Target | null, pictures: Record<string, Picture>): void {
    const { gl } = this;
    this.bindPictures(program, pictures);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.fb ?? null);
    gl.viewport(0, 0, destination?.w ?? gl.canvas.width, destination?.h ?? gl.canvas.height);
    gl.bindVertexArray(this.fullscreenVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { multisampled, scene, trail, previousTrail, bloom } = this.targets;
    deleteSceneBuffer(this.gl, multisampled);
    for (const target of [scene, trail, previousTrail, ...bloom]) deleteTarget(this.gl, target);
    this.targets = null;
  }
}

function solidParts(gl: GL): Part[] {
  const solid = (vertexSrc: string): Program => createProgram(gl, solidLib + vertexSrc, solidFrag);
  return [
    meshPart(gl, solid(turnedLib + bezelVert), turnedMesh(192, BEZEL), WORDS * 2),
    meshPart(gl, solid(turnedLib + hubVert), turnedMesh(48, HUB), WORDS),
    meshPart(gl, solid(turnedLib + spokeLib + rodVert), turnedMesh(10, ROD), NODES),
    meshPart(gl, solid(turnedLib + spokeLib + cupVert), turnedMesh(20, CUP), NODES),
    meshPart(gl, solid(turnedLib + arrowVert), turnedMesh(16, ARROW), WORDS + AXES),
    meshPart(gl, solid(spokeLib + coilVert), strandMesh(150, 5, 1), NODES),
    meshPart(gl, solid(cableVert), strandMesh(160, 6, 5), LINKS),
    meshPart(gl, solid(ballLib + studVert), ballMesh(6, 10), WORDS * STUDS),
    meshPart(gl, solid(ballLib + spokeLib + satelliteVert), ballMesh(5, 8), NODES * SATELLITES),
    meshPart(gl, solid(ballLib + beadVert), ballMesh(8, 12), WORDS * ECHOES),
    meshPart(gl, createProgram(gl, spokeLib + bulbVert, ruleLib + bulbFrag), ballMesh(20, 28), NODES),
    proceduralPart(gl, createProgram(gl, chartVert, ruleLib + chartFrag), gl.TRIANGLE_STRIP, 4, WORDS),
  ];
}

function lightParts(gl: GL): Part[] {
  const strip = gl.TRIANGLE_STRIP;
  return [
    meshPart(gl, createProgram(gl, warpLib + sheetVert, ruleLib + warpLib + sheetFrag), sheetMesh(120, 180), 1),
    proceduralPart(gl, createProgram(gl, needleVert, lightFrag), strip, 4, NEEDLES),
    proceduralPart(gl, createProgram(gl, echoVert, lightFrag), strip, (ECHO_SEGMENTS + 1) * 2, WORDS * ECHOES),
    proceduralPart(gl, createProgram(gl, moteVert, moteFrag), gl.POINTS, MOTES),
    meshPart(gl, createProgram(gl, domeVert, ruleLib + domeFrag), ballMesh(40, 64), CLUSTERS),
    proceduralPart(gl, createProgram(gl, sparkVert, lightFrag), strip, 4, BURSTS * SPARKS),
  ];
}
