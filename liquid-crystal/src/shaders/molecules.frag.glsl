// The liquid: a sheet of rod-shaped molecules that prefer to lie the way their neighbours lie, are
// turned and carried by the flow, and push the flow in turn. Distances are in texels.
in vec2 vUv;
out vec4 fragColor; // which way they lie (as a doubled angle; its length is how well they agree), flow
uniform sampler2D uMolecules;
uniform float uStep;

const float STEP = 0.9;
const float STIFFNESS = 0.22;  // pull towards the neighbours
const float ORDER = 0.22;      // pull towards agreeing at all
const float PUSH = 0.06;      // how hard bent patches push the flow
const float DRAG = 0.965;
const float ALIGN = 0.35;

vec2 carried; // where the liquid here was one step ago

vec4 at(vec2 texels){ return texture(uMolecules, vUv + (carried + texels)/vec2(textureSize(uMolecules, 0))); }

vec4 start(){
  float angle = TAU*(texture(uMolecules, vUv).x + hash(floor(gl_FragCoord.xy/6.0)));
  return vec4(cos(angle), sin(angle), 0.0, 0.0)*0.6;
}

/** A few broad currents that never settle. Whole numbers of waves, so that the tile still matches up. */
vec2 currents(){
  float t = uStep/60.0;
  vec2 p = vUv*TAU;
  return vec2(sin(p.y + t*0.11) + 0.8*cos(2.0*p.y + p.x - t*0.17), sin(p.x*2.0 - t*0.13) + 0.8*cos(p.x + 2.0*p.y + t*0.09))*0.004;
}

void main(){
  if (uStep < 0.5){ fragColor = start(); return; }
  carried = vec2(0.0);
  carried = -at(vec2(0)).zw*STEP;
  vec4 l = at(vec2(-1, 0)), r = at(vec2(1, 0)), d = at(vec2(0, -1)), u = at(vec2(0, 1));
  vec4 here = at(vec2(0));
  vec4 around = (l + r + d + u)*0.2 + (at(vec2(-1, -1)) + at(vec2(1, -1)) + at(vec2(-1, 1)) + at(vec2(1, 1)))*0.05;
  vec4 dx = (r - l)*0.5, dy = (u - d)*0.5;

  vec2 flow = mix(here.zw, around.zw, 0.8)*DRAG;
  flow -= PUSH*STEP*vec2(dx.x + dy.y, dx.y - dy.x);
  flow += currents();
  flow = clamp(flow, -1.5, 1.5);

  vec2 lie = here.xy;
  float turn = dx.w - dy.z;
  vec2 stretch = vec2(dx.z - dy.w, dx.w + dy.z);
  lie += STEP*(turn*vec2(-lie.y, lie.x) + ALIGN*stretch + STIFFNESS*4.0*(around.xy - here.xy) + ORDER*(1.0 - dot(lie, lie))*lie);
  fragColor = vec4(lie/max(1.0, length(lie)/1.2), flow);
}
