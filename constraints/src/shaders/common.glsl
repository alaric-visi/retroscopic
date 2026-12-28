// Shared by every shader, after the constants from composition.ts.
// The block's layout must match writeFrameBlock() in renderer.ts.
layout(std140) uniform Frame {
  mat4 uViewProj;
  vec4 uEye;          // xyz, w = seconds
  vec4 uMotion;       // angles: orbit of the sites, spin of inward and outward vortices, breathing
  vec4 uScreen;       // x = pixels per unit, one unit from the eye
};
#define uTime uEye.w

const float GOLDEN_ANGLE = 2.39996323;

float hash11(float n){
  n = fract(n * 0.1031);
  n *= n + 33.33;
  return fract(2.0 * n * n);
}

vec2 direction(float angle){ return vec2(cos(angle), sin(angle)); }

// Moves a unit-ball vertex into place, facing `normal`, stretched along it by `height`.
vec3 orient(vec3 ball, vec3 normal, float height){
  vec3 side = normalize(cross(normal, abs(normal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  return side*ball.x + cross(normal, side)*ball.y + normal*ball.z*height;
}
