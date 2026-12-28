import * as THREE from 'three';
import skyVertexShader from './shaders/sky.vert.glsl?raw';
import skyFragmentShader from './shaders/sky.frag.glsl?raw';
import waterVertexShader from './shaders/water.vert.glsl?raw';
import waterFragmentShader from './shaders/water.frag.glsl?raw';

const canvas = document.getElementById('c') as HTMLCanvasElement;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.5;
renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 1, 20000);

// Orbit controls
let isDragging = false, lastX = 0, lastY = 0;
let spherical = { theta: 0.3, phi: 1.1, radius: 110 };

function updateCamera() {
  camera.position.set(
    spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta),
    spherical.radius * Math.cos(spherical.phi),
    spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta)
  );
  camera.position.y = Math.max(camera.position.y, 5);
  camera.lookAt(0, 10, 0);
}
updateCamera();

canvas.addEventListener('mousedown', e => { isDragging = true; lastX = e.clientX; lastY = e.clientY; });
canvas.addEventListener('touchstart', e => { isDragging = true; lastX = e.touches[0].clientX; lastY = e.touches[0].clientY; });
window.addEventListener('mouseup', () => isDragging = false);
window.addEventListener('touchend', () => isDragging = false);
window.addEventListener('mousemove', e => {
  if (!isDragging) return;
  spherical.theta -= (e.clientX - lastX) * 0.005;
  spherical.phi = Math.max(0.1, Math.min(Math.PI * 0.48, spherical.phi + (e.clientY - lastY) * 0.005));
  lastX = e.clientX; lastY = e.clientY;
  updateCamera();
});
window.addEventListener('touchmove', e => {
  if (!isDragging) return;
  spherical.theta -= (e.touches[0].clientX - lastX) * 0.005;
  spherical.phi = Math.max(0.1, Math.min(Math.PI * 0.48, spherical.phi + (e.touches[0].clientY - lastY) * 0.005));
  lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
  updateCamera();
});

// Sky
const skyMat = new THREE.ShaderMaterial({
  uniforms: { sunDirection: { value: new THREE.Vector3() } },
  vertexShader: skyVertexShader,
  fragmentShader: skyFragmentShader,
  side: THREE.BackSide,
  depthWrite: false
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), skyMat));

const theta = Math.PI * (0.49 - 0.5);
const phi   = 2 * Math.PI * (0.205 - 0.5);
const sunDir = new THREE.Vector3(
  Math.cos(phi),
  Math.sin(phi) * Math.sin(theta),
  Math.sin(phi) * Math.cos(theta)
);
skyMat.uniforms.sunDirection.value.copy(sunDir);

const sunLight = new THREE.DirectionalLight(0xffcc66, 2.5);
sunLight.position.copy(sunDir).multiplyScalar(100);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x334466, 0.8));

// Water — all wave math in the fragment shader to avoid polygon grid artifacts
const waterGeo = new THREE.PlaneGeometry(10000, 10000, 1, 1);
waterGeo.rotateX(-Math.PI / 2);

const waterMat = new THREE.ShaderMaterial({
  uniforms: {
    time:         { value: 0 },
    sunDirection: { value: sunDir },
    sunColor:     { value: new THREE.Color(0xffcc44) },
    waterColor:   { value: new THREE.Color(0x001e0f) },
    cameraPos:    { value: new THREE.Vector3() },
  },
  vertexShader: waterVertexShader,
  fragmentShader: waterFragmentShader,
  transparent: true,
  side: THREE.FrontSide,
});

scene.add(new THREE.Mesh(waterGeo, waterMat));

function animate() {
  requestAnimationFrame(animate);
  const t = performance.now() * 0.001;
  waterMat.uniforms.time.value = t;
  waterMat.uniforms.cameraPos.value.copy(camera.position);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
