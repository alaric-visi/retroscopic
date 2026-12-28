import {
  BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, Group, Mesh, Object3D, OneFactor, PerspectiveCamera,
  Points, Scene, type ShaderMaterial, type ShaderMaterialParameters, type Texture, type WebGLRenderer,
} from 'three';
import { bakeScales, bakeWing } from './bake';
import { buildBody } from './body';
import { lit, material, type Uniforms } from './materials';
import { cordGeometry, flakeGeometry, hairGeometry, quillGeometry, sheetGeometry, veinGeometry, wingHairs } from './parts';
import { seededRandom, type Random } from './random';
import ballFrag from './shaders/ball.frag.glsl?raw';
import ballVert from './shaders/ball.vert.glsl?raw';
import cordFrag from './shaders/cord.frag.glsl?raw';
import cordVert from './shaders/cord.vert.glsl?raw';
import dustFrag from './shaders/dust.frag.glsl?raw';
import dustVert from './shaders/dust.vert.glsl?raw';
import flakeFrag from './shaders/flake.frag.glsl?raw';
import flakeVert from './shaders/flake.vert.glsl?raw';
import hairFrag from './shaders/hair.frag.glsl?raw';
import hairVert from './shaders/hair.vert.glsl?raw';
import quillFrag from './shaders/quill.frag.glsl?raw';
import quillVert from './shaders/quill.vert.glsl?raw';
import wingFrag from './shaders/wing.frag.glsl?raw';
import wingVert from './shaders/wing.vert.glsl?raw';
import { wingPanels } from './wing-shape';
import { FOREWING, HINDWING, type WingPlan } from './wings';

const TURN = 0.24;              // radians per second
const FLAKES_PER_WING = 275;
const DUST_COUNT = 1500;
const SEED = 1974;

/** Adds light without hiding anything. */
const GLOWING: ShaderMaterialParameters = {
  transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
};

/** Where a wing joins the body and how it is angled. Mirrored for the left side. */
interface Joint {
  readonly plan: WingPlan;
  readonly y: number;
  readonly z: number;
  readonly pitch: number;
  readonly yaw: number;
  readonly flex: number;        // how far it breathes, in radians
  readonly delay: number;
}

const JOINTS: readonly Joint[] = [
  { plan: FOREWING, y: 0.02, z: 0.22, pitch: -0.12 * Math.PI, yaw: -0.08 * Math.PI, flex: 0.045, delay: 0 },
  { plan: HINDWING, y: -0.01, z: 0.05, pitch: -0.10 * Math.PI, yaw: 0.10 * Math.PI, flex: 0.035, delay: 0.7 },
];

interface Hinge extends Pick<Joint, 'flex' | 'delay'> {
  readonly pivot: Object3D;
  readonly side: number;
}

export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(50, 1, 0.4, 11); // tight range: the depth buffer is only 16-bit
  private readonly butterfly = new Group();
  private readonly hinges: Hinge[] = [];
  private readonly time = { value: 0 };
  private readonly pixelsPerUnit = { value: 1 };
  private readonly surfaces = {
    cord: this.surface(cordVert, cordFrag),
    quill: this.surface(quillVert, quillFrag, {}, { side: DoubleSide }),
    hair: this.surface(hairVert, hairFrag, {}, { side: DoubleSide }),
    ball: this.surface(ballVert, ballFrag),
    flake: this.surface(flakeVert, flakeFrag, {}, { side: DoubleSide }),
  };

  constructor(renderer: WebGLRenderer) {
    const random = seededRandom(SEED);
    const scales = bakeScales(renderer);
    for (const joint of JOINTS) this.addWingPair(renderer, joint, scales, random);
    this.addBody(random);
    this.addDust(random);
    this.scene.add(this.butterfly);
    this.scene.traverse(object => { object.frustumCulled = false; }); // the shaders move things out of their boxes
  }

  /** `width` and `height` are the window in CSS pixels, `sceneHeight` the 3D picture in real ones. */
  fit(width: number, height: number, sceneHeight: number): void {
    const { camera } = this;
    const [fov, distance] = width < 480 ? [62, 5.5] : width < 768 ? [56, 5.0] : [50, 4.5];
    camera.fov = fov;
    camera.aspect = width / height;
    camera.position.set(0, 2.2, distance);
    camera.lookAt(0, -0.2, 0);
    camera.updateProjectionMatrix();
    this.pixelsPerUnit.value = sceneHeight / (2 * Math.tan((fov * Math.PI) / 360));
  }

  update(time: number): void {
    this.time.value = time;
    this.butterfly.rotation.set(0, TURN * time, Math.sin(time * 1.1) * 0.012);
    this.butterfly.position.y = Math.sin(time * 1.5) * 0.06;
    for (const { pivot, side, flex, delay } of this.hinges) pivot.rotation.z = side * flex * Math.sin(time * 0.9 - delay);
  }

  // ---- building ---------------------------------------------------------------

  private addWingPair(renderer: WebGLRenderer, { plan, ...joint }: Joint, scales: Texture, random: Random): void {
    const { relief, pattern, mapping } = bakeWing(renderer, plan);
    const membrane = this.surface(wingVert, wingFrag, {
      uRelief: { value: relief }, uPattern: { value: pattern }, uScales: { value: scales }, uMapping: { value: mapping },
    }, { side: DoubleSide });
    const panels = wingPanels(plan);
    const [wingPanel] = panels;
    const parts: [BufferGeometry, ShaderMaterial][] = [
      ...panels.flatMap((panel): [BufferGeometry, ShaderMaterial][] => [
        [sheetGeometry(plan, panel), membrane],
        [veinGeometry(plan, panel), this.surfaces.cord],
      ]),
      [quillGeometry(plan, random), this.surfaces.quill],
      [hairGeometry(wingHairs(plan, wingPanel, random), random), this.surfaces.hair],
      [flakeGeometry(plan, wingPanel, FLAKES_PER_WING, random), this.surfaces.flake],
    ];
    for (const side of [1, -1]) {
      const wing = new Group(), pivot = new Group();
      wing.add(...parts.map(([geometry, surface]) => new Mesh(geometry, surface)));
      wing.scale.x = side;
      pivot.position.set(0, joint.y, joint.z);
      pivot.rotation.set(joint.pitch, side * joint.yaw, 0);
      pivot.add(wing);
      this.butterfly.add(pivot);
      this.hinges.push({ pivot, side, flex: joint.flex, delay: joint.delay });
    }
  }

  private addBody(random: Random): void {
    const { balls, cords, hairs } = buildBody(random);
    this.butterfly.add(
      new Mesh(balls, this.surfaces.ball),
      new Mesh(cordGeometry(cords), this.surfaces.cord),
      new Mesh(hairGeometry(hairs, random), this.surfaces.hair));
  }

  private addDust(random: Random): void {
    const spread = (width: number): number => (random() - 0.5) * width;
    const motes = Array.from({ length: DUST_COUNT }, () => [spread(11), spread(7), spread(8) - 0.5, random()]).flat();
    const geometry = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(new Float32Array(DUST_COUNT * 3), 3))
      .setAttribute('aMote', new Float32BufferAttribute(motes, 4));
    this.scene.add(new Points(geometry, material(dustVert, dustFrag, { uTime: this.time, uPixelsPerUnit: this.pixelsPerUnit }, GLOWING)));
  }

  /** A material that is lit and shares the clock. */
  private surface(vertex: string, fragment: string, uniforms: Uniforms = {}, options: ShaderMaterialParameters = {}): ShaderMaterial {
    return material(vertex, lit(fragment), { uTime: this.time, ...uniforms }, options);
  }
}
