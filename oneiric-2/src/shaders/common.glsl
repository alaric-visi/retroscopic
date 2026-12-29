// Shared by every shader. The order of this block must match writeFrameBlock in renderer.ts.
const int FLOWERS = 3;        // must match pose.ts
const int MAX_RIPPLES = 8;    // this and RIPPLE_LIFE must match visitor.ts
const float RIPPLE_LIFE = 5.5; // seconds that a click gives light
const float SHAKING = 3.5;     // seconds that it shakes the shape
const float RIPPLE_SPEED = 2.1;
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
  float uNerve;     // brightness of the nerve inside the knot
  vec3 uCursor;     // the place in the world under the pointer
  float uStir;      // how fast the pointer is moving
  vec4 uRipples[MAX_RIPPLES];  // place, age
  vec4 uKnot;                  // slide, lift, swell, spin
  vec4 uLastKnot;              // the same, one frame ago
  mat3 uFlowerAxes[FLOWERS];    // the way each flower faces is the middle column
  vec4 uFlower[FLOWERS];        // place, size
  mat3 uLastFlowerAxes[FLOWERS];
  vec4 uLastFlower[FLOWERS];
  vec3 uOpen;                  // how far each of the three flowers has opened
  float uBreath;               // how swollen everything is
};

const float TAU = 6.2831853;
const float FAR = 60.0; // the depth given to the sky
const vec3 ROOM = vec3(3.9, 2.4, 3.9); // half the size of the space the two blocks cover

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

/** How much of the ring of a click is at a place. `sharpness` is how thin the ring is. */
float ringAt(vec3 p, vec4 ripple, float sharpness){
  float off = (length(p - ripple.xyz) - ripple.w*RIPPLE_SPEED)*sharpness;
  return exp(-off*off);
}
