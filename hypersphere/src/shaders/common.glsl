// Shared by every shader, after the numbers in constants.ts.
// The order of this block must match writeFrameBlock in renderer.ts.
layout(std140) uniform Frame {
  mat4 uTurn[int(TRAIL_STEPS) + 2]; // the 4D rotation now, then at each earlier point on a trail
  vec2 uSceneSize; // pixels
  float uFocal;    // pixels covered by a length of one, seen from a distance of one
  float uTime;     // seconds
};

const float TAU = 6.2831853;
const float EYE_W = 1.6;    // the 4D eye, along the fourth axis
const float SPREAD = 3.8;   // the size of the 3D picture that the 4D eye sees
const float EYE_Z = 3.2;    // the 3D eye, just outside that picture
const float NEAREST = 0.1;
const float FARTHEST = 7.0;

/** From 4D to 3D: things nearer the 4D eye look bigger, just as in ordinary perspective. */
float nearness(vec4 q){ return SPREAD/(EYE_W - q.w); }
vec3 flatten4(vec4 q){ return q.xyz*nearness(q); }

/** Which way, and how fast, the flattened point moves when `q` moves by `step`. */
vec3 flattenStep(vec4 q, vec4 step){ return (step.xyz + q.xyz*step.w/(EYE_W - q.w))*nearness(q); }

/** From 3D to the screen. The third axis points at the viewer and the second points down. */
float distanceTo(vec3 p){ return EYE_Z - p.z; }
vec2 toPixels(vec3 p){ return vec2(p.x, -p.y)*uFocal/distanceTo(p); }
vec4 toScreen(vec3 p){
  float d = distanceTo(p);
  float depth = ((FARTHEST + NEAREST)*d - 2.0*FARTHEST*NEAREST)/(FARTHEST - NEAREST);
  return vec4(toPixels(p)/(uSceneSize*0.5)*d, depth, d);
}
/** The same, moved sideways by some pixels. */
vec4 toScreen(vec3 p, vec2 pixels){
  vec4 place = toScreen(p);
  return place + vec4(pixels/(uSceneSize*0.5)*place.w, 0.0, 0.0);
}

/** Far things are dimmer. */
float air(vec3 p){ return mix(0.55, 1.1, smoothstep(6.2, 0.4, distanceTo(p))); }

/** A ring of the Hopf fibration: `torus` picks the torus, `ring` the ring on it, `turn` the place on the ring. */
vec4 onRing(float torus, float ring, float turn){
  return vec4(cos(torus)*vec2(cos(turn + ring), sin(turn + ring)), sin(torus)*vec2(cos(turn - ring), sin(turn - ring)));
}

float hash(vec3 p){
  p = fract(p*0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y)*p.z);
}
