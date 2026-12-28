import {
  BufferGeometry, CustomBlending, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix3, Matrix4,
  Mesh, Object3D, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, Points, Scene, Vector3, Vector4,
  type Material, type ShaderMaterialParameters, type Texture,
} from 'three';
import { triangle } from './fullscreen';
import { geodesic, type Edge, type Face, type Node } from './geodesic';
import { lit, material, type Uniforms } from './materials';
import { hubGeometry, trussGeometry } from './parts';
import dustFrag from './shaders/dust.frag.glsl?raw';
import dustVert from './shaders/dust.vert.glsl?raw';
import glassFrag from './shaders/glass.frag.glsl?raw';
import glassVert from './shaders/glass.vert.glsl?raw';
import partFrag from './shaders/part.frag.glsl?raw';
import partVert from './shaders/part.vert.glsl?raw';
import starFrag from './shaders/star.frag.glsl?raw';
import starVert from './shaders/star.vert.glsl?raw';
import tileFrag from './shaders/tile.frag.glsl?raw';
import tileVert from './shaders/tile.vert.glsl?raw';
import veilFrag from './shaders/veil.frag.glsl?raw';
import veilVert from './shaders/veil.vert.glsl?raw';
import { mosaicGeometry, type Random } from './tiles';

const SHELL_RADIUS = 4.32;
const SHELL_DETAIL = 2;
const CAGE_RADIUS = 1.25;           // both must match common.glsl
const CAGE_THICKNESS = 0.62;
const STAR_RADIUS = 0.40;
const ORIGINAL_HUB_SCALE = 1.45;    // the 12 corners of the original icosahedron stand out
const DUST_COUNT = 3000;
const CAMERA_DISTANCE = 6.5;
const RIPPLE_SECONDS = 8;
const RIPPLE_REACH = 3.9;           // radians; a little past the far side, so each one fades out fully
const SEED = 1974;

/** Adds light without hiding anything. */
const GLOWING: ShaderMaterialParameters = {
  transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
};
/** Adds light and hides what is behind it by its alpha. */
const GLASSY: ShaderMaterialParameters = { ...GLOWING, blendDst: OneMinusSrcAlphaFactor };

export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(50, 1, 1.2, 12); // tight range: the depth buffer is only 16-bit
  /** Shared by every material, and by the beams pass, which also fills in `uBeams`. */
  readonly uniforms: Uniforms;
  private readonly shell = new Group();
  private readonly core = new Group();
  private readonly rippleSources: readonly Vector3[];
  private readonly time = { value: 0 };
  private readonly ripple = { value: new Vector4() };
  private readonly toCage = { value: new Matrix3() };
  private readonly pixelsPerUnit = { value: 1 };

  constructor(courtyard: Texture) {
    this.uniforms = {
      uTime: this.time, uRipple: this.ripple, uToCage: this.toCage, uCourtyard: { value: courtyard }, uPixelsPerUnit: this.pixelsPerUnit,
      uBeams: { value: null },
    };
    MathUtils.seededRandom(SEED); // so the mosaic looks the same on every visit
    const random: Random = () => MathUtils.seededRandom();
    const sphere = geodesic(SHELL_RADIUS, SHELL_DETAIL);
    const cage = geodesic(CAGE_RADIUS, 0);
    this.rippleSources = sphere.nodes.filter(node => node.original).map(node => node.position.clone().normalize());

    const parts = material(partVert, lit(partFrag), this.uniforms);
    const hub = hubGeometry(), heavyTruss = trussGeometry(true);
    add(this.shell,
      instances(heavyTruss, parts, sphere.edges.filter(edge => edge.original).map(edge => along(edge))),
      instances(trussGeometry(false), parts, sphere.edges.filter(edge => !edge.original).map(edge => along(edge))),
      instances(hub, parts, sphere.nodes.map(node => outwards(node, node.original ? ORIGINAL_HUB_SCALE : 1))),
      new Mesh(mosaicGeometry(sphere.faces, random), material(tileVert, lit(tileFrag), this.uniforms)),
      layered(3, new Mesh(paneGeometry(sphere.faces), material(glassVert, lit(glassFrag), this.uniforms, GLASSY))));
    add(this.core,
      instances(heavyTruss, parts, cage.edges.map(edge => along(edge, CAGE_THICKNESS))),
      instances(hub, parts, cage.nodes.map(node => outwards(node, CAGE_THICKNESS))),
      new Mesh(new IcosahedronGeometry(STAR_RADIUS, 12), material(starVert, starFrag, this.uniforms)));
    add(this.scene, this.shell, this.core,
      layered(1, new Mesh(triangle, material(veilVert, veilFrag, this.uniforms, GLOWING))),
      layered(2, new Points(dustGeometry(random), material(dustVert, dustFrag, this.uniforms, GLOWING))));
  }

  /** `viewHeight` is the height of the 3D picture in pixels. */
  update(time: number, aspect: number, viewHeight: number): void {
    this.time.value = time;
    this.shell.rotation.set(time * 0.1, time * 0.2, time * 0.05);
    this.core.rotation.set(time * -0.13, time * -0.17, time * 0.07);
    this.core.updateMatrixWorld();
    this.toCage.value.setFromMatrix4(this.core.matrixWorld).transpose(); // a rotation, so transpose = inverse
    this.updateRipple(time);
    this.updateCamera(time, aspect);
    this.pixelsPerUnit.value = viewHeight / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2)));
  }

  private updateRipple(time: number): void {
    const count = Math.floor(time / RIPPLE_SECONDS), progress = time / RIPPLE_SECONDS - count;
    const { x, y, z } = this.rippleSources[(count * 5) % this.rippleSources.length]; // 5 visits all 12 corners
    this.ripple.value.set(x, y, z, progress * RIPPLE_REACH);
  }

  private updateCamera(time: number, aspect: number): void {
    const { camera } = this, angle = time * 0.3;
    camera.position.set(CAMERA_DISTANCE * Math.sin(angle), Math.sin(time * 0.5) * 1.5, CAMERA_DISTANCE * Math.cos(angle));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    if (camera.aspect === aspect) return;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
}

// ---- placing things -----------------------------------------------------------

/** Shaders move things about, so three cannot tell what is out of view. */
function add(parent: Object3D, ...objects: Object3D[]): void {
  for (const object of objects) object.frustumCulled = false;
  parent.add(...objects);
}

/** See-through things are drawn from the inside of the sphere outwards. */
function layered<T extends Object3D>(order: number, object: T): T {
  object.renderOrder = order;
  return object;
}

function along({ a, b }: Edge, thickness = 1): Matrix4 {
  const outward = a.clone().add(b).normalize();
  return pointing(a, b, outward, new Vector3(thickness, thickness, a.distanceTo(b)));
}

function outwards({ position }: Node, scale: number): Matrix4 {
  return pointing(position, position.clone().multiplyScalar(2), new Vector3(0, 1, 0), new Vector3(scale, scale, scale));
}

/** At `from`, with the z axis aimed at `to` and y as near to `up` as it can be. */
function pointing(from: Vector3, to: Vector3, up: Vector3, scale: Vector3): Matrix4 {
  const placed = new Object3D();
  placed.up.copy(up);
  placed.position.copy(from);
  placed.lookAt(to);
  placed.scale.copy(scale);
  placed.updateMatrix();
  return placed.matrix;
}

function instances(geometry: BufferGeometry, surface: Material, places: readonly Matrix4[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, surface, places.length);
  places.forEach((place, i) => mesh.setMatrixAt(i, place));
  return mesh;
}

/** One flat triangle per face. `aWeights` says how near each point is to each corner. */
function paneGeometry(faces: readonly Face[]): BufferGeometry {
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(faces.flatMap(face => face.flatMap(corner => corner.toArray())), 3))
    .setAttribute('aWeights', new Float32BufferAttribute(faces.flatMap(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]), 3));
}

/** Motes between the cage and the shell. */
function dustGeometry(random: Random): BufferGeometry {
  const motes = Array.from({ length: DUST_COUNT }, () => {
    const direction = new Vector3().setFromSphericalCoords(1, Math.acos(2 * random() - 1), random() * Math.PI * 2);
    return [...direction.multiplyScalar(MathUtils.lerp(CAGE_RADIUS, SHELL_RADIUS * 0.95, Math.sqrt(random()))).toArray(), random()];
  }).flat();
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(new Float32Array(DUST_COUNT * 3), 3))
    .setAttribute('aMote', new Float32BufferAttribute(motes, 4));
}
