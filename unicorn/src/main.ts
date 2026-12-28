import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SAND_REP, SAND_SIZE, duneH, makeDunes, makeOcean, makeSand, makeSky } from './environment';
import { Particles, prints, ripples, stampDecal, updateDecals } from './particles';
import { RetroShader } from './retro-shader';
import { gulls, makeGulls, makeScenery, scenery } from './scenery';
import { FOG, PR, SUN_DIR, TAU, U, V3, clamp, rand, shoreEdge } from './shared';
import {
  body, buildHairMeshes, buildUnicorn, drawHair, hairMeshes, head, hornTip, legs, neckPivot, simulateHair, tailDock, unicorn
} from './unicorn';

/* ------------------------------------------------------------------ renderer */
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(PR);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 1200);

/* ------------------------------------------------------------------ assemble */
const sky = makeSky(); scene.add(sky);
const sand = makeSand(renderer.capabilities.getMaxAnisotropy()); scene.add(sand);
const ocean = makeOcean(); scene.add(ocean);
scene.add(makeDunes());
const worldRoot = new THREE.Group(); scene.add(worldRoot);
makeScenery(worldRoot); makeGulls(worldRoot);
scene.add(prints, ripples);
scene.fog = new THREE.FogExp2(FOG, 0.011);

const hemi = new THREE.HemisphereLight(0x8d8fd8, 0xa86c4c, 1.05); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffa86a, 3.4);
sun.position.copy(SUN_DIR).multiplyScalar(40); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 5, far: 90 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xb9c4ff, 0.75); fill.position.set(-8, 6, 7); scene.add(fill);
const pink = new THREE.PointLight(0xff6fc8, 9, 12, 2); pink.position.set(2.2, 3.6, -2.0); scene.add(pink);
const cyan = new THREE.PointLight(0x6fe6ff, 4, 9, 2); cyan.position.set(-2.4, 2.8, 2.2); scene.add(cyan);

buildUnicorn(scene); buildHairMeshes(scene);
const sparkles = new Particles(900, true); scene.add(sparkles.points);
const spray = new Particles(700, false); scene.add(spray.points);

/* ------------------------------------------------------------------ composer */
const composer = new EffectComposer(renderer);
composer.setPixelRatio(PR);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.6, 0.6, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const retro = new ShaderPass(RetroShader); composer.addPass(retro);
const heatRT = new THREE.WebGLRenderTarget(2, 2);
const heatMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
retro.uniforms.tHeat.value = heatRT.texture;
unicorn.traverse(o => o.layers.enable(1)); hairMeshes.forEach(h => h.m.layers.enable(1));
const BLOOM: Record<number, [strength: number, radius: number, threshold: number]> = { 0: [0.5, 0.55, 0.9], 1: [0.85, 0.7, 0.6], 2: [0.35, 0.5, 0.8] };

/* ------------------------------------------------------------------ camera */
const cam = { yaw: -1.25, pitch: 0.12, dist: 7.6, ty: 1.35, tYaw: -1.25, tPitch: 0.12, tDist: 7.6, tTy: 1.35, auto: true, idle: 0, shot: 0, shotT: 0 };
const SHOTS = [
  { yaw: -1.25, pitch: 0.12, dist: 7.6, ty: 1.35 },   // side, ocean and sun behind
  { yaw: -0.55, pitch: 0.03, dist: 5.6, ty: 1.45 },   // low front three-quarter
  { yaw: -1.62, pitch: -0.02, dist: 4.1, ty: 0.55 },  // hoof cam in the swash
  { yaw: -2.25, pitch: 0.52, dist: 11.5, ty: 1.0 },   // high, wide
  { yaw: -2.75, pitch: 0.16, dist: 6.8, ty: 1.6 },    // chasing, with the sun
  { yaw: -0.95, pitch: 0.22, dist: 3.4, ty: 2.55 }    // portrait — head and horn
];
function setShot(i: number) { cam.shot = i; const s = SHOTS[i]; cam.tYaw = s.yaw; cam.tPitch = s.pitch; cam.tDist = s.dist; cam.tTy = s.ty; cam.shotT = 0; }
function updateCamera(dt: number, t: number) {
  if (cam.auto) { cam.shotT += dt; if (cam.shotT > 7.5) setShot((cam.shot + 1) % SHOTS.length); }
  else { cam.idle += dt; if (cam.idle > 14) { cam.auto = true; setShot((cam.shot + 1) % SHOTS.length); } }
  const k = 1 - Math.exp(-dt * (cam.auto ? 0.9 : 7));
  cam.yaw += (cam.tYaw - cam.yaw) * k; cam.pitch += (cam.tPitch - cam.pitch) * k; cam.dist += (cam.tDist - cam.dist) * k; cam.ty += (cam.tTy - cam.ty) * k;
  const drift = cam.auto ? Math.sin(t * 0.13) * 0.12 : 0;
  const yaw = cam.yaw + drift, p = clamp(cam.pitch, -0.12, 1.25);
  const narrow = innerWidth / innerHeight < 0.8 ? 1.45 : 1;
  const d = cam.dist * narrow;
  camera.position.set(Math.sin(yaw) * Math.cos(p) * d, cam.ty + Math.sin(p) * d, Math.cos(yaw) * Math.cos(p) * d + 0.2);
  camera.position.y = Math.max(camera.position.y, 0.28);
  camera.lookAt(0, cam.ty, 0.2);
}
let dragging = false, lx = 0, ly = 0, pinch = 0;
canvas.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); takeOver(); });
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  cam.tYaw -= (e.clientX - lx) * 0.006; cam.tPitch += (e.clientY - ly) * 0.005; cam.tPitch = clamp(cam.tPitch, -0.12, 1.25);
  lx = e.clientX; ly = e.clientY; cam.idle = 0;
});
['pointerup', 'pointercancel'].forEach(ev => canvas.addEventListener(ev, () => dragging = false));
canvas.addEventListener('wheel', e => { e.preventDefault(); takeOver(); cam.tDist = clamp(cam.tDist + e.deltaY * 0.008, 2.6, 22); }, { passive: false });
canvas.addEventListener('touchmove', e => {
  if (e.touches.length === 2) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (pinch) cam.tDist = clamp(cam.tDist + (pinch - d) * 0.02, 2.6, 22); pinch = d;
  }
}, { passive: true });
canvas.addEventListener('touchend', () => pinch = 0);
function takeOver() { cam.auto = false; cam.idle = 0; }

/* ------------------------------------------------------------------ gait */
const FREQ = 1.5, STANCE = 0.3, REACH = 0.37;
const SPEED = 2 * REACH * FREQ / STANCE;          // ground speed so planted hooves never slide
function solveIK(L1: number, L2: number, ty: number, tz: number, hind: boolean): [number, number] {
  let d = Math.hypot(ty, tz) || 1e-5;
  const dc = clamp(d, Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.999), sc = dc / d; ty *= sc; tz *= sc; d = dc;
  const total = Math.atan2(-tz, -ty);
  const alpha = Math.acos(clamp((d * d + L1 * L1 - L2 * L2) / (2 * d * L1), -1, 1));
  const inner = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  const s = hind ? -1 : 1;
  return [total - s * alpha, s * (Math.PI - inner)];
}
const _t = new V3(), _hp = new V3(), _wind = new V3(), _a = new V3();
let phase = 0, simT = 0, scroll = 0, recT = 0, last = performance.now(), first = true;
const sparkleCols = [0xffe3f6, 0xd8c7ff, 0xbff4ff, 0xfff2c4, 0xffc4e8].map(h => new THREE.Color(h).multiplyScalar(2.2));
const sprayCol = new THREE.Color(0xf0f8ff), sandCol = new THREE.Color(0xc9a886);

function step() {
  requestAnimationFrame(step);
  const now = performance.now(); const real = Math.min(0.05, (now - last) / 1000); last = now;
  const dt = real; simT += dt; recT += real;
  const dz = SPEED * dt; scroll += dz;
  U.uTime.value = simT; U.uScroll.value = scroll;
  retro.uniforms.uTime.value = recT;

  // ground + scenery scroll
  sand.userData.tex.offset.y -= dz / (SAND_SIZE / SAND_REP);
  for (const s of scenery) {
    s.z -= dz; if (s.z < -160) s.z += s.span;
    s.obj.position.set(s.x, s.kind === 'palm' ? duneH(s.x, s.z + scroll) - 0.2 : s.y ?? 0, s.z);
  }
  gulls.forEach(g => {
    g.ph += g.sp * dt; const x = g.cx + Math.cos(g.ph) * g.r, z = g.cz + Math.sin(g.ph) * g.r;
    g.g.position.set(x, g.y + Math.sin(simT * 0.5 + g.ph) * 0.8, z); g.g.rotation.y = -g.ph + (g.sp > 0 ? 0 : Math.PI);
    g.g.rotation.z = -Math.sign(g.sp) * 0.25;
    const f = Math.sin(simT * g.fl + g.ph * 3) * 0.55 * (0.5 + 0.5 * Math.sin(simT * 0.4 + g.ph));
    g.L.rotation.z = f; g.R.rotation.z = -f;
  });

  // body rhythm
  phase = (phase + dt * FREQ) % 1;
  const c = phase;
  body.position.y = 0.028 * Math.sin(TAU * (c - 0.62)) - 0.01;
  body.rotation.x = 0.055 * Math.sin(TAU * (c - 0.2));
  body.rotation.z = 0.018 * Math.sin(TAU * c);
  neckPivot.rotation.x = -body.rotation.x * 0.9 + 0.075 * Math.sin(TAU * (c - 0.35)) - 0.02;
  neckPivot.rotation.y = Math.sin(simT * 0.5) * 0.05;
  head.rotation.x = 1.05 + 0.06 * Math.sin(TAU * (c - 0.5));
  head.rotation.y = Math.sin(simT * 0.37) * 0.08;
  tailDock.rotation.x = 0.32 + 0.12 * Math.sin(TAU * (c - 0.1));
  tailDock.rotation.y = 0.08 * Math.sin(TAU * c * 0.5 + simT * 0.6);
  unicorn.updateMatrixWorld(true);

  // legs
  for (const L of legs) {
    let u = (c - L.delay) % 1; if (u < 0) u += 1;
    const strike = u < L.prevU; L.prevU = u;
    let tz, fy, pw, b = 0, load = 0;
    if (u < STANCE) {
      const s = u / STANCE; load = Math.sin(s * Math.PI);
      tz = REACH - s * 2 * REACH;
      pw = -(0.3 + 0.7 * load);                                       // fetlock sinks under load
      fy = L.past * Math.cos(-pw) + L.hoof;
    } else {
      const s = (u - STANCE) / (1 - STANCE), e = s * s * (3 - 2 * s);
      tz = -REACH + e * 2 * REACH;
      b = Math.pow(Math.sin(s * Math.PI), 0.6);
      pw = -0.3;
      fy = L.past * Math.cos(0.3) + L.hoof + Math.pow(Math.sin(Math.pow(s, 0.8) * Math.PI), 1.2) * L.lift;
    }
    _t.set(L.side * L.root[0], fy, L.rootZ + tz + (L.hind ? 0.06 : 0.02));
    body.worldToLocal(_t);
    const [a1, a2] = solveIK(L.L1, L.L2, _t.y - L.root[1], _t.z - L.root[2], L.hind);
    L.upper.rotation.x = a1; L.knee.rotation.x = a2;
    const stanceRot = pw - (body.rotation.x + a1 + a2);
    L.fet.rotation.x = stanceRot + (L.flex - stanceRot) * b;
    if (strike) {
      L.fet.updateMatrixWorld(true); L.sole.getWorldPosition(_hp);
      const inWater = _hp.x > shoreEdge(_hp.z, simT, scroll) - 0.05;
      stampDecal(prints, _hp.x, _hp.z + 0.02, L.side * 0.05, 1);
      if (inWater) {
        for (let k = 0; k < 34; k++) spray.spawn(_hp, _a.set(rand(-1.1, 1.1), rand(1.4, 3.6), rand(-1.6, 0.9)), sprayCol, rand(0.025, 0.06), rand(0.5, 1.1), 9.8, 1);
        stampDecal(ripples, _hp.x, _hp.z, 0, rand(0.8, 1.2));
        for (let k = 0; k < 5; k++) sparkles.spawn(_hp, _a.set(rand(-.4, .4), rand(0.5, 1.4), rand(-.4, .4)), sparkleCols[k % 5], rand(0.05, 0.09), rand(0.8, 1.5), 0.3, 0.9);
      } else {
        for (let k = 0; k < 12; k++) spray.spawn(_hp, _a.set(rand(-.5, .5), rand(0.4, 1.2), rand(-.8, .3)), sandCol, rand(0.02, 0.04), rand(0.3, 0.6), 9.8, 1);
      }
    }
    if (u > STANCE && Math.random() < dt * 9) { L.sole.getWorldPosition(_hp); sparkles.spawn(_hp, _a.set(rand(-.2, .2), rand(0, .4), rand(-.2, .2)), sparkleCols[(Math.random() * 5) | 0], rand(0.04, 0.07), rand(0.6, 1.2), -0.2, 0.8); }
  }
  unicorn.updateMatrixWorld(true);

  // horn sparkles
  hornTip.getWorldPosition(_hp);
  const nSp = dt * 55; for (let k = 0; k < nSp + (Math.random() < nSp % 1 ? 1 : 0); k++)
    sparkles.spawn(_hp, _a.set(rand(-.35, .35), rand(-.1, .45), rand(-.3, .3)), sparkleCols[(Math.random() * 5) | 0], rand(0.05, 0.11), rand(1.1, 2.2), -0.15, 0.75);

  // hair
  _wind.set(0.9, 0.1, -SPEED - 0.8);
  if (dt > 0) simulateHair(dt, _wind, simT);

  sparkles.update(dt, SPEED, simT); spray.update(dt, SPEED, simT);
  updateDecals(prints, dt, dz, 0.09, 0.006, true);
  updateDecals(ripples, dt, dz, 0.85, 0.07, false);

  updateCamera(real, simT);
  drawHair(simT, camera);
  sun.target.position.set(0, 1, 0); sun.position.copy(SUN_DIR).multiplyScalar(40);

  {
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(heatRT); renderer.setClearColor(0x000000, 1); renderer.clear();
    scene.overrideMaterial = heatMat; camera.layers.set(1);
    renderer.render(scene, camera);
    scene.overrideMaterial = null; camera.layers.set(0); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = true;
  }
  composer.render();
  if (first) { first = false; window.__started = true; document.getElementById('boot')!.classList.add('gone'); }
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2); heatRT.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
  retro.uniforms.uRes.value.set(w * PR, h * PR);
  camera.aspect = w / h; camera.fov = w / h < 0.8 ? 55 : 40; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize(); retro.uniforms.uMode.value = 1; [bloom.strength, bloom.radius, bloom.threshold] = BLOOM[1]; setShot(0);
cam.yaw = cam.tYaw; cam.pitch = cam.tPitch; cam.dist = cam.tDist; cam.ty = cam.tTy;
// warm up the hair so it starts settled
for (let i = 0; i < 40; i++) { unicorn.updateMatrixWorld(true); simulateHair(1 / 60, new V3(0.7, 0.35, -SPEED - 0.8), i / 60); }
step();
