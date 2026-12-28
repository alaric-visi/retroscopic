interface Particle {
  el: HTMLDivElement;
  d: number;
  tx: number;
  ty: number;
  cx: number;
  cy: number;
  pulseScale: number | null;
}

const ROWS = 13, COLS = 13;
const CELL = 14, GAP = 8, STEP = CELL + GAP;
const GW = COLS * STEP, GH = ROWS * STEP;
const COUNT = ROWS * COLS;

let vw = window.innerWidth  * 0.5;
let vh = window.innerHeight * 0.5;

const grid = document.getElementById('grid')!;
grid.style.width  = GW + 'px';
grid.style.height = GH + 'px';

const particles: Particle[] = [];
const baseScale: number[] = [], baseOpacity: number[] = [];
const cR = (ROWS - 1) / 2, cC = (COLS - 1) / 2;
const maxD = Math.sqrt(cR * cR + cC * cC);

for (let i = 0; i < COUNT; i++) {
  const row = Math.floor(i / COLS);
  const col = i % COLS;

  const dr = row - cR, dc = col - cC;
  const d  = Math.sqrt(dr * dr + dc * dc) / maxD;

  const sc  = 2 + (1 - d) * 3;
  const op  = 0.12 + (1 - d) * 0.88;
  const lum = Math.round(18 + (1 - d) * 77);
  const gr  = (0.8 + (1 - d) * 7.2).toFixed(1);

  baseScale[i]   = sc;
  baseOpacity[i] = op;

  const el = document.createElement('div');
  el.className = 'p';
  el.style.width      = CELL + 'px';
  el.style.height     = CELL + 'px';
  el.style.left       = (col * STEP) + 'px';
  el.style.top        = (row * STEP) + 'px';
  el.style.background = 'hsl(210,85%,' + lum + '%)';
  el.style.boxShadow  = '0 0 ' + gr + 'px rgba(100,170,255,.85)';
  el.style.zIndex     = String(Math.round(COUNT * (1 - d)));
  el.style.opacity    = String(op);
  el.style.transform  = 'translate(-50%,-50%) translate(0px,0px) scale(' + sc + ')';
  /* offset left/top by half cell so transform-origin works from true centre */
  el.style.left       = (col * STEP + CELL * 0.5) + 'px';
  el.style.top        = (row * STEP + CELL * 0.5) + 'px';

  grid.appendChild(el);
  particles.push({ el: el, d: d, tx: 0, ty: 0, cx: 0, cy: 0, pulseScale: null });
}

let curX = 0, curY = 0;

function easeInOutExpo(t: number) {
  if (t === 0) return 0;
  if (t === 1) return 1;
  t *= 2;
  return t < 1
    ? 0.5 * Math.pow(2, 10 * (t - 1))
    : 0.5 * (2 - Math.pow(2, -10 * (t - 1)));
}
function easeInOutQuad(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

const FOLLOW_MIN = 0.04;   /* centre particles — fastest  */
const FOLLOW_MAX = 0.012;  /* edge particles  — slowest   */

function followSpeed(d: number) {
  return FOLLOW_MIN + (FOLLOW_MAX - FOLLOW_MIN) * d;
}

function pulse() {
  particles.forEach((p, i) => {
    const delay = Math.round(p.d * 400);
    const sc    = baseScale[i];
    const op    = baseOpacity[i];
    const el    = p.el;

    setTimeout(() => {
      /* burst outward */
      el.style.transition = 'opacity 0.15s ease-out, filter 0.15s ease-out';
      el.style.opacity    = '1';
      p.pulseScale        = sc * 2.5;

      setTimeout(() => {
        /* settle back */
        el.style.transition = 'opacity 0.6s ease-in-out, filter 0.6s ease-in-out';
        el.style.opacity    = String(op);
        p.pulseScale        = null;
      }, 160);
    }, delay);
  });
}

let lastPulseCycle = -1;
let autoStart = performance.now();
let autoActive = true;

function autoX(e: number) {
  const dur = 6000;
  const t   = (e % dur) / dur;
  const dir = (Math.floor(e / dur) % 2 === 0) ? 1 : -1;
  const pos = (dir === 1) ? easeInOutExpo(t) : 1 - easeInOutExpo(t);
  return ((pos * 2 - 1) * vw * 0.4 + Math.sin(e * 0.0007) * vw * 0.2) / 1.5;
}
function autoY(e: number) {
  const dur = 2000;
  const t   = (e % dur) / dur;
  const dir = (Math.floor(e / dur) % 2 === 0) ? 1 : -1;
  const pos = (dir === 1) ? easeInOutQuad(t) : 1 - easeInOutQuad(t);
  return ((pos * 2 - 1) * vh * 0.4 + Math.cos(e * 0.00012) * vh * 0.2) / 1.5;
}

function tick(now: number) {
  if (autoActive) {
    const elapsed = now - autoStart;
    curX = autoX(elapsed);
    curY = autoY(elapsed);

    const cycle = Math.floor(elapsed / 6000);
    if (cycle > lastPulseCycle) { lastPulseCycle = cycle; pulse(); }
  }

  for (let i = 0; i < COUNT; i++) {
    const p  = particles[i];
    const sp = followSpeed(p.d);
    p.cx   = lerp(p.cx, curX, sp);
    p.cy   = lerp(p.cy, curY, sp);

    const sc = p.pulseScale ?? baseScale[i];

    p.el.style.transform =
      'translate(-50%,-50%) translate(' + p.cx.toFixed(2) + 'px,' +
      p.cy.toFixed(2) + 'px) scale(' + sc + ')';
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
setTimeout(pulse, 200);

let idleTimer: number | undefined;

function onMove(e: MouseEvent | TouchEvent) {
  const ev = 'touches' in e ? e.touches[0] : e;
  if (!ev) return;
  autoActive = false;
  clearTimeout(idleTimer);
  curX = (ev.pageX - vw) / 1.5;
  curY = (ev.pageY - vh) / 1.5;
  idleTimer = window.setTimeout(() => {
    autoActive = true;
    autoStart  = performance.now() - 200; /* slight offset to avoid jump */
    lastPulseCycle = -1;
  }, 1500);
}

document.addEventListener('mousemove',  onMove);
document.addEventListener('touchmove',  onMove, { passive: true });
document.addEventListener('touchstart', onMove, { passive: true });

window.addEventListener('resize', () => {
  vw = window.innerWidth  * 0.5;
  vh = window.innerHeight * 0.5;
});
