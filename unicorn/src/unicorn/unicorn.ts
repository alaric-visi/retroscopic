import { BackSide, Mesh, Vector3, Vector4, type Matrix4, type Scene, type ShaderMaterialParameters } from 'three';
import { litMaterial, world } from '../materials';
import { sunMatrix, type Scenes } from '../pipeline';
import shadowFrag from '../shaders/shadow.frag.glsl?raw';
import unicornFrag from '../shaders/unicorn.frag.glsl?raw';
import unicornVert from '../shaders/unicorn.vert.glsl?raw';
import { BONE_COUNT, Bone, onHead } from './bones';
import { Gait } from './gait';
import { Guides } from './guides';
import { HORN_TIP } from './parts';
import { buildSkin } from './skin';
import { addStrands } from './strands';

const HORN_GLOW = 0.5;
const SETTLING_FRAMES = 40;
const NOSTRILS = [onHead(-0.075, 0.75, 0.018), onHead(0.075, 0.75, 0.018)];

/** The animal: one skin, moved by the gait, and its hair. Drawn normally, from the sun for shadows, and mirrored in wet sand. */
export class Unicorn {
  readonly gait = new Gait();
  readonly hornTip = new Vector3();
  readonly nostrils = [new Vector3(), new Vector3()];
  private readonly hornLight = new Vector4();
  private readonly guides: Guides;

  constructor({ scene, shadows, mirror }: Scenes) {
    const skin = buildSkin(), bones = { value: this.gait.bones satisfies Matrix4[] };
    const add = (to: Scene, defines: Record<string, unknown>, fragment = unicornFrag, options: ShaderMaterialParameters = {}): void => {
      const uniforms = { uBones: bones, uSunView: { value: sunMatrix.toClip } };
      const mesh = new Mesh(skin, litMaterial(unicornVert, fragment, uniforms, { defines: { BONE_COUNT, ...defines }, ...options }));
      mesh.frustumCulled = false;
      to.add(mesh);
    };
    add(scene, {});
    add(shadows, { SHADOW: '' }, shadowFrag);
    add(mirror, { MIRROR: '' }, unicornFrag, { side: BackSide }); // mirroring turns every triangle over
    this.guides = new Guides(this.gait.bones);
    addStrands({ scene, shadows, mirror }, this.guides);
    world.uHorn.value = this.hornLight;
    this.settle();
  }

  /** Lets the hair fall into place before anyone sees it. */
  private settle(): void {
    const ignore = (): void => {};
    this.gait.update(0, 0, ignore, ignore);
    for (let i = 0; i < SETTLING_FRAMES; i++) this.guides.update(1 / 60, i / 60);
  }

  /** Call after the gait has moved the bones. */
  update(dt: number, time: number): void {
    this.guides.update(dt, time);
    const head = this.gait.bones[Bone.head];
    this.hornTip.set(...HORN_TIP).applyMatrix4(head);
    this.nostrils.forEach((nostril, i) => nostril.set(...NOSTRILS[i]).applyMatrix4(head));
    this.hornLight.set(this.hornTip.x, this.hornTip.y, this.hornTip.z, HORN_GLOW * (0.85 + 0.15 * Math.sin(time * 3.2)));
  }
}
