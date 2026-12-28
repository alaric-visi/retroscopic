import {
  BackSide, BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, Object3D, OctahedronGeometry, OneFactor,
  OrthographicCamera, PerspectiveCamera, Points, Scene, Vector3,
  type Material, type ShaderMaterialParameters, type Texture,
} from 'three';
import { lit, material, type Uniforms } from './materials';
import { filamentGeometry, girderGeometry, hubGeometry, nodeGeometry } from './parts';
import type { Plating } from './plating';
import debrisFrag from './shaders/debris.frag.glsl?raw';
import debrisVert from './shaders/debris.vert.glsl?raw';
import dustFrag from './shaders/dust.frag.glsl?raw';
import dustVert from './shaders/dust.vert.glsl?raw';
import membraneFrag from './shaders/membrane.frag.glsl?raw';
import membraneVert from './shaders/membrane.vert.glsl?raw';
import partFrag from './shaders/part.frag.glsl?raw';
import partVert from './shaders/part.vert.glsl?raw';
import shardFrag from './shaders/shard.frag.glsl?raw';
import shardVert from './shaders/shard.vert.glsl?raw';
import { membraneGeometry, shardGeometry, type Random } from './shards';
import { CORNERS, brokenEdges, intactSolid, type Edge } from './solid';

const TURN_X = 0.3, TURN_Y = 0.6;   // radians per second
const GHOST_SCALE = 0.36;
const DEBRIS_COUNT = 1400;
const DUST_COUNT = 1800;
const SHADOW_REACH = 2.15;          // just past the farthest corner
const SEED = 1974;

const SHADOW_ONLY = 'out vec4 unused; void main(){ unused = vec4(1.0); }'; // only the depth is kept

/** Adds light without hiding anything. */
const GLOWING: ShaderMaterialParameters = {
  transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
};

/** A mesh that casts shadows, with the cheap material used while drawing the shadow map. */
interface Caster {
  readonly mesh: Mesh;
  readonly material: Material | Material[];
  readonly shadowMaterial: Material;
}

export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(45, 1, 1, 9); // tight range: the depth buffer is only 16-bit
  readonly keyLight = new OrthographicCamera(-SHADOW_REACH, SHADOW_REACH, SHADOW_REACH, -SHADOW_REACH, 2, 8);
  private readonly solid = new Group();
  private readonly ghost = new Group();
  private readonly shadowless: Object3D[] = [];
  private readonly casters: Caster[] = [];
  private readonly time = { value: 0 };
  private readonly pixelsPerUnit = { value: 1 };

  constructor(plating: Plating, shadowMap: Texture) {
    this.camera.position.z = 4;
    this.keyLight.position.set(1, 1, 1).setLength(5);
    this.keyLight.lookAt(0, 0, 0);
    this.keyLight.updateMatrixWorld();

    const uniforms: Uniforms = {
      uTime: this.time,
      uKeyDirection: { value: this.keyLight.position.clone().normalize() },
      uShadowMap: { value: shadowMap },
      uShadowMatrix: { value: new Matrix4().multiplyMatrices(this.keyLight.projectionMatrix, this.keyLight.matrixWorldInverse) },
    };
    MathUtils.seededRandom(SEED); // so the break looks the same on every visit
    const random: Random = () => MathUtils.seededRandom();
    this.addPlates(uniforms, plating, random);
    const parts = material(partVert, lit(partFrag), uniforms);
    this.addFrame(parts);
    this.addGhost(parts);
    this.addDebris(uniforms, random);
    this.addDust(random);
    this.scene.add(this.solid, this.ghost);
  }

  /** `viewHeight` is the height of the 3D picture in pixels. */
  update(time: number, aspect: number, viewHeight: number): void {
    this.time.value = time;
    this.solid.rotation.set(TURN_X * time, TURN_Y * time, 0);
    this.ghost.rotation.set(-1.7 * TURN_X * time, 0, -0.9 * TURN_Y * time);
    this.pixelsPerUnit.value = viewHeight / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    if (this.camera.aspect !== aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Runs `draw` with only the shadow casters showing, in their cheap materials. */
  withShadowCasters(draw: () => void): void {
    for (const { mesh, shadowMaterial } of this.casters) mesh.material = shadowMaterial;
    for (const object of this.shadowless) object.visible = false;
    draw();
    for (const object of this.shadowless) object.visible = true;
    for (const caster of this.casters) caster.mesh.material = caster.material;
  }

  // ---- building ---------------------------------------------------------------

  private addPlates(uniforms: Uniforms, plating: Plating, random: Random): void {
    const surface = material(shardVert, lit(shardFrag), {
      ...uniforms, uRelief: { value: plating.relief }, uFinish: { value: plating.finish },
    });
    this.addCaster(new Mesh(shardGeometry(random), surface), shardVert);

    const membrane = membraneGeometry(random);
    const pane = { ...GLOWING, side: BackSide, defines: { PANE: '' } };
    this.addShadowless(this.solid,
      new Mesh(membrane, material(membraneVert, membraneFrag, { uTime: this.time })),
      new Mesh(membrane, material(membraneVert, membraneFrag, { uTime: this.time }, pane)));
  }

  private addFrame(surface: Material): void {
    const edges = brokenEdges();
    const lengthOf = ({ a, b }: Edge): string => a.distanceTo(b).toFixed(4);
    for (const length of new Set(edges.map(lengthOf))) {
      const matching = edges.filter(edge => lengthOf(edge) === length);
      this.addCaster(instances(girderGeometry(Number(length)), surface, matching.map(({ a, b }) => pointing(a, b))), partVert);
    }
    const hubs = CORNERS.map(corner => pointing(corner, corner.clone().multiplyScalar(2)));
    this.addCaster(instances(hubGeometry(), surface, hubs), partVert);
  }

  private addGhost(surface: Material): void {
    const { corners, edges } = intactSolid();
    const scaled = (p: Vector3): Vector3 => p.clone().multiplyScalar(GHOST_SCALE);
    this.addShadowless(this.ghost,
      instances(filamentGeometry(), surface, edges.map(({ a, b }) => pointing(scaled(a), scaled(b), a.distanceTo(b) * GHOST_SCALE))),
      instances(nodeGeometry(), surface, corners.map(corner => pointing(scaled(corner), corner))));
  }

  private addDebris(uniforms: Uniforms, random: Random): void {
    const source = this.casters[0].mesh.geometry;
    const centres = source.getAttribute('aShard'), directions = source.getAttribute('aFaceNormal');
    const origin: number[] = [], heading: number[] = [];
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const from = Math.floor(random() * centres.count);
      const stray = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5);
      const away = new Vector3().fromBufferAttribute(directions, from).addScaledVector(stray, 1.1);
      origin.push(centres.getX(from), centres.getY(from), centres.getZ(from), random());
      heading.push(...away.toArray());
    }
    const splinter = new OctahedronGeometry(1);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', splinter.getAttribute('position'));
    geometry.setAttribute('normal', splinter.getAttribute('normal'));
    geometry.setAttribute('aOrigin', new InstancedBufferAttribute(new Float32Array(origin), 4));
    geometry.setAttribute('aHeading', new InstancedBufferAttribute(new Float32Array(heading), 3));
    geometry.instanceCount = DEBRIS_COUNT;
    this.addShadowless(this.solid, new Mesh(geometry, material(debrisVert, lit(debrisFrag), uniforms)));
  }

  private addDust(random: Random): void {
    const spread = (width: number): number => (random() - 0.5) * width;
    const motes = Array.from({ length: DUST_COUNT }, () => [spread(9), spread(6), spread(7) - 0.5, random()]).flat();
    const geometry = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(new Float32Array(DUST_COUNT * 3), 3))
      .setAttribute('aMote', new Float32BufferAttribute(motes, 4));
    const uniforms = { uTime: this.time, uPixelsPerUnit: this.pixelsPerUnit };
    this.addShadowless(this.scene, new Points(geometry, material(dustVert, dustFrag, uniforms, GLOWING)));
  }

  private addCaster(mesh: Mesh, vertexShader: string): void {
    mesh.frustumCulled = false;
    this.solid.add(mesh);
    this.casters.push({
      mesh, material: mesh.material,
      shadowMaterial: material(vertexShader, SHADOW_ONLY, { uTime: this.time }, { side: DoubleSide }),
    });
  }

  private addShadowless(parent: Object3D, ...objects: Object3D[]): void {
    for (const object of objects) object.frustumCulled = false;
    parent.add(...objects);
    this.shadowless.push(...objects);
  }
}

/** Places a part at `from` with its z axis aimed at `to`. */
function pointing(from: Vector3, to: Vector3, stretch = 1): Matrix4 {
  const placed = new Object3D();
  placed.position.copy(from);
  placed.lookAt(to);
  placed.scale.z = stretch;
  placed.updateMatrix();
  return placed.matrix;
}

function instances(geometry: BufferGeometry, surface: Material, places: readonly Matrix4[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, surface, places.length);
  places.forEach((place, i) => mesh.setMatrixAt(i, place));
  return mesh;
}
