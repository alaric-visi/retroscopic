import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Frustum, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, MathUtils, Matrix4, Mesh, PerspectiveCamera, Scene, Sphere, Vector3,
  type Material,
} from 'three';
import { lanternGeometries } from './lantern';
import { GLASSY, GLOWING, material, shardMaterial, type Uniforms } from './materials';
import chipFrag from './shaders/chip.frag.glsl?raw';
import chipVert from './shaders/chip.vert.glsl?raw';
import glassFrag from './shaders/glass.frag.glsl?raw';
import glassVert from './shaders/glass.vert.glsl?raw';
import lanternFrag from './shaders/lantern.frag.glsl?raw';
import lanternVert from './shaders/lantern.vert.glsl?raw';
import threadFrag from './shaders/thread.frag.glsl?raw';
import threadVert from './shaders/thread.vert.glsl?raw';
import { CUBE, SHARD_COUNT, findNeighbours, hazeVolume, linkNeighbours, packShards, scatterShards, type Link, type Random, type Shard } from './shards';

const CAMERA_DISTANCE = 917;
const CHIP_COUNT = 24000;
const THREAD_PIECES = 8;
const NEAR_PIXELS = 15;        // a shard this big on screen (its inner radius) gets the full lantern
const MIDDLE_PIXELS = 7;
const SEED = 1974;

export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(27, 1, 150, 1700); // tight range: the depth buffer is only 16-bit
  /** Shared by every material, and by the haze and lamps passes. The pipeline fills in `uLamps`. */
  readonly uniforms: Uniforms;
  /** From the screen to the cube's own axes. */
  readonly fromScreen = new Matrix4();
  private readonly cube = new Group();
  private readonly shards: readonly Shard[];
  private readonly lanterns: readonly Batch[];
  private readonly glass: Batch;
  private readonly batches: readonly Batch[];
  private readonly time = { value: 0 };
  private readonly eye = { value: new Vector3() };
  private readonly pixelsPerUnit = { value: 1 };
  private readonly toScreen = new Matrix4();
  private readonly view = new Frustum();
  private readonly bounds = new Sphere();

  constructor() {
    MathUtils.seededRandom(SEED); // the same cube on every visit
    const random: Random = () => MathUtils.seededRandom();
    this.shards = scatterShards(random);
    const neighbours = findNeighbours(this.shards);
    this.uniforms = {
      uTime: this.time, uEye: this.eye, uPixelsPerUnit: this.pixelsPerUnit,
      uShards: { value: packShards(this.shards, neighbours) }, uCrowd: { value: hazeVolume(this.shards) }, uLamps: { value: null },
    };

    const lantern = shardMaterial(lanternVert, lanternFrag, this.uniforms);
    this.lanterns = lanternGeometries().map(geometry => new Batch(geometry, lantern));
    this.glass = new Batch(numbered(3), shardMaterial(glassVert, glassFrag, this.uniforms, { ...GLASSY, side: DoubleSide }));
    this.batches = [...this.lanterns, this.glass];
    const threads = still(threadGeometry(linkNeighbours(this.shards, neighbours), random),
      material(threadVert, threadFrag, this.uniforms, { ...GLOWING, side: DoubleSide }));
    const chips = still(chipGeometry(random), material(chipVert, chipFrag, this.uniforms, { ...GLOWING, side: DoubleSide }));

    this.camera.position.z = CAMERA_DISTANCE;
    this.camera.updateMatrixWorld();
    this.cube.add(...this.batches.map(batch => batch.mesh), threads, chips);
    this.scene.add(this.cube);
  }

  /** `viewHeight` is the height of the 3D picture in pixels; `detail` runs from 1 down towards 0 on slow machines. */
  update(time: number, aspect: number, viewHeight: number, detail: number): void {
    const { camera, cube } = this;
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    this.time.value = time;
    this.pixelsPerUnit.value = viewHeight / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    cube.rotation.set(time * 0.25, time * 0.5, 0);
    cube.updateMatrixWorld();
    cube.worldToLocal(this.eye.value.copy(camera.position));
    this.toScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(cube.matrixWorld);
    this.fromScreen.copy(this.toScreen).invert();
    this.chooseShards(this.pixelsPerUnit.value * detail);
  }

  /** Skips shards that are out of view and sorts the rest by how much detail they can show. */
  private chooseShards(pixelsPerUnit: number): void {
    const [near, middle, far] = this.lanterns, { view, bounds, glass, batches } = this;
    for (const batch of batches) batch.clear();
    view.setFromProjectionMatrix(this.toScreen);
    this.shards.forEach(({ centre, reach, inradius }, i) => {
      bounds.center.copy(centre);
      bounds.radius = reach;
      if (!view.intersectsSphere(bounds)) return;
      const pixels = inradius * pixelsPerUnit / centre.distanceTo(this.eye.value);
      (pixels > NEAR_PIXELS ? near : pixels > MIDDLE_PIXELS ? middle : far).add(i);
      glass.add(i);
    });
    for (const batch of batches) batch.upload();
  }
}

/** One shape drawn once for each shard on a list that changes every frame. */
class Batch {
  readonly mesh: Mesh;
  private readonly geometry: InstancedBufferGeometry;
  private readonly list = new InstancedBufferAttribute(new Float32Array(SHARD_COUNT), 1).setUsage(DynamicDrawUsage);
  private count = 0;

  constructor(shape: BufferGeometry, surface: Material) {
    this.geometry = instanced(shape);
    this.geometry.setAttribute('aShard', this.list);
    this.mesh = still(this.geometry, surface);
  }

  clear(): void {
    this.count = 0;
  }

  add(shard: number): void {
    this.list.setX(this.count++, shard);
  }

  upload(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.list.updateRange.count = this.count;
    this.list.needsUpdate = true;
  }
}

/** Shaders place everything, so three cannot tell what is out of view. */
function still(geometry: BufferGeometry, surface: Material): Mesh {
  const mesh = new Mesh(geometry, surface);
  mesh.frustumCulled = false;
  return mesh;
}

function instanced(shape: BufferGeometry): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(shape.index);
  for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
  return geometry;
}

/** Points that only know their own number. */
const numbered = (count: number): BufferGeometry =>
  new BufferGeometry().setAttribute('position', new Float32BufferAttribute(Array.from({ length: count }, (_, i) => [i, 0, 0]).flat(), 3));

function threadGeometry(links: readonly Link[], random: Random): BufferGeometry {
  const ribbon: number[] = [];
  for (let i = 0; i < THREAD_PIECES; i++) {
    const a = i / THREAD_PIECES, b = (i + 1) / THREAD_PIECES;
    ribbon.push(a, -1, 0, b, -1, 0, b, 1, 0, a, -1, 0, b, 1, 0, a, 1, 0);
  }
  return instanced(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(ribbon, 3)))
    .setAttribute('aFrom', perInstance(links.flatMap(({ from }) => from.toArray()), 3))
    .setAttribute('aTo', perInstance(links.flatMap(({ to }) => to.toArray()), 3))
    .setAttribute('aSeed', perInstance(links.map(random), 1));
}

function chipGeometry(random: Random): BufferGeometry {
  const place = (): number => (random() - 0.5) * CUBE;
  const chips = Array.from({ length: CHIP_COUNT }, () => [place(), place(), place(), random()]).flat();
  return instanced(numbered(3)).setAttribute('aChip', perInstance(chips, 4));
}

const perInstance = (values: readonly number[], size: number): InstancedBufferAttribute =>
  new InstancedBufferAttribute(Float32Array.from(values), size);
