import * as THREE from 'three';
import vertexShader from './shaders/vertex.glsl?raw';
import fragmentShader from './shaders/fragment.glsl?raw';

const uniforms = {
    iGlobalTime: { value: 0.0 },
    iResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
};

const scene = new THREE.Scene();

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
camera.position.z = 1;

const geometry = new THREE.PlaneGeometry(2, 2);
const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
});

const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setClearColor(0x000000, 1);

const canvas = renderer.domElement;
canvas.style.position = 'fixed';
canvas.style.top = '0';
canvas.style.left = '0';
canvas.style.display = 'block';
document.body.appendChild(canvas);

function getViewportSize(): [number, number] {
    if (window.visualViewport) {
        return [window.visualViewport.width, window.visualViewport.height];
    }
    return [
        window.innerWidth || document.documentElement.clientWidth,
        window.innerHeight || document.documentElement.clientHeight
    ];
}

function resize() {
    const [w, h] = getViewportSize();
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.iResolution.value.set(w * dpr, h * dpr);
}

resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resize);
}
[100, 500, 1500].forEach((t) => setTimeout(resize, t));

const clock = new THREE.Clock();

function animate() {
    const delta = clock.getDelta();
    uniforms.iGlobalTime.value += Math.min(delta, 0.1);
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}

animate();
