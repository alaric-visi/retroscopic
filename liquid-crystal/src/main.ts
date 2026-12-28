import * as THREE from 'three';
import vertexShader from './shaders/vertex.glsl?raw';
import fragmentShader from './shaders/fragment.glsl?raw';

const U = <T>(value: T) => ({ value });

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const mat = new THREE.ShaderMaterial({
    uniforms: {
        time:       U(0.0),
        res:        U(new THREE.Vector2(window.innerWidth, window.innerHeight)),
        uvScale:    U(1.4),
        uvOffX:     U(0.00),
        uvOffY:     U(0.5),
        depthStep:  U(0.75),
        rotSpeed:   U(0.00000001),
        outerIter:  U(40),
        innerIter:  U(3),
        sInit:      U(0.7),
        minFold:    U(1.2),
        foldStr:    U(2.2),
        foldOff:    U(3.5),
        foldBX:     U(0.65),
        foldBY:     U(1.40),
        foldBZ:     U(2.00),
        modScale:   U(7.00),
        sLogMul:    U(0.2),
        brightness: U(440.0),
        hueOff:     U(0.78),
        hueScale:   U(.55),
        satMult:    U(0.50),
    },

    vertexShader,

    fragmentShader,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

const ANIM_DEFS = [
    { key: 'depthStep', min: 0.175, max: 0.8,  freq: 1.0,  phase: 0.00 },
    { key: 'foldBX',    min: 1.10,  max: 3.20, freq: 0.5,  phase: 1.05 },
    { key: 'foldBY',    min: 4.85,  max: 6.00, freq: 0.4,  phase: 2.09 },
    { key: 'foldOff',   min: 4.00,  max: 5.75, freq: 0.5,  phase: 3.14 },
    { key: 'hueOff',    min: 0.00,  max: 1.00, freq: 0.45, phase: 4.19 },
    { key: 'hueScale',  min: 1.20,  max: 4.00, freq: 0.15, phase: 5.24 },
];

const ANIM_SPEED = 0.03;
const clock = new THREE.Clock();
let animTime = 0;

(function animate(){
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    animTime += delta * ANIM_SPEED;
    mat.uniforms.time.value = clock.elapsedTime;

    for (const def of ANIM_DEFS) {
        const t   = (Math.sin(animTime * def.freq * Math.PI * 2 + def.phase) + 1) / 2;
        const val = def.min + (def.max - def.min) * t;
        mat.uniforms[def.key].value = val;
    }
    renderer.render(scene, camera);
})();

window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    mat.uniforms.res.value.set(window.innerWidth, window.innerHeight);
});
