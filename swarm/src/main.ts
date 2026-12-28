import { swarmBackground } from 'threejs-toys';

const randomColor = () => Math.random() * 0xffffff;

// The original page also passed a `color` option here, but threejs-toys has no
// such option (it reads `colors`), so the swarm starts with the library's own
// random palette until the first click.
const bg = swarmBackground({
  el: document.getElementById('app')!,
  eventsEl: document.body,
  gpgpuSize: 256,
  geometry: 'default'
});

bg.three.camera.position.set(0, 0, 200);

document.body.addEventListener('click', () => {
  bg.setColors([randomColor(), randomColor()]);
});
