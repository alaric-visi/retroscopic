import {
  HalfFloatType, LinearFilter, NearestFilter, RGFormat, UnsignedByteType, Vector2, WebGLMultisampleRenderTarget, WebGLRenderTarget,
  type ShaderMaterial, type ShaderMaterialParameters, type TextureDataType, type WebGLRenderer, type WebGLRenderTargetOptions,
} from 'three';
import { drawFullscreen } from './fullscreen';
import { GLOWING, material, type Uniforms } from './materials';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import hazeFrag from './shaders/haze.frag.glsl?raw';
import lampsFrag from './shaders/lamps.frag.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import shard from './shaders/shard.glsl?raw';
import { SHARD_GRID } from './shards';
import type { Stage } from './stage';

const BLOOM_LEVELS = 6;
const BLOOM_SPREAD = 0.72;
const HAZE_LEVEL = 2; // a quarter of the width and height: haze is soft anyway

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly scene: WebGLMultisampleRenderTarget;
  readonly haze: WebGLRenderTarget;
  readonly bloom: readonly WebGLRenderTarget[];
}

/** The passes: lamps → haze → scene → bloom → present. */
export class Pipeline {
  private readonly shrink = pass(bloomFrag, { uSource: { value: null }, uExtract: { value: 0 }, uGain: { value: 1 } });
  private readonly grow = pass(bloomFrag, { uSource: { value: null }, uExtract: { value: 0 }, uGain: { value: BLOOM_SPREAD } }, GLOWING);
  private readonly lamps: ShaderMaterial;
  private readonly lampGrid: WebGLRenderTarget;
  private readonly haze: ShaderMaterial;
  private readonly screen: ShaderMaterial;
  private readonly pageSize = new Vector2();
  private targets: Targets | null = null;

  constructor(private readonly renderer: WebGLRenderer, private readonly stage: Stage) {
    renderer.setClearColor(0x000000, 0);
    this.lamps = pass(`${shard}\n${lampsFrag}`, stage.uniforms);
    this.lampGrid = new WebGLRenderTarget(...SHARD_GRID, {
      type: this.precision, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false,
    });
    stage.uniforms.uLamps.value = this.lampGrid.texture;
    this.haze = pass(hazeFrag, { ...stage.uniforms, uFromScreen: { value: stage.fromScreen } });
    this.screen = pass(presentFrag, {
      uTime: stage.uniforms.uTime, uPageSize: { value: this.pageSize },
      uScene: { value: null }, uBloom: { value: null }, uHaze: { value: null },
    });
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
    if (this.targets?.scene.width === w && this.targets.scene.height === h) return;
    this.freeTargets();
    const type = this.precision;
    const reduced = (level: number): WebGLRenderTarget =>
      signalTarget(WebGLRenderTarget, Math.max(1, w >> level), Math.max(1, h >> level), { type, depthBuffer: false });
    this.targets = {
      scene: signalTarget(WebGLMultisampleRenderTarget, w, h, { type }),
      haze: reduced(HAZE_LEVEL),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => reduced(i + 1)),
    };
  }

  private get precision(): TextureDataType {
    return this.renderer.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType;
  }

  render(): void {
    if (!this.targets) return;
    drawFullscreen(this.renderer, this.lamps, this.lampGrid);
    drawFullscreen(this.renderer, this.haze, this.targets.haze);
    this.renderer.setRenderTarget(this.targets.scene);
    this.renderer.render(this.stage.scene, this.stage.camera);
    this.drawBloom(this.targets);
    this.present(this.targets);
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

  private present({ scene, haze, bloom }: Targets): void {
    this.renderer.getSize(this.pageSize);
    setUniforms(this.screen, { uScene: scene.texture, uBloom: bloom[0].texture, uHaze: haze.texture });
    drawFullscreen(this.renderer, this.screen, null);
  }

  private freeTargets(): void {
    if (!this.targets) return;
    const { scene, haze, bloom } = this.targets;
    for (const target of [scene, haze, ...bloom]) target.dispose();
    this.targets = null;
  }
}

const pass = (fragment: string, uniforms: Uniforms, options: ShaderMaterialParameters = {}): ShaderMaterial =>
  material(fullscreenVert, fragment, uniforms, { ...options, depthTest: false, depthWrite: false });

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
