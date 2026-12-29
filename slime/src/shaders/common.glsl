// Shared by every shader, after the numbers from shared.ts.
// The block's layout must match writeFrameBlock() in renderer.ts.
layout(std140) uniform Frame {
  vec4 uEye;        // xyz, w = seconds
  vec4 uForward;    // xyz, w = how far the flow has got
  vec4 uRight;      // from the middle of the picture to its right edge, one unit from the eye
  vec4 uUp;         // the same, to its top edge
  vec4 uMap;        // the part of the world on the map: middle, then size
  vec4 uFinger;     // xy, z = how hard it presses
};
#define uTime uEye.w
#define uFlow uForward.w

const float TAU = 6.28318531;
const float WARP = 1.4;              // how far the original formula drags the slime about
const vec3 LAMP = normalize(vec3(-0.50, 0.52, 0.80));

vec2 mapUv(vec2 p){ return (p - uMap.xy)/uMap.zw + 0.5; }
vec2 worldAt(vec2 uv){ return (uv - 0.5)*uMap.zw + uMap.xy; }

float sq(float x){ return x*x; }

float hash11(float n){
  n = fract(n*0.1031);
  n *= n + 33.33;
  return fract(2.0*n*n);
}
vec3 hash32(vec2 p){
  vec3 q = fract(p.xyx*vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz)*q.zyx);
}

// Smooth reading (B-spline) of an image, or of one of its smaller copies.
vec4 smoothly(sampler2D image, vec2 uv, int copy){
  vec2 size = vec2(textureSize(image, copy));
  float lod = float(copy);
  vec2 at = uv*size - 0.5, f = fract(at);
  at -= f;
  vec2 g = 1.0 - f;
  vec2 w0 = g*g*g/6.0, w3 = f*f*f/6.0;
  vec2 w1 = 2.0/3.0 - 0.5*f*f*(2.0 - f), w2 = 1.0 - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3;
  vec2 lo = (at - 0.5 + w1/a)/size, hi = (at + 1.5 + w3/b)/size;
  return a.y*(a.x*textureLod(image, lo, lod) + b.x*textureLod(image, vec2(hi.x, lo.y), lod))
       + b.y*(a.x*textureLod(image, vec2(lo.x, hi.y), lod) + b.x*textureLod(image, hi, lod));
}

// ---- bubbles in the froth. Each is (x, y, age in seconds, seed). ----

float bubbleLife(vec4 b){ return 5.0 + 13.0*hash11(b.w*7919.0); }
float bubblePopping(vec4 b){ return smoothstep(bubbleLife(b) - 0.10, bubbleLife(b), b.z); }
float bubbleRadius(vec4 b){
  float full = 0.010 + 0.062*pow(hash11(b.w*3571.0), 5.0) + 0.012*hash11(b.w*1277.0);
  return full*smoothstep(0.0, 0.4*bubbleLife(b), b.z);
}
// Corners of a unit square, for sprites.
#define CORNER (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1))*2.0 - 1.0)
