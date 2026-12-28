// Shared by every shader. Layout must match writeFrame() in renderer.ts.
layout(std140) uniform Frame {
  mat4 uViewProj;
  vec4 uEye;          // xyz, w = time
  vec4 uLight;        // xyz, w = wake
  vec4 uWarp;         // xyz = pointer in the scene, w = pull strength
  vec4 uShape;        // x = strut radius, y = active clicks, z = pixels per unit at distance 1
  vec4 uRayX;         // camera basis, scaled so ray = uRayZ + ndc.x*uRayX + ndc.y*uRayY
  vec4 uRayY;
  vec4 uRayZ;
  vec4 uClicks[8];    // xy = position, z = age, w = energy
  vec4 uVerts[48];    // 24-cell then its dual: xyz, w = nearness in the 4th dimension
};
#define uTime uEye.w
#define uWake uLight.w
#define uRadius uShape.x

const float TAU = 6.28318530718;
const float STRUCT_SCALE = 6.5;   // also in cell24.ts

float hash21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 clickCentre(int i){ return vec3(uClicks[i].xy * 4.5, 0.0); }

// How far the pointer and click shockwaves push a point of the structure.
vec3 displacement(vec3 p){
  vec3 toPoint = p - uWarp.xyz;
  vec3 push = toPoint * uWarp.w * exp(-length(toPoint) * (0.65 / STRUCT_SCALE));
  vec3 shock = vec3(0.0);
  for (int i = 0; i < int(uShape.y); i++){
    vec3 d = p - clickCentre(i);
    float r = length(d);
    float age = uClicks[i].z;
    float wave = sin(r*3.2 - age*5.5) * exp(-age*0.55 - r*0.32);
    shock -= d / (r + 0.5) * wave * uClicks[i].w * 0.6;
  }
  // Soft limit: stacked clicks would otherwise fold struts through themselves.
  return push + shock / (1.0 + 1.5*length(shock));
}

// Two fixed-point steps solve "where does this point land once displaced".
vec3 deform(vec3 p){ return p + displacement(p + displacement(p)); }

// The same for a point on a line, plus the direction the bent line now runs in.
vec3 deformAlong(vec3 p, vec3 dir, out vec3 bentDir){
  const float STEP = 0.02;
  vec3 near = p + displacement(p);
  vec3 push = displacement(near);
  bentDir = normalize(dir*STEP + displacement(near + dir*STEP) - push);
  return p + push;
}

// The bright ring that expands from each click. Evaluated per vertex: it is
// smooth, and per pixel it would cost a loop for every layer of glass.
float clickGlow(vec3 p){
  float glow = 0.0;
  for (int i = 0; i < int(uShape.y); i++){
    float age = uClicks[i].z;
    float d = (length(p - clickCentre(i)) - age*2.1) * 2.0;
    glow += exp(-d*d - age*0.4) * uClicks[i].w;
  }
  return glow;
}

float fogAt(float dist){ return exp(-dist * 0.10); }

#ifdef FRAGMENT   // screen-space derivatives only exist in fragment shaders
// Repeating line of the given width (0..1 of a period), anti-aliased. Once lines
// get thinner than a pixel it fades to their average instead of shimmering.
float gridLine(float x, float width){
  float w = fwidth(x);
  float d = abs(fract(x - 0.5) - 0.5);
  float line = 1.0 - smoothstep(width*0.5 - w*0.5, width*0.5 + w*0.5, d);
  return mix(line, width, smoothstep(0.3, 0.9, w));
}
#endif
