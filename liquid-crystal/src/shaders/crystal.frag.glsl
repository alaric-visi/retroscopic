// The original formula: 40 short steps into a folded crystal. What comes out is how deep each
// point is, and, new here, exactly how steeply that depth changes.
in vec2 vUv;
out vec4 fragColor; // depth, slope along x, slope along y, depth after one step (which never jumps)

const int STEPS = 40;
const float STRETCH = 2.2;
const float FOLD_Z = 2.0;
const float WRAP = 7.0;

/** x of each row is a coordinate; y and z are how fast it changes across the screen. */
void swapIfLess(inout vec3 a, inout vec3 b){ if (a.x < b.x){ vec3 held = a; a = b; b = held; } }

void main(){
  vec2 place = placeAt(vUv + uCrystalJitter, uView);
  float pace = 1.0/(0.7*uFold.z*uFold.z*uFold.z + 0.001);
  vec3 depth = vec3(0.0);
  float smoothDepth = 0.0;
  for (int i = 0; i < STEPS; i++){
    vec3 x = vec3(place.x, 1.0, 0.0);
    vec3 y = vec3(place.y, 0.0, 1.0);
    vec3 z = vec3(depth.x + uFold.w, depth.yz);
    for (int fold = 0; fold < 3; fold++){
      if (x.x < 0.0) x = -x;
      if (y.x < 0.0) y = -y;
      if (z.x < 0.0) z = -z;
      swapIfLess(x, y);
      swapIfLess(x, z);
      swapIfLess(y, z);
      x = x*STRETCH - vec3(uFold.x, 0.0, 0.0);
      y = y*STRETCH - vec3(uFold.y, 0.0, 0.0);
      z = z*STRETCH - vec3(FOLD_Z, 0.0, 0.0);
    }
    float far = length(vec3(x.x, y.x, z.x));
    vec2 slope = (x.x*x.yz + y.x*y.yz + z.x*z.yz)/max(far, 1e-4);
    depth += vec3(mod(far, WRAP), slope)*pace;
    if (i == 0) smoothDepth = far*pace;
  }
  fragColor = vec4(depth, smoothDepth);
}
