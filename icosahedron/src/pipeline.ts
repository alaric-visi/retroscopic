import {
  CustomBlending, HalfFloatType, LinearFilter, Matrix4, OneFactor, RGFormat, UnsignedByteType, Vector2,
  WebGLMultisampleRenderTarget, WebGLRenderTarget, type ShaderMaterial, type WebGLRenderer, type WebGLRenderTargetOptions,
} from 'three';
import { drawFullscreen } from './fullscreen';
import { material, type Uniforms } from './materials';
import beamsFrag from './shaders/beams.frag.glsl?raw';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import type { Stage } from './stage';

const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.72;
const BEAMS_LEVEL = 2; // a quarter of the width and height: beams are soft anyway

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly scene: WebGLMultisampleRenderTarget;
  readonly beams: WebGLRenderTarget;
  readonly bloom: readonly WebGLRenderTarget[];
}

/** The passes: beams → scene → bloom → present. */
export class Pipeline {
  private readonly shrink = pass(bloomFrag, { uSource: { value: null }, uExtract: { value: 0 }, uGain: { value: 1 } });
  private readonly grow = pass(bloomFrag, { uSource: { value: null }, uExtract: { value: 0 }, uGain: { value: BLOOM_SPREAD } });
  private readonly screen = pass(presentFrag, {
    uScene: { value: null }, uBloom: { value: null }, uTime: { value: 0 }, uPageSize: { value: new Vector2() },
  });
  private readonly beams: ShaderMaterial;
  private readonly fromScreen = new Matrix4();
  private targets: Targets | null = null;

  constructor(private readonly renderer: WebGLRenderer, private readonly stage: Stage) {
    renderer.setClearColor(0x000000, 0);
    this.beams = pass(beamsFrag, { ...stage.uniforms, uFromScreen: { value: this.fromScreen }, uEye: { value: stage.camera.position } });
    Object.assign(this.grow, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, transparent: true });
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
    if (this.targets?.scene.width === w && this.targets.scene.height === h) return;
    this.freeTargets();
    const type = this.renderer.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType;
    const reduced = (level: number): WebGLRenderTarget =>
      signalTarget(WebGLRenderTarget, Math.max(1, w >> level), Math.max(1, h >> level), { type, depthBuffer: false });
    this.targets = {
      scene: signalTarget(WebGLMultisampleRenderTarget, w, h, { type }),
      beams: reduced(BEAMS_LEVEL),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => reduced(i + 1)),
    };
  }

  render(time: number): void {
    if (!this.targets) return;
    this.drawBeams(this.targets);
    this.drawScene(this.targets);
    this.drawBloom(this.targets);
    this.present(this.targets, time);
  }

  private drawScene({ scene, beams }: Targets): void {
    this.stage.uniforms.uBeams.value = beams.texture;
    this.renderer.setRenderTarget(scene);
    this.renderer.render(this.stage.scene, this.stage.camera);
  }

  private drawBeams({ beams }: Targets): void {
    const { matrixWorld, projectionMatrixInverse } = this.stage.camera;
    this.fromScreen.multiplyMatrices(matrixWorld, projectionMatrixInverse);
    drawFullscreen(this.renderer, this.beams, beams);
  }

  private drawBloom({ scene, bloom }: Targets): void {
    const { renderer, shrink, grow } = this;
    bloom.forEach((level, i) => {
      setUniforms(shrink, { uSource: (i === 0 ? scene : bloom[i - 1]).texture, uExtract: i === 0 ? 1 : 0 });
      drawFullscreen(renderer, shrink, level);
    });
    renderer.autoClear = false; // each step adds to what the way down left behind
    for (let i = bloom.length - 1; i > 0; i--) {
      setUniforms(grow, { uSource: bloom[i].texture });
      drawFullscreen(renderer, grow, bloom[i - 1]);
    }
    renderer.autoClear = true;
  }

  private present({ scene, bloom }: Targets, time: number): void {
    const { uPageSize } = this.screen.uniforms;
    this.renderer.getSize(uPageSize.value);
    setUniforms(this.screen, { uScene: scene.texture, uBloom: bloom[0].texture, uTime: time });
    drawFullscreen(this.renderer, this.screen, null);
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { scene, beams, bloom } = this.targets;
    for (const target of [scene, beams, ...bloom]) target.dispose();
    this.targets = null;
  }
}

const pass = (fragment: string, uniforms: Uniforms): ShaderMaterial =>
  material(fullscreenVert, fragment, uniforms, { depthTest: false, depthWrite: false });

function setUniforms({ uniforms }: ShaderMaterial, values: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(values)) uniforms[name].value = value;
}

/** Two channels: R = phosphor signal, G = glow. Half the memory of a normal colour target. */
function signalTarget<T extends WebGLRenderTarget>(
  Target: new (w: number, h: number, options: WebGLRenderTargetOptions) => T, w: number, h: number, options: WebGLRenderTargetOptions,
): T {
  const target = new Target(w, h, { format: RGFormat, magFilter: LinearFilter, minFilter: LinearFilter, generateMipmaps: false, ...options });
  target.texture.internalFormat = options.type === HalfFloatType ? 'RG16F' : 'RG8';
  return target;
}
