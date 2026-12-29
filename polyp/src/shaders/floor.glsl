// The sea floor: low dunes, with pebbles and small buds lying on them.
uniform sampler3D uGrain;

const float LITTER = 0.24; // nothing on the floor is taller than this
const float BARE = 2.1;    // nothing lies nearer to the polyp than this
const float CELL = 0.52;   // one thing lies in each square of this size, or nothing

/** Two smooth noises from 0 to 1, with bumps one apart. */
vec2 noises(vec3 p){
  vec3 i = floor(p), f = fract(p);
  return textureLod(uGrain, (i + f*f*(3.0 - 2.0*f) + 0.5)/GRAIN_SIZE, 0.0).rg;
}

float dunes(vec2 p){ return 0.035*sin(p.x*1.3 + sin(p.y*0.9)*1.2)*sin(p.y*1.1 + 0.7); }

/** The thing lying near a place. `height` is how far the place is above the sand. */
Shape litter(vec3 p, float height){
  vec2 cell = floor(p.xz/CELL), middle = (cell + 0.5)*CELL;
  Shape s = Shape(FAR, PEBBLE, vec3(0.0), vec2(0.0), 1.0);
  if (length(middle) < BARE + 0.75*CELL) return s; // nothing lies where the polyp melts into the floor
  vec3 seed = vec3(hash(vec3(cell, 1.0)), hash(vec3(cell, 4.0)), hash(vec3(cell, 9.0)));
  if (seed.z < 0.30) return s;
  s.id = seed.zx;
  vec2 off = p.xz - middle - (seed.xy - 0.5)*0.30*CELL;
  vec3 q = vec3(off.x, height, off.y);
  float away = length(q) - 0.21;
  if (away > 0.04){ s.d = away; return s; } // not near enough for its exact shape to matter
  if (seed.z > 0.84){
    s.part = BUD;
    float size = 0.07 + 0.06*seed.x, breath = 1.0 + 0.05*sin(uOoze*5.0 + seed.y*TAU);
    s.local = (q - vec3(0.0, size*0.6, 0.0))/size;
    float mouth = length(s.local - vec3(0.0, 1.05, 0.0)) - 0.55;
    s.d = -smin(-(length(s.local) - breath + 0.06*cos(atan(q.z, q.x)*8.0)), mouth, 0.15)*size;
  } else {
    vec3 wide = vec3(0.13, 0.060, 0.095)*(0.45 + 0.7*seed.x*seed.x);
    float c = cos(seed.y*TAU), sn = sin(seed.y*TAU);
    s.local = vec3(c*q.x + sn*q.z, q.y, c*q.z - sn*q.x)/wide;
    s.d = (length(s.local) - 1.0)*wide.y;
  }
  return s;
}

Shape floorAt(vec3 p){
  Shape s = Shape(p.y - FLOOR - dunes(p.xz), SAND, p, vec2(0.0), 1.0);
  if (p.y > FLOOR + LITTER + 0.05) return s;
  Shape thing = litter(p, s.d);
  float d = smin(s.d, thing.d, 0.03);
  if (thing.d < s.d) s = thing;
  s.d = d;
  return s;
}
