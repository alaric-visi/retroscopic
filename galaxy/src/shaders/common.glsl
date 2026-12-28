// Shared by every shader. The order of this block must match writeFrameBlock in renderer.ts.
layout(std140) uniform Frame {
  mat3 uView;       // turns view directions into world directions
  mat3 uLastView;   // the same, one frame ago
  vec2 uSceneSize;  // pixels
  vec2 uJitter;     // where in its cell this frame samples, in uv units
  float uTime;      // seconds
  float uFrame;     // 0 to 255, repeating
  float uFade;      // 0 to 1 at start-up
};

const float TAU = 6.2831853;
const float CAMERA_DISTANCE = 16.0; // from the centre of the galaxy
const float SIGHT = 25.0;           // how far the camera sees into the gas

uniform sampler3D uGuide;
const float GUIDE_REACH = 16.0; // the guide covers this far from the centre, each way

vec3 fromGuide(vec3 uvw){ return (uvw*2.0 - 1.0)*GUIDE_REACH; }

/** Roughly how much light the space around a point gives off. */
float richness(vec3 p){ return texture(uGuide, p/GUIDE_REACH*0.5 + 0.5).r; }

float shortEdge(){ return min(uSceneSize.x, uSceneSize.y); }

/** Screen position (0 to 1) to a view ray, and back. */
vec3 viewRay(vec2 uv){ return vec3((uv - 0.5)*uSceneSize/shortEdge(), 1.0); }
vec2 project(vec3 view){ return view.xy/view.z*shortEdge()/uSceneSize + 0.5; }

/** Four independent random numbers from 0 to 1 (PCG4D). */
vec4 random4(uvec4 v){
  v = v*1664525u + 1013904223u;
  v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z;
  v ^= v >> 16u;
  v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z;
  return vec4(v)/4294967295.0;
}

vec3 onSphere(vec2 random){
  float z = random.x*2.0 - 1.0;
  float turn = random.y*TAU;
  return vec3(sqrt(1.0 - z*z)*vec2(cos(turn), sin(turn)), z);
}
