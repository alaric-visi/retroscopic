// The sculpture as a distance: a folded lattice, the block it is set in, and the bodies in orbit.
uniform sampler3D uGrain;

const float LATTICE = 0.0; // the parts of a shape
const float BLOCK = 1.0;
const float MOON = 2.0;

struct Shape {
  float d;      // distance to the surface
  float part;
  float level;  // which fold, or which moon
  float scale;  // how much larger than life the local place is
  vec3 local;   // the place as the ornament sees it
};

/** Two smooth noises from 0 to 1, with bumps one apart. */
vec2 noises(vec3 p){
  vec3 i = floor(p), f = fract(p);
  return textureLod(uGrain, (i + f*f*(3.0 - 2.0*f) + 0.5)/GRAIN_SIZE, 0.0).rg;
}

float sdBox(vec3 p, vec3 b){
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5*(b - a)/k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0 - h);
}
float smax(float a, float b, float k){ return -smin(-a, -b, k); }

/** An eight-sided stone with a ring through it. */
float jewel(vec3 q, float stone, float ring){
  vec3 a = abs(q);
  float octahedron = (a.x + a.y + a.z - stone)*0.57735;
  float torus = length(vec2(length(q.xy) - 0.65, q.z)) - ring;
  return smin(octahedron, torus, 0.10);
}

/** Space bulges under the pointer, sways as the piece wakes, and is shaken by clicks. */
vec3 warped(vec3 p){
  vec3 fromCursor = p - uCursor;
  p -= fromCursor*0.16*exp(-length(fromCursor)*0.7)*(1.0 + min(uStir, 0.3)*6.0);
  for (int i = 0; i < int(uRippleCount); i++){
    float age = uRipples[i].w;
    if (age > SHAKING) continue; // its light lasts longer, but it no longer moves anything
    vec3 away = p - uRipples[i].xyz;
    float d = length(away);
    p += away/(d + 1e-3)*sin(d*3.0 - age*5.0)*exp(-age*0.6 - d*0.35)*0.35*smoothstep(0.0, 0.25, age)*smoothstep(SHAKING, 1.0, age);
  }
  float bend = sin(length(p)*0.35 + uTime*0.05)*0.35*uWake;
  float s = sin(bend), c = cos(bend);
  return vec3(c*p.x + s*p.z, p.y, c*p.z - s*p.x);
}

const float WINDOW = 0.84; // width of one window and its frame

/** A place on the walls as the nearest window sees it: across, up, and how far it is from the middle of the block. */
vec3 inWindow(vec3 p){
  vec2 wall = abs(p.x) > abs(p.z) ? vec2(p.z, abs(p.x)) : vec2(p.x, abs(p.z));
  vec2 pane = vec2(wall.x, p.y);
  return vec3(pane - WINDOW*clamp(round(pane/WINDOW), vec2(-2.0, -1.0), vec2(2.0, 1.0)), wall.y);
}

/** The openings of a rose window: petals around an eye. They open as the piece wakes. */
float petals(vec2 q){
  float r = length(q), sector = TAU/8.0;
  float turn = atan(q.y, q.x);
  turn -= sector*round(turn/sector);
  vec2 petal = vec2(cos(turn), abs(sin(turn)))*r - vec2(0.215, 0.0);
  float open = mix(0.050, 0.068, uWake);
  float leaf = length(petal*vec2(0.62, 1.0)) - open;
  float outer = length(abs(q) - 0.335) - open*0.55; // a small hole in each corner
  return min(min(leaf, r - open*1.25), outer);
}

/** The walls: a hollow box, open above and below in a cross, pierced by windows. */
float block(vec3 p){
  float d = sdBox(p, vec3(2.55, 1.25, 2.55)) - 0.05;
  d = smax(d, -sdBox(p, vec3(2.32, 1.02, 2.32)), 0.08);
  d = smax(d, -sdBox(p, vec3(2.2, 2.6, 1.0)), 0.12);
  d = smax(d, -sdBox(p, vec3(1.0, 2.6, 2.2)), 0.12);
  float worn = noises(p*1.7 + uTime*0.02).x;
  d += worn*0.05*(0.5 + 0.5*uWake);
  if (d > 0.3) return d;
  vec3 window = inWindow(p);
  float r = length(window.xy);
  float dish = smoothstep(0.36, 0.30, r)*0.07;                                      // each window is set back,
  float mouldings = 0.012*cos(r*95.0)*smoothstep(0.27, 0.31, r)*smoothstep(0.42, 0.38, r); // inside a turned frame
  return smax(d + dish - mouldings, -petals(window.xy), 0.015);
}

Shape sculpture(vec3 world){
  vec3 p = warped(world), q = p;
  Shape s = Shape(1e5, LATTICE, 0.0, 1.0, p);
  for (int i = 0; i < FOLDS; i++){
    vec4 size = uFoldSize[i];
    q = uFoldTurn[i]*(abs(q) - size.x);
    float d = jewel(q, size.y, size.z)/size.w;
    if (d < s.d) s = Shape(d, LATTICE, float(i), size.w, q);
  }

  // The stone is cut back around every jewel, and further back the more awake the piece is.
  float gap = mix(0.045, 0.12, uWake);
  float walls = smax(block(p), gap - s.d, 0.03);
  if (walls < s.d) s = Shape(walls, BLOCK, 0.0, 1.0, p);

  // A hollow in the middle for the heart.
  float hollow = 0.62 - length(p);
  s.d = smax(s.d, hollow, 0.08);

  for (int i = 0; i < MOONS; i++){
    vec3 m = world - uMoon[i].xyz;
    float size = uMoon[i].w, reach = length(m) - size*1.9;
    if (reach > s.d) continue;
    m = uMoonTurn[i]*m/size;
    float stone = (abs(m.x) + abs(m.y) + abs(m.z) - 1.0)*0.57735;
    vec3 tip = abs(m);
    tip = tip.x > tip.y ? tip : tip.yxz;
    tip = tip.x > tip.z ? tip : tip.zyx;
    tip.x -= 1.12;
    float rings = min(length(vec2(length(m.xy) - 1.45, m.z)), length(vec2(length(m.yz) - 1.62, m.x))) - 0.055;
    float d = min(min(stone, (abs(tip.x) + tip.y + tip.z - 0.26)*0.57735), rings)*size;
    if (d < s.d) s = Shape(d, MOON, float(i), 1.0/size, m);
  }
  return s;
}
