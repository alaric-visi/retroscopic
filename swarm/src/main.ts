import { createContext, type GL } from './gl';
import { Orbit, pointUnder } from './orbit';
import { Quality, displayRatio } from './quality';
import { Renderer, type Alarm } from './renderer';
import { COUNTS } from './shared';

const LONGEST_STEP_MS = 50; // a hidden tab resumes where it left off
const ALARM_SECONDS = 5;
const CLOCK_WRAPS = 3600; // seconds. The shaders' numbers grow too coarse for smooth wingbeats if it never does
const SHADES_BLEND = 4; // per second

function start(canvas: HTMLCanvasElement): void {
  const gl = createContext(canvas);
  if (!gl) {
    showNotice('This piece needs WebGL2 with floating-point images.');
    return;
  }
  // A GPU reset (more likely when memory is tight) would otherwise leave a dead canvas.
  canvas.addEventListener('webglcontextlost', event => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  try {
    run(canvas, gl, new Renderer(gl));
  } catch (error) {
    if (gl.isContextLost()) return; // the page reloads when it comes back
    console.error(error);
    showNotice('This graphics chip could not run the piece.');
  }
}

function run(canvas: HTMLCanvasElement, gl: GL, renderer: Renderer): void {
  const quality = new Quality();
  let alarms: readonly Alarm[] = [];
  let shades = randomShades();
  let wanted = shades;
  let seconds = 0;
  let last = performance.now();

  const orbit = new Orbit(canvas, (x, y) => {
    const place = pointUnder(orbit.view(canvas.width / canvas.height), x, y);
    alarms = [{ place, age: 0 }, ...alarms].slice(0, COUNTS.ALARMS);
    wanted = randomShades();
  });

  const frame = (): void => {
    if (gl.isContextLost()) return;
    const now = performance.now();
    const elapsedMs = now - last;
    const elapsed = Math.min(elapsedMs, LONGEST_STEP_MS) / 1000;
    last = now;
    seconds = (seconds + elapsed) % CLOCK_WRAPS;

    quality.record(elapsedMs);
    orbit.advance(elapsed);
    alarms = alarms.map(({ place, age }) => ({ place, age: age + elapsed })).filter(({ age }) => age < ALARM_SECONDS);
    const blend = 1 - Math.exp(-SHADES_BLEND * elapsed);
    shades = [shades[0] + (wanted[0] - shades[0]) * blend, shades[1] + (wanted[1] - shades[1]) * blend];

    const dot = fitToWindow(canvas);
    renderer.resize(canvas.width, canvas.height, quality.sceneScale(canvas.width, canvas.height));
    const view = orbit.view(canvas.width / canvas.height);
    renderer.render({ seconds, elapsed, view, alarms, shades }, quality.detail, dot);
    requestAnimationFrame(frame);
  };

  frame(); // the first one runs here, so that start() can report a failure
}

/** The original picked two colours at random. On a one-colour scope that comes to two brightnesses. */
const randomShades = (): readonly [number, number] => [Math.random(), Math.random()];

/** Returns how many canvas pixels make one page pixel. */
function fitToWindow(canvas: HTMLCanvasElement): number {
  const cssWidth = Math.max(1, window.innerWidth);
  const cssHeight = Math.max(1, window.innerHeight);
  const ratio = displayRatio(cssWidth, cssHeight, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.floor(cssWidth * ratio));
  const height = Math.max(1, Math.floor(cssHeight * ratio));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return ratio;
}

function showNotice(message: string): void {
  const notice = document.createElement('p');
  notice.className = 'notice';
  notice.textContent = message;
  document.body.replaceChildren(notice);
}

const canvas = document.getElementById('canvas');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('#canvas is missing');
start(canvas);
