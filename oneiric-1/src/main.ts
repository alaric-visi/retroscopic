import vsSrc from './shaders/vertex.glsl?raw';
import fsSrc from './shaders/fragment.glsl?raw';

const canvas = document.getElementById('c') as HTMLCanvasElement;
function getContext(): WebGL2RenderingContext {
  const context = canvas.getContext('webgl2', { antialias:false, depth:false, stencil:false, powerPreference:'high-performance' });
  if (!context) {
    document.body.innerHTML = '<div style="color:#fff;font-family:sans-serif;padding:40px;">WebGL2 is required for this piece.</div>';
    throw new Error('WebGL2 is not available');
  }
  return context;
}
const gl = getContext();

function resize(){
  const scale = 0.6; // Downscale to improve performance
  const w = Math.floor(window.innerWidth * scale);
  const h = Math.floor(window.innerHeight * scale);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w; canvas.height = h;
  }
}
window.addEventListener('resize', resize);
resize();

function compile(type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)){
    console.error(gl.getShaderInfoLog(sh));
  }
  return sh;
}
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)){
  console.error(gl.getProgramInfoLog(prog));
}
gl.useProgram(prog);

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

const uRes = gl.getUniformLocation(prog, 'uRes');
const uTime = gl.getUniformLocation(prog, 'uTime');
const uMouse = gl.getUniformLocation(prog, 'uMouse');
const uMouseVel = gl.getUniformLocation(prog, 'uMouseVel');
const uBloomState = gl.getUniformLocation(prog, 'uBloomState');
const uClickEnergy = gl.getUniformLocation(prog, 'uClickEnergy[0]');
const uClickPos = gl.getUniformLocation(prog, 'uClickPos[0]');
const uClickTime = gl.getUniformLocation(prog, 'uClickTime[0]');

// ---------- interaction state ----------
let mouseTarget = [0,0];
let mouseSmooth = [0,0];
let mousePrevSmooth = [0,0];
let mouseVelSmooth = [0,0];

const MAX_CLICKS = 8;
let clickEnergy = new Float32Array(MAX_CLICKS);
let clickPos = new Float32Array(MAX_CLICKS*2);
let clickTime = new Float32Array(MAX_CLICKS);
let clickSlot = 0;

// persistent evolving "wakefulness" — grows with interaction, never fully resets
let wakefulness = 0.05;
let interactionScore = 0; // accumulates over the session

window.addEventListener('mousemove', (e)=>{
  const x = (e.clientX / window.innerWidth)*2 - 1;
  const y = -((e.clientY / window.innerHeight)*2 - 1);
  mouseTarget = [x,y];
  interactionScore += 0.0008;
  hideHint();
}, {passive:true});

window.addEventListener('touchmove', (e)=>{
  if (e.touches.length>0){
    const t0 = e.touches[0];
    const x = (t0.clientX / window.innerWidth)*2 - 1;
    const y = -((t0.clientY / window.innerHeight)*2 - 1);
    mouseTarget = [x,y];
    interactionScore += 0.0008;
  }
}, {passive:true});

function spawnClick(nx: number, ny: number){
  clickEnergy[clickSlot] = 1.0;
  clickPos[clickSlot*2] = nx;
  clickPos[clickSlot*2+1] = ny;
  clickTime[clickSlot] = performance.now()/1000.0;
  clickSlot = (clickSlot+1) % MAX_CLICKS;
  interactionScore += 0.06;
  hideHint();
}

window.addEventListener('mousedown', (e)=>{
  const x = (e.clientX / window.innerWidth)*2 - 1;
  const y = -((e.clientY / window.innerHeight)*2 - 1);
  spawnClick(x,y);
});
window.addEventListener('touchstart', (e)=>{
  if (e.touches.length>0){
    const t0 = e.touches[0];
    const x = (t0.clientX / window.innerWidth)*2 - 1;
    const y = -((t0.clientY / window.innerHeight)*2 - 1);
    spawnClick(x,y);
  }
}, {passive:true});

const hintEl = document.getElementById('hint');
let hintHidden = false;
function hideHint(){
  if (!hintHidden && hintEl){
    hintHidden = true;
    setTimeout(()=>{ hintEl.classList.add('fade'); }, 1800);
  }
}
setTimeout(hideHint, 9000);

const startTime = performance.now();
let lastFrame = startTime;

function frame(){
  resize();
  const now = performance.now();
  const dt = Math.min((now - lastFrame)/1000.0, 0.05);
  lastFrame = now;
  const t = (now - startTime)/1000.0;

  // smooth mouse
  mouseSmooth[0] += (mouseTarget[0]-mouseSmooth[0]) * Math.min(dt*4.0,1.0);
  mouseSmooth[1] += (mouseTarget[1]-mouseSmooth[1]) * Math.min(dt*4.0,1.0);
  const vx = (mouseSmooth[0]-mousePrevSmooth[0])/Math.max(dt,0.0001);
  const vy = (mouseSmooth[1]-mousePrevSmooth[1])/Math.max(dt,0.0001);
  mouseVelSmooth[0] += (vx*0.02 - mouseVelSmooth[0])*0.2;
  mouseVelSmooth[1] += (vy*0.02 - mouseVelSmooth[1])*0.2;
  mousePrevSmooth[0]=mouseSmooth[0]; mousePrevSmooth[1]=mouseSmooth[1];

  // decay click energies
  for (let i=0;i<MAX_CLICKS;i++){
    if (clickEnergy[i] > 0.0){
      clickEnergy[i] -= dt*0.18;
      if (clickEnergy[i] < 0.0) clickEnergy[i] = 0.0;
    }
  }

  // wakefulness evolves slowly toward a target derived from accumulated interaction,
  // and slowly decays so the piece can rest if left alone — but never fully resets,
  // giving the sense of a world remembering the viewer across the session.
  interactionScore *= 0.999; // slow forgetting
  const target = Math.min(0.15 + interactionScore*1.4, 1.0);
  wakefulness += (target - wakefulness) * Math.min(dt*0.5, 1.0);

  gl.viewport(0,0,canvas.width, canvas.height);
  gl.uniform2f(uRes, canvas.width, canvas.height);
  gl.uniform1f(uTime, t);
  gl.uniform2f(uMouse, mouseSmooth[0], mouseSmooth[1]);
  gl.uniform2f(uMouseVel, mouseVelSmooth[0], mouseVelSmooth[1]);
  gl.uniform1f(uBloomState, wakefulness);
  gl.uniform1fv(uClickEnergy, clickEnergy);
  gl.uniform2fv(uClickPos, clickPos);
  gl.uniform1fv(uClickTime, clickTime);

  gl.drawArrays(gl.TRIANGLES, 0, 3);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
