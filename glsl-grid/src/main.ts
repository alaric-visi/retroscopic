import * as THREE from 'three';
import vertexShader from './shaders/vertex.glsl?raw';
import fragmentShader from './shaders/fragment.glsl?raw';

const U = <T>(value: T) => ({ value });

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene  = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const mat = new THREE.ShaderMaterial({
    uniforms: {
        time:       U(0.0),
        res:        U(new THREE.Vector2(window.innerWidth, window.innerHeight)),
        fov:        U(1.2),
        maxSteps:   U(80),
        maxDist:    U(30.0),
        hitEps:     U(0.002),
        cellSize:   U(2.0),
        wallThick:  U(0.07),
        sphereR:    U(0.28),
        pillarR:    U(0.10),
        rotX:       U(0.0),
        rotY:       U(0.0),
        camZ:       U(0.0),
        hue1:       U(0.60),
        hue2:       U(0.55),
        edgePow:    U(4.0),
    },

    vertexShader,

    fragmentShader,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

let dragX = 0.0,  dragY = 0.0;
let velX  = 0.0,  velY  = 0.0;
let autoX = 0.0,  autoY = 0.0;
let isDragging  = false;
let lastMX = 0, lastMY = 0;
const DRAG_SENS  = 0.005;
const INERTIA    = 0.92;
const AUTO_SPEED = { x: 0.13, y: 0.09 };
let autoFrozen   = false;
let idleTimer    = 0;

let zoomDist  = 8.0;
let zoomVel   = 0.0;
const ZOOM_MIN        = 2.5;
const ZOOM_MAX        = 20.0;
const ZOOM_SENS_WHEEL = 0.0012;
const ZOOM_SENS_PINCH = 0.018;
const ZOOM_INERTIA    = 0.88;

const canvas = renderer.domElement;
canvas.style.cursor = 'grab';

canvas.addEventListener('mousedown', e => {
    isDragging = true;
    autoFrozen = true;
    idleTimer  = 0;
    velX = velY = 0;
    lastMX = e.clientX;
    lastMY = e.clientY;
    canvas.style.cursor = 'grabbing';
});
window.addEventListener('mousemove', e => {
    if (!isDragging) return;
    const dx = e.clientX - lastMX;
    const dy = e.clientY - lastMY;
    velY = dx * DRAG_SENS;
    velX = dy * DRAG_SENS;
    dragY += velY;
    dragX += velX;
    lastMX = e.clientX;
    lastMY = e.clientY;
});
window.addEventListener('mouseup', () => {
    isDragging = false;
    canvas.style.cursor = 'grab';
});

let lastTX = 0, lastTY = 0;
canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    isDragging = true;
    autoFrozen = true;
    idleTimer  = 0;
    velX = velY = 0;
    lastTX = e.touches[0].clientX;
    lastTY = e.touches[0].clientY;
}, { passive: false });
canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (!isDragging) return;
    const dx = e.touches[0].clientX - lastTX;
    const dy = e.touches[0].clientY - lastTY;
    velY = dx * DRAG_SENS;
    velX = dy * DRAG_SENS;
    dragY += velY;
    dragX += velX;
    lastTX = e.touches[0].clientX;
    lastTY = e.touches[0].clientY;
}, { passive: false });
canvas.addEventListener('touchend', e => {
    if (e.touches.length < 2) lastPinchDist = null;
    if (e.touches.length === 0) isDragging = false;
});

canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoomVel += e.deltaY * ZOOM_SENS_WHEEL * zoomDist * 0.3;
}, { passive: false });

let lastPinchDist: number | null = null;
canvas.addEventListener('touchmove', e => {
    if (e.touches.length !== 2) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const d  = Math.sqrt(dx*dx + dy*dy);
    if (lastPinchDist !== null) {
        zoomVel += (lastPinchDist - d) * ZOOM_SENS_PINCH;
    }
    lastPinchDist = d;
}, { passive: false });

const clock = new THREE.Clock();
let prevElapsed = 0;

(function animate(){
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();
    const dt = elapsed - prevElapsed;
    prevElapsed = elapsed;

    if (!isDragging) {
        dragX += velX;
        dragY += velY;
        velX  *= INERTIA;
        velY  *= INERTIA;

        const speed = Math.abs(velX) + Math.abs(velY);
        if (speed < 0.0001) {
            idleTimer++;
            if (idleTimer > 30) autoFrozen = false;
        } else {
            idleTimer = 0;
        }
    }

    if (!autoFrozen) {
        autoX += dt * AUTO_SPEED.x;
        autoY += dt * AUTO_SPEED.y;
    }

    const rotX = dragX + (autoFrozen ? 0 : Math.sin(autoX) * 0.55);
    const rotY = dragY + (autoFrozen ? 0 : autoY);

    mat.uniforms.time.value   = elapsed;
    mat.uniforms.rotX.value   = rotX;
    mat.uniforms.rotY.value   = rotY;
    zoomDist = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomDist + zoomVel));
    zoomVel *= ZOOM_INERTIA;
    mat.uniforms.camZ.value = -(zoomDist - 8.0) + Math.sin(elapsed * 0.07) * 0.6;

    mat.uniforms.wallThick.value = 0.04 + 0.03 * Math.sin(elapsed * 0.19);
    mat.uniforms.pillarR.value   = 0.08 + 0.04 * Math.sin(elapsed * 0.27 + 1.0);
    mat.uniforms.sphereR.value   = 0.22 + 0.08 * Math.sin(elapsed * 0.17 + 2.0);
    mat.uniforms.hue1.value      = 0.55 + 0.12 * Math.sin(elapsed * 0.05);
    mat.uniforms.hue2.value      = 0.50 + 0.15 * Math.cos(elapsed * 0.04);
    mat.uniforms.edgePow.value   = 3.0  + 2.0  * Math.sin(elapsed * 0.11);

    renderer.render(scene, camera);
})();

window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    mat.uniforms.res.value.set(window.innerWidth, window.innerHeight);
});
