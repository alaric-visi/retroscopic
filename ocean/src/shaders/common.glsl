// Shared by every shader. The order of this block must match writeFrameBlock in renderer.ts.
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
const float PATCH[TABLES] = float[](61.0, 7.3, 1.1); // width of sea covered by each, in units
const vec2 WIND = normalize(vec2(0.45, 1.0));

/** Direction and closeness of the waves kept at one place in a table. The second half holds those that run backwards. */
vec2 waveNumber(ivec2 at, int table){
  return vec2(at - TABLE_SIZE*ivec2(greaterThanEqual(at, ivec2(TABLE_SIZE/2))))*TAU/PATCH[table];
}

// ---- light ----
const vec3 MOON = normalize(vec3(0.20, 0.235, -1.0));

/** Black at the horizon to 1 overhead. The square root spends most of the picture near the horizon. */
vec2 heavensAt(vec3 dir){
  return vec2(atan(dir.x, -dir.z)/(2.0*QUARTER) + 0.5, sqrt(max(asin(clamp(dir.y, 0.0, 1.0)), 0.0)/QUARTER));
}

// ---- camera ----
const float NEAREST = 0.2;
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
