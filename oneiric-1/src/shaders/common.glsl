// Shared by every shader. The order of this block must match writeFrameBlock in renderer.ts.
const int FOLDS = 6;          // these three must match pose.ts
const int MOONS = 3;
const int TRAIL_POINTS = 16;
const int MAX_RIPPLES = 8;    // this and RIPPLE_LIFE must match visitor.ts
const float RIPPLE_LIFE = 5.5; // seconds that a click gives light
const float SHAKING = 3.0;     // seconds that it shakes the shape
const float GRAIN_SIZE = 32.0; // must match renderer.ts

layout(std140) uniform Frame {
  mat3 uView;       // turns view directions into world directions
  mat3 uLastView;   // the same, one frame ago
  vec3 uEye;
  float uTime;      // seconds
  vec3 uLastEye;
  float uFrame;     // 0 to 255, repeating
  vec2 uSceneSize;  // pixels
  vec2 uJitter;     // where in its cell this frame samples, in uv units
  float uLens;      // half the height of the picture, at a distance of one
  float uHasHistory; // 0 on the first frame after a change of size
  float uWake;      // 0 to 1: how awake the sculpture is
  float uRippleCount;
  vec3 uKey;        // where the main light is
  float uBeat;      // brightness of the heart
  vec3 uCursor;     // the place in the world under the pointer
  float uStir;      // how fast the pointer is moving
  vec4 uRipples[MAX_RIPPLES];     // place, age
  mat3 uFoldTurn[FOLDS];          // turns and enlarges
  vec4 uFoldSize[FOLDS];          // offset, octahedron, ring, scale so far
  mat3 uMoonTurn[MOONS];
  vec4 uMoon[MOONS];              // place, size
  vec4 uMoonStep[MOONS];          // how far each has moved since the last frame
  vec4 uTrail[MOONS*TRAIL_POINTS]; // where each moon has been, newest first
};

const float TAU = 6.2831853;
const float FAR = 60.0; // the depth given to the sky
const vec3 ROOM = vec3(4.4, 3.0, 4.4); // half the size of the space the two blocks cover

/** Screen position (0 to 1) to a view ray, and back. */
vec3 viewRay(vec2 uv){ return vec3((uv*2.0 - 1.0)*vec2(uSceneSize.x/uSceneSize.y, 1.0)*uLens, 1.0); }
vec2 project(vec3 view){ return view.xy/(view.z*uLens)*vec2(uSceneSize.y/uSceneSize.x, 1.0)*0.5 + 0.5; }

/** How wide one scene pixel is at a distance of one. */
float pixelAngle(){ return 2.0*uLens/uSceneSize.y; }

/** Light is carried between frames squeezed into 0 to 1, so that one very bright sample cannot flicker. */
vec2 squeeze(vec2 light){ return light/(1.0 + light); }
vec2 unsqueeze(vec2 light){ return light/max(1.0 - light, 0.02); }

float hash(vec3 p){
  p = fract(p*0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y)*p.z);
}
vec3 hash3(float n){ return vec3(hash(vec3(n, 1.7, 4.1)), hash(vec3(n, 8.3, 2.9)), hash(vec3(n, 5.5, 9.2))); }

/** Whether any click is still shaking the shape. The newest is last. */
bool shaken(){ return uRippleCount > 0.0 && uRipples[int(uRippleCount) - 1].w < SHAKING; }

/** How brightly a click still shows. */
float strength(float age){ return max(1.0 - age/RIPPLE_LIFE, 0.0); }
