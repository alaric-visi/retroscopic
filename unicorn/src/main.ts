import { Scene, WebGLRenderer } from 'three';
import { world } from './materials';
import { Pipeline } from './pipeline';
import { addProps } from './props';
import { Quality, displayRatio } from './quality';
import { WORLD_LENGTH } from './shared';
import { addBeach } from './beach';
import { createSky } from './skydome';
import { Splashes } from './splashes';
import { SPEED } from './unicorn/gait';
import { Unicorn } from './unicorn/unicorn';
import { View } from './view';

const MAX_FRAME_SECONDS = 0.05;

function start(canvas: HTMLCanvasElement): void {
  const renderer = new WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pipeline = new Pipeline(renderer, reducedMotion), quality = new Quality(), view = new View(canvas);
  const scenes = { scene: new Scene(), shadows: new Scene(), mirror: new Scene() };
  const unicorn = new Unicorn(scenes);
  addBeach(scenes.scene);
  addProps(scenes.scene);
  const splashes = new Splashes(scenes.scene);
  scenes.scene.add(createSky());

  const fit = (): void => {
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
    renderer.setPixelRatio(displayRatio(width, height, devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    view.fit(width, height);
  };
  fit();
  addEventListener('resize', fit);

  let last = performance.now(), time = 0;
  const frame = (): void => {
    requestAnimationFrame(frame);
    const now = performance.now(), elapsed = now - last, dt = Math.min(elapsed / 1000, MAX_FRAME_SECONDS);
    last = now;
    time += dt;
    quality.record(elapsed);
    const scale = quality.sceneScale(canvas.width, canvas.height);
    pipeline.resize(canvas.width * scale, canvas.height * scale);
    world.uTime.value = time;
    world.uScroll.value = (world.uScroll.value + SPEED * dt) % WORLD_LENGTH;
    splashes.begin(dt, time, world.uScroll.value);
    unicorn.gait.update(dt, time, splashes.landed, splashes.airborne);
    unicorn.update(dt, time);
    splashes.update(SPEED, unicorn.hornTip, unicorn.nostrils);
    view.update(dt, time);
    pipeline.iris = view.iris;
    pipeline.render(scenes, view.camera);
  };
  frame();
  if (import.meta.env.DEV) Object.assign(window, { __view: view, __unicorn: unicorn });

  // A graphics reset, more likely when memory is tight, would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextrestored', () => location.reload());
}

const canvas = document.getElementById('c');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('The canvas is missing');
start(canvas);
