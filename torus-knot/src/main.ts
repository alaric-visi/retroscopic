import * as THREE from 'three';
import vertexShader from './shaders/vertex.glsl?raw';
import fragmentShader from './shaders/fragment.glsl?raw';

const U = <T>(value: T) => ({ value });

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x000000, 0.018);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 4, 14);
camera.lookAt(0, 0, 0);
camera.zoom = 3;
camera.updateProjectionMatrix();

function makeMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      time:       U(0.0),
      sInit:      U(0.7),
      minFold:    U(1.2),
      foldStr:    U(15.0),
      foldOff:    U(3.5),
      foldBX:     U(0.65),
      foldBY:     U(1.40),
      foldBZ:     U(2.00),
      modScale:   U(7.00),
      sLogMul:    U(0.2),
      brightness: U(440.0),
      hueOff:     U(0.78),
      hueScale:   U(0.55),
      satMult:    U(0.50),
      innerIter:  U(3),
    },
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
  });
}

interface SpinningObject {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  spin: THREE.Vector3;
}

const objects: SpinningObject[] = [];

const torusKnotGeo = new THREE.TorusKnotGeometry(2.2, 0.55, 180, 32, 2, 3);
const torusKnotMat = makeMat();
const torusKnot = new THREE.Mesh(torusKnotGeo, torusKnotMat);
torusKnot.position.set(0, 0, 0);
scene.add(torusKnot);
objects.push({ mesh: torusKnot, mat: torusKnotMat, spin: new THREE.Vector3(0.003, 0.007, 0.001) });

const icoGeo = new THREE.IcosahedronGeometry(1.1, 4);
const icoMat = makeMat();
const ico = new THREE.Mesh(icoGeo, icoMat);
ico.position.set(-5.5, 1.5, -2);
scene.add(ico);
objects.push({ mesh: ico, mat: icoMat, spin: new THREE.Vector3(0.005, 0.003, 0.006) });

const ico2Mat = makeMat();
const ico2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 4), ico2Mat);
ico2.position.set(5.5, -1.2, -1);
scene.add(ico2);
objects.push({ mesh: ico2, mat: ico2Mat, spin: new THREE.Vector3(-0.004, 0.006, 0.002) });

const ringGeo = new THREE.TorusGeometry(3.8, 0.22, 24, 120);
const ringMat = makeMat();
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = Math.PI * 0.35;
ring.position.set(0, 0, -1);
scene.add(ring);
objects.push({ mesh: ring, mat: ringMat, spin: new THREE.Vector3(0.001, 0.004, 0.0015) });

const ring2Geo = new THREE.TorusGeometry(6.5, 0.12, 16, 140);
const ring2Mat = makeMat();
const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
ring2.rotation.x = Math.PI * 0.55;
ring2.rotation.z = Math.PI * 0.2;
ring2.position.set(0, 0, 0);
scene.add(ring2);
objects.push({ mesh: ring2, mat: ring2Mat, spin: new THREE.Vector3(-0.0008, 0.002, 0.001) });

const octGeo = new THREE.OctahedronGeometry(0.9, 2);
const octMat = makeMat();
const oct = new THREE.Mesh(octGeo, octMat);
oct.position.set(2.5, 3.2, 1);
scene.add(oct);
objects.push({ mesh: oct, mat: octMat, spin: new THREE.Vector3(0.007, -0.003, 0.005) });

const dodGeo = new THREE.DodecahedronGeometry(0.7, 1);
const dodMat = makeMat();
const dod = new THREE.Mesh(dodGeo, dodMat);
dod.position.set(-2.8, -3.0, 0.5);
scene.add(dod);
objects.push({ mesh: dod, mat: dodMat, spin: new THREE.Vector3(-0.005, 0.004, -0.003) });

const ANIM_DEFS = [
  { key: 'foldBX',    min: 0.40, max: 1.80, freq: 0.5,  phase: 0.00 },
  { key: 'foldBY',    min: 0.80, max: 2.40, freq: 0.4,  phase: 2.09 },
  { key: 'foldOff',   min: 2.50, max: 5.00, freq: 0.5,  phase: 3.14 },
  { key: 'hueOff',    min: 0.00, max: 1.00, freq: 0.45, phase: 4.19 },
  { key: 'hueScale',  min: 0.30, max: 1.80, freq: 0.15, phase: 5.24 },
  { key: 'foldStr',   min: 8.0,  max: 22.0, freq: 0.35, phase: 1.57 },
  { key: 'brightness',min: 200,  max: 600,  freq: 0.2,  phase: 0.80 },
];

const ANIM_SPEED = 0.025;
const clock = new THREE.Clock();
let animTime = 0;

const camRadius = 13;
let camAngle = 0;

(function animate(){
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  animTime += delta * ANIM_SPEED;
  const elapsed = clock.elapsedTime;

  camAngle += delta * 0.08;
  camera.position.x = Math.sin(camAngle) * camRadius;
  camera.position.z = Math.cos(camAngle) * camRadius;
  camera.position.y = Math.sin(camAngle * 0.4) * 3 + 3;
  camera.lookAt(0, 0, 0);

  const unifVals: Record<string, number> = {};
  for (const def of ANIM_DEFS) {
    const t = (Math.sin(animTime * def.freq * Math.PI * 2 + def.phase) + 1) / 2;
    unifVals[def.key] = def.min + (def.max - def.min) * t;
  }

  for (const obj of objects) {
    obj.mesh.rotation.x += obj.spin.x;
    obj.mesh.rotation.y += obj.spin.y;
    obj.mesh.rotation.z += obj.spin.z;
    obj.mat.uniforms.time.value = elapsed;
    for (const k in unifVals) {
      if (obj.mat.uniforms[k]) obj.mat.uniforms[k].value = unifVals[k];
    }
  }

  renderer.render(scene, camera);
})();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
