// Shared by every shader. Distances are in metres. The order of this block must match writeFrameBlock in renderer.ts.
layout(std140) uniform Frame {
  vec3 uRight;   float uTime;    // which way the camera's sides face; seconds
  vec3 uUp;      float uAspect;  // width over height
  vec3 uForward; float uFocal;   // focal length, in half screen heights
  vec3 uEye;
  vec2 uSceneSize;               // pixels
};

const float TAU = 6.2831853;
const float QUARTER = TAU/4.0;

// ---- wave tables: both numbers must match waves.ts ----
const int TABLE_SIZE = 256;
const int TABLES = 3;
const float PATCH[TABLES] = float[](211.0, 29.0, 4.1); // width of sea covered by each
const vec2 WIND = normalize(vec2(-0.85, -0.5));

/** Turns a place so that x runs down the wind. */
vec2 downWind(vec2 p){ return vec2(dot(p, WIND), dot(p, vec2(-WIND.y, WIND.x))); }

/** Direction and closeness of the waves kept at one place in a table. The second half holds those that run backwards. */
vec2 waveNumber(ivec2 at, int table){
  return vec2(at - TABLE_SIZE*ivec2(greaterThanEqual(at, ivec2(TABLE_SIZE/2))))*TAU/PATCH[table];
}

// ---- light ----
const vec3 SUN = normalize(vec3(-0.279, 0.0302, -0.960));  // the middle of the disc, just above the horizon
const vec3 SUNLIGHT = normalize(SUN + vec3(0.0, 0.035, 0.0)); // the middle of the part that shows

/** Where a direction lies in the picture of the sky. The square root spends most of it near the horizon. */
vec2 heavensAt(vec3 dir){
  return vec2(atan(dir.x, -dir.z)/TAU + 0.5, sqrt(max(asin(clamp(dir.y, 0.0, 1.0)), 0.0)/QUARTER));
}

// ---- camera ----
const float NEAREST = 0.5;
/** A place given relative to the eye, to the screen. Depth reaches 1 only infinitely far away. */
vec4 project(vec3 seen){
  float away = dot(seen, uForward);
  return vec4(dot(seen, uRight)*uFocal/uAspect, dot(seen, uUp)*uFocal, away - 2.0*NEAREST, away);
}

// ---- random numbers ----
float hash(vec2 p){
  vec3 q = fract(vec3(p.xyx)*0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y)*q.z);
}
vec3 hash3(float n){ return vec3(hash(vec2(n, 1.7)), hash(vec2(n, 41.3)), hash(vec2(n, 93.1))); }

/** Smooth, from -1 to 1. */
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f*f*(3.0 - 2.0*f);
  return -1.0 + 2.0*mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// ---- noise looked up instead of worked out: see billows.frag.glsl ----
uniform sampler3D uBillows;
const float NOISE_CELLS = 16.0; // bumps across the block

/** Two smooth noises from -1 to 1, with bumps one apart. */
vec2 noises(vec2 p, float layer){
  return textureLod(uBillows, vec3(p/NOISE_CELLS, layer), 0.0).ba*2.0 - 1.0;
}
