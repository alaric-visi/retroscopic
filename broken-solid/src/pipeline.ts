import {
  CustomBlending, DepthTexture, HalfFloatType, LinearFilter, OneFactor, RedFormat, RGFormat, UnsignedByteType,
  UnsignedShortType, Vector2, WebGLMultisampleRenderTarget, WebGLRenderTarget, type ShaderMaterial, type Texture,
  type WebGLRenderer, type WebGLRenderTargetOptions,
} from 'three';
import { drawFullscreen } from './fullscreen';
import { material } from './materials';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import trailFrag from './shaders/trail.frag.glsl?raw';
import type { Stage } from './stage';

const SHADOW_SIZE = 2048;
const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.72;
const TRAIL_DECAY_PER_FRAME = 0.86; // at 60 fps

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly scene: WebGLMultisampleRenderTarget;
  readonly bloom: readonly WebGLRenderTarget[];
  trail: WebGLRenderTarget;
  previousTrail: WebGLRenderTarget;
}

/** The passes: shadow → scene → trail → bloom → present. */
export class Pipeline {
  private readonly shadow: WebGLRenderTarget;
  private readonly trail = pass(trailFrag, { uScene: null, uPrevious: null, uDecay: 0 });
  private readonly shrink = pass(bloomFrag, { uSource: null, uExtract: 0, uGain: 1 });
  private readonly grow = pass(bloomFrag, { uSource: null, uExtract: 0, uGain: BLOOM_SPREAD });
  private readonly screen = pass(presentFrag, {
    uScene: null, uTrail: null, uBloom: null, uTime: 0, uPageSize: new Vector2(),
  });
  private targets: Targets | null = null;

  constructor(private readonly renderer: WebGLRenderer) {
    renderer.setClearColor(0x000000, 0);
    this.shadow = createShadowTarget(renderer);
    Object.assign(this.grow, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, transparent: true });
  }

  get shadowMap(): Texture {
    return this.shadow.depthTexture;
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
      trail: reduced(1),
      previousTrail: reduced(1),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => reduced(i + 1)),
    };
  }

  render(stage: Stage, time: number, dt: number): void {
    if (!this.targets) return;
    this.drawShadow(stage);
    this.drawScene(stage, this.targets);
    this.drawTrail(this.targets, dt);
    this.drawBloom(this.targets);
    this.present(this.targets, time);
  }

  private drawShadow(stage: Stage): void {
    stage.withShadowCasters(() => {
      this.renderer.setRenderTarget(this.shadow);
      this.renderer.render(stage.scene, stage.keyLight);
    });
  }

  private drawScene(stage: Stage, { scene }: Targets): void {
    this.renderer.setRenderTarget(scene);
    this.renderer.render(stage.scene, stage.camera);
  }

  private drawTrail(targets: Targets, dt: number): void {
    [targets.trail, targets.previousTrail] = [targets.previousTrail, targets.trail];
    setUniforms(this.trail, {
      uScene: targets.scene.texture, uPrevious: targets.previousTrail.texture, uDecay: TRAIL_DECAY_PER_FRAME ** (dt * 60),
    });
    drawFullscreen(this.renderer, this.trail, targets.trail);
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

  private present({ scene, trail, bloom }: Targets, time: number): void {
    const { uPageSize } = this.screen.uniforms;
    this.renderer.getSize(uPageSize.value);
    setUniforms(this.screen, { uScene: scene.texture, uTrail: trail.texture, uBloom: bloom[0].texture, uTime: time });
    drawFullscreen(this.renderer, this.screen, null);
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { scene, trail, previousTrail, bloom } = this.targets;
    for (const target of [scene, trail, previousTrail, ...bloom]) target.dispose();
    this.targets = null;
  }
}

function pass(fragment: string, values: Record<string, unknown>): ShaderMaterial {
  const uniforms = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }]));
  return material(fullscreenVert, fragment, uniforms, { depthTest: false, depthWrite: false });
}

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

/** A depth-only target the GPU can compare against in hardware, which gives soft edges for free. */
function createShadowTarget(renderer: WebGLRenderer): WebGLRenderTarget {
  const target = new WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { format: RedFormat, generateMipmaps: false });
  target.texture.internalFormat = 'R8';
  target.depthTexture = new DepthTexture(SHADOW_SIZE, SHADOW_SIZE, UnsignedShortType);
  target.depthTexture.magFilter = target.depthTexture.minFilter = LinearFilter;
  renderer.setRenderTarget(target); // creates the texture, so its compare mode can be set
  renderer.clear();

  // three r128 has no setting for hardware comparison, so reach through to WebGL.
  const gl = renderer.getContext() as WebGL2RenderingContext;
  renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(target.depthTexture).__webglTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  renderer.state.unbindTexture();
  return target;
}
