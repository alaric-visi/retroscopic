import {
  CustomBlending, DepthTexture, HalfFloatType, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, NearestFilter, OneFactor,
  RGFormat, RGBAFormat, RedFormat, RepeatWrapping, UnsignedByteType, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget,
  type PerspectiveCamera, type PixelFormat, type RenderTargetOptions, type Scene, type ShaderMaterial, type WebGLRenderer,
} from 'three';
import { drawFullscreen } from './fullscreen';
import { material, world } from './materials';
import bloomFrag from './shaders/bloom.frag.glsl?raw';
import fullscreenVert from './shaders/fullscreen.vert.glsl?raw';
import noiseFrag from './shaders/noise.frag.glsl?raw';
import presentFrag from './shaders/present.frag.glsl?raw';
import shaftsFrag from './shaders/shafts.frag.glsl?raw';
import skyFrag from './shaders/sky.frag.glsl?raw';
import { SUN_DIRECTION } from './shared';

const NOISE_SIZE = 512;
const SKY_WIDTH = 4096, SKY_HEIGHT = 640;
const SKY_STRIPS = 256; // the sky is repainted one strip a frame, so clouds drift at almost no cost
const SHADOW_SIZE = 2048;
const SHADOW_REACH = 3.1; // metres either side of the unicorn
const BLOOM_LEVELS = 5;
const SMOOTHING_SAMPLES = 4;

/** What to draw in each pass. */
export interface Scenes {
  readonly scene: Scene;
  readonly shadows: Scene;
  readonly mirror: Scene;
}

/** Everything whose size depends on the window. Rebuilt as a unit. */
interface Targets {
  readonly scene: WebGLRenderTarget;
  readonly mirror: WebGLRenderTarget;
  readonly shafts: WebGLRenderTarget;
  readonly bloom: readonly WebGLRenderTarget[];
}

/** The passes: sky strip → shadows → reflection → scene → bloom → shafts → scope. */
export class Pipeline {
  private readonly paintSky = pass(skyFrag);
  private readonly shrink = pass(bloomFrag, { uSource: null, uExtract: 0, uGain: 1 });
  private readonly grow = pass(bloomFrag, { uSource: null, uExtract: 0, uGain: 0.8 });
  private readonly smear = pass(shaftsFrag, { uBright: null, uSunOnScreen: new Vector3() });
  private readonly screen = pass(presentFrag, {
    uScene: null, uBloom: null, uShafts: null, uIris: 1, uFlicker: 1, uPageSize: new Vector2(),
  });
  private readonly noise = target(NOISE_SIZE, NOISE_SIZE, RGBAFormat, { type: UnsignedByteType, ...REPEATING });
  private readonly sky = target(SKY_WIDTH, SKY_HEIGHT, RedFormat, { ...REPEATING });
  private readonly shadow = shadowTarget();
  private targets: Targets | null = null;
  private strip = 0;

  constructor(private readonly renderer: WebGLRenderer, reducedMotion: boolean) {
    renderer.setClearColor(0x000000, 0);
    renderer.info.autoReset = false;
    Object.assign(this.grow, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, transparent: true });
    this.screen.uniforms.uFlicker.value = reducedMotion ? 0 : 1;

    drawFullscreen(renderer, pass(noiseFrag), this.noise);
    world.uNoise.value = this.noise.texture;
    this.sky.texture.generateMipmaps = false;
    for (let i = 0; i < SKY_STRIPS; i++) this.paintSkyStrip();
    world.uSky.value = this.sky.texture;
    world.uShadow.value = this.shadow.depthTexture;
    world.uShadowMatrix.value = sunMatrix.toTexture;
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
    if (this.targets?.scene.width === w && this.targets.scene.height === h) return;
    this.freeTargets();
    const reduced = (level: number, options: RenderTargetOptions = {}): WebGLRenderTarget =>
      target(Math.max(1, w >> level), Math.max(1, h >> level), RGFormat, options);
    this.targets = {
      scene: target(w, h, RGFormat, { samples: SMOOTHING_SAMPLES, depthBuffer: true }),
      mirror: reduced(1, { depthBuffer: true }),
      shafts: target(Math.max(1, w >> 2), Math.max(1, h >> 2), RedFormat),
      bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) => reduced(i + 1)),
    };
    world.uMirror.value = this.targets.mirror.texture;
    world.uSceneSize.value = [w, h];
  }

  render(scenes: Scenes, camera: PerspectiveCamera): void {
    if (!this.targets) return;
    const { renderer } = this, { scene, mirror } = this.targets;
    renderer.info.reset();
    this.paintSkyStrip();
    renderer.setRenderTarget(this.shadow);
    renderer.render(scenes.shadows, camera);
    renderer.setRenderTarget(mirror);
    renderer.render(scenes.mirror, camera);
    renderer.setRenderTarget(scene);
    renderer.render(scenes.scene, camera);
    this.drawBloom(this.targets);
    this.drawShafts(this.targets, camera);
    this.present(this.targets);
  }

  private paintSkyStrip(): void {
    const width = SKY_WIDTH / SKY_STRIPS, { sky } = this;
    sky.scissorTest = true;
    sky.scissor.set(this.strip * width, 0, width, SKY_HEIGHT);
    this.strip = (this.strip + 1) % SKY_STRIPS;
    sky.texture.generateMipmaps = this.strip === 0; // blurred copies, for reflections
    this.renderer.autoClear = false;
    drawFullscreen(this.renderer, this.paintSky, sky);
    this.renderer.autoClear = true;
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

  private drawShafts({ bloom, shafts }: Targets, camera: PerspectiveCamera): void {
    const ahead = camera.getWorldDirection(_v).dot(SUN_DIRECTION);
    const at = _v.copy(SUN_DIRECTION).multiplyScalar(1000).add(camera.position).project(camera);
    const strength = Math.max(0, ahead - 0.6) * 0.45;
    this.smear.uniforms.uSunOnScreen.value.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, strength);
    setUniforms(this.smear, { uBright: bloom[1].texture });
    drawFullscreen(this.renderer, this.smear, shafts);
  }

  private present({ scene, bloom, shafts }: Targets): void {
    const { screen, renderer } = this;
    renderer.getSize(screen.uniforms.uPageSize.value);
    setUniforms(screen, { uScene: scene.texture, uBloom: bloom[0].texture, uShafts: shafts.texture });
    drawFullscreen(renderer, screen, null);
  }

  set iris(value: number) { this.screen.uniforms.uIris.value = value; }

  private freeTargets(): void {
    if (!this.targets) return;
    const { scene, mirror, shafts, bloom } = this.targets;
    for (const each of [scene, mirror, shafts, ...bloom]) each.dispose();
    this.targets = null;
  }
}

const _v = new Vector3();

/** The sun sees the unicorn flat-on, through a box that moves with nothing. */
export const sunMatrix = (() => {
  const from = SUN_DIRECTION.clone().multiplyScalar(30).add(new Vector3(0, 1.3, 0.25));
  const view = new Matrix4().lookAt(from, new Vector3(0, 1.3, 0.25), new Vector3(0, 1, 0)).setPosition(from).invert();
  const toClip = new Matrix4().makeOrthographic(-SHADOW_REACH, SHADOW_REACH, SHADOW_REACH, -SHADOW_REACH, 4, 64).multiply(view);
  const half = new Matrix4().makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5);
  return { toClip, toTexture: half.multiply(toClip) };
})();

const REPEATING = {
  wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter,
} satisfies RenderTargetOptions;

/** Half-precision by default, with only as many channels as needed: light alone, or light and heat. */
function target(width: number, height: number, format: PixelFormat, options: RenderTargetOptions = {}): WebGLRenderTarget {
  return new WebGLRenderTarget(width, height, {
    format, type: HalfFloatType, magFilter: LinearFilter, minFilter: LinearFilter, generateMipmaps: false, depthBuffer: false, ...options,
  });
}

function shadowTarget(): WebGLRenderTarget {
  const depthTexture = new DepthTexture(SHADOW_SIZE, SHADOW_SIZE, UnsignedIntType);
  depthTexture.compareFunction = LessEqualCompare;
  depthTexture.magFilter = depthTexture.minFilter = LinearFilter;
  return target(SHADOW_SIZE, SHADOW_SIZE, RedFormat, { type: UnsignedByteType, magFilter: NearestFilter, minFilter: NearestFilter, depthBuffer: true, depthTexture });
}

function pass(fragment: string, values: Record<string, unknown> = {}): ShaderMaterial {
  const uniforms = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }]));
  return material(fullscreenVert, fragment, uniforms, { depthTest: false, depthWrite: false });
}

function setUniforms({ uniforms }: ShaderMaterial, values: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(values)) uniforms[name].value = value;
}
