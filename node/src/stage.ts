import {
  DoubleSide, DynamicDrawUsage, Frustum, InstancedBufferAttribute, MathUtils, Matrix4, Mesh, PerspectiveCamera, Points,
  Scene, Sphere, Vector3, Vector4, type BufferGeometry, type InstancedBufferGeometry, type Material, type Vector2,
} from 'three';
import { GLOWING, material, type Uniforms } from './materials';
import { LINK_COUNT, NETWORK_RADIUS, type Link, type Network } from './network';
import { growNeuron } from './neuron';
import axon from './shaders/axon.glsl?raw';
import axonFrag from './shaders/axon.frag.glsl?raw';
import axonVert from './shaders/axon.vert.glsl?raw';
import cell from './shaders/cell.glsl?raw';
import fibreFrag from './shaders/fibre.frag.glsl?raw';
import fibreVert from './shaders/fibre.vert.glsl?raw';
import haloFrag from './shaders/halo.frag.glsl?raw';
import haloVert from './shaders/halo.vert.glsl?raw';
import lighting from './shaders/lighting.glsl?raw';
import moteFrag from './shaders/mote.frag.glsl?raw';
import moteVert from './shaders/mote.vert.glsl?raw';
import neuronFrag from './shaders/neuron.frag.glsl?raw';
import neuronVert from './shaders/neuron.vert.glsl?raw';
import { axonShape, globeFibres, halos, instanced, motes } from './shapes';

const NEURON_SHAPES = 4;
const EVERYTHING = 470;        // nothing is drawn further from the middle than this
const CELL_PIXELS = [75, 26] as const;   // how far its branches reach on screen, to get the near or the middle mesh
const AXON_LEVELS = [{ steps: 96, sides: 8 }, { steps: 40, sides: 5 }, { steps: 20, sides: 3 }] as const;
const AXON_PIXELS = [6, 2.2] as const;   // the same for axons, in pixels per unit
const TAP_PIXELS = 16;         // how close to a cell still counts as touching it

/** Everything that is drawn, and which version of it. */
export class Stage {
  readonly scene = new Scene();
  /** Soft light round the cells. The pipeline draws it small, since it has no edges. */
  readonly haze = new Scene();
  readonly camera = new PerspectiveCamera(65);
  readonly time = { value: 0 };
  private readonly eye = { value: new Vector3() };
  private readonly pixelsPerUnit = { value: 1 };
  private readonly fadeFrom = { value: 0 };
  private readonly lamp = { value: new Vector4() };
  private readonly neurons: readonly Batch[][];
  private readonly axons: readonly Batch[];
  private readonly batches: readonly Batch[];
  private readonly toScreen = new Matrix4();
  private readonly view = new Frustum();
  private readonly bounds = new Sphere();

  constructor(private readonly network: Network) {
    const uniforms: Uniforms = {
      uTime: this.time, uEye: this.eye, uPixelsPerUnit: this.pixelsPerUnit, uFadeFrom: this.fadeFrom, uLamp: this.lamp,
      uCells: { value: network.cellTable }, uLinks: { value: network.linkTable },
    };
    const tissue = material(`${cell}\n${neuronVert}`, `${cell}\n${lighting}\n${neuronFrag}`, uniforms);
    const sheath = material(`${cell}\n${axon}\n${axonVert}`, `${lighting}\n${axonFrag}`, uniforms);
    const glowing = (vertex: string, fragment: string): Material => material(vertex, fragment, uniforms, { ...GLOWING, side: DoubleSide });
    const cellCount = network.cells.length;

    this.neurons = Array.from({ length: NEURON_SHAPES }, () => growNeuron().map(shape => new Batch(shape, tissue, cellCount)));
    this.axons = AXON_LEVELS.map(({ steps, sides }) => new Batch(axonShape(steps, sides), sheath, LINK_COUNT));
    this.batches = [...this.neurons.flat(), ...this.axons];
    this.scene.add(...this.batches.map(batch => batch.mesh));
    this.scene.add(unculled(new Mesh(globeFibres(NETWORK_RADIUS + 14), glowing(fibreVert, fibreFrag))));
    this.scene.add(unculled(new Points(motes(EVERYTHING * 0.95), glowing(moteVert, moteFrag))));
    this.haze.add(unculled(new Mesh(halos(cellCount), glowing(`${cell}\n${haloVert}`, haloFrag))));
  }

  /** `viewHeight` is the height of the 3D picture in pixels; `detail` runs from 1 down towards 0 on slow machines. */
  update(time: number, aspect: number, viewHeight: number, detail: number): void {
    const { camera } = this;
    const away = camera.position.length();
    camera.aspect = aspect;
    camera.near = Math.max(4, away - EVERYTHING); // hugs the network: the depth buffer is only 16-bit
    camera.far = away + EVERYTHING;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.time.value = time;
    this.eye.value.copy(camera.position);
    this.pixelsPerUnit.value = pixelsPerUnit(camera, viewHeight);
    this.fadeFrom.value = Math.max(40, away - NETWORK_RADIUS);
    this.lamp.value.set(70 * Math.sin(time * 0.35), 40 * Math.cos(time * 0.27), 70 * Math.cos(time * 0.35), 0.9 + Math.sin(time * 1.4) * 0.3);
    this.view.setFromProjectionMatrix(this.toScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

    for (const batch of this.batches) batch.clear();
    this.chooseCells(this.pixelsPerUnit.value * detail);
    this.chooseLinks(this.pixelsPerUnit.value * detail);
    for (const batch of this.batches) batch.upload();
  }

  /** The cell under a point given from -1 to 1 each way, or null. */
  cellAt(point: Vector2, viewWidth: number, viewHeight: number): number | null {
    const place = new Vector3(), scale = pixelsPerUnit(this.camera, viewHeight);
    let found: number | null = null, nearest = Infinity;
    this.network.cells.forEach(({ centre, reach }, i) => {
      const away = centre.distanceTo(this.camera.position);
      place.copy(centre).project(this.camera);
      if (Math.abs(place.z) > 1 || away > nearest) return;
      const miss = Math.hypot((place.x - point.x) * viewWidth, (place.y - point.y) * viewHeight) / 2;
      if (miss > Math.max(TAP_PIXELS, reach * 0.35 * scale / away)) return;
      found = i;
      nearest = away;
    });
    return found;
  }

  private chooseCells(pixelsPerUnit: number): void {
    this.network.cells.forEach(({ centre, reach }, i) => {
      if (!this.isInView(centre, reach * 1.2)) return;
      const pixels = reach * pixelsPerUnit / centre.distanceTo(this.eye.value);
      this.neurons[i % NEURON_SHAPES][levelFor(pixels, CELL_PIXELS)].add(i);
    });
  }

  private chooseLinks(pixelsPerUnit: number): void {
    const middle = new Vector3();
    this.network.links.forEach((link, i) => {
      const span = this.placeMiddle(link, middle);
      if (!this.isInView(middle, span * 0.75)) return;
      const pixels = pixelsPerUnit / Math.max(1, middle.distanceTo(this.eye.value) - span * 0.4);
      this.axons[levelFor(pixels, AXON_PIXELS)].add(i);
    });
  }

  private placeMiddle({ from, to }: Link, middle: Vector3): number {
    const a = this.network.cells[from].centre, b = this.network.cells[to].centre;
    middle.addVectors(a, b).multiplyScalar(0.5);
    return a.distanceTo(b);
  }

  private isInView(centre: Vector3, radius: number): boolean {
    this.bounds.center.copy(centre);
    this.bounds.radius = radius;
    return this.view.intersectsSphere(this.bounds);
  }
}

/** Size on screen of one unit, one unit away. */
const pixelsPerUnit = ({ fov }: PerspectiveCamera, viewHeight: number): number => viewHeight / (2 * Math.tan(MathUtils.degToRad(fov / 2)));

/** 0 near, 1 middle, 2 far. */
const levelFor = (pixels: number, [near, middle]: readonly [number, number]): number => pixels > near ? 0 : pixels > middle ? 1 : 2;

/** One shape drawn once for each item on a list that changes every frame. */
class Batch {
  readonly mesh: Mesh;
  private readonly geometry: InstancedBufferGeometry;
  private readonly items: InstancedBufferAttribute;
  private count = 0;

  constructor(shape: BufferGeometry, surface: Material, capacity: number) {
    this.items = new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage);
    this.geometry = instanced(shape).setAttribute('aItem', this.items) as InstancedBufferGeometry;
    this.mesh = unculled(new Mesh(this.geometry, surface));
  }

  clear(): void {
    this.count = 0;
  }

  add(item: number): void {
    this.items.setX(this.count++, item);
  }

  upload(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.items.updateRange.count = this.count;
    this.items.needsUpdate = true;
  }
}

/** Shaders place everything, so three cannot tell what is out of view. */
function unculled<T extends Mesh | Points>(object: T): T {
  object.frustumCulled = false;
  return object;
}
