// Starlight fanning out through the openings of the cage, gathered along each line of sight.
in vec2 vUv;
out vec4 fragColor;
uniform mat4 uFromScreen;
uniform vec3 uEye;            // three's own cameraPosition is not the scene camera in a fullscreen pass

const float STEPS = 22.0;

// Where a ray enters and leaves a sphere at the origin; x > y when it misses.
vec2 sphere(vec3 from, vec3 along, float radius){
  float b = dot(from, along), h = b*b - dot(from, from) + radius*radius;
  return h < 0.0 ? vec2(1.0, -1.0) : -b + vec2(-1.0, 1.0)*sqrt(h);
}

void main(){
  vec4 far = uFromScreen * vec4(vUv*2.0 - 1.0, 1.0, 1.0);
  vec3 along = normalize(far.xyz/far.w - uEye);
  vec2 span = sphere(uEye, along, SHELL_RADIUS), cage = sphere(uEye, along, CAGE_RADIUS);
  if (cage.x < cage.y) span.y = cage.x;                  // beyond the cage, its own light hides the beams
  if (span.x >= span.y){ fragColor = vec4(0.0); return; }

  float stride = (span.y - span.x) / STEPS;
  float offset = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float sum = 0.0;
  for (float i = 0.0; i < STEPS; i++){
    vec3 p = uEye + along*(span.x + (i + offset)*stride);
    float r2 = dot(p, p);
    sum += cageLight(p) / (0.25 + r2) * smoothstep(SHELL_RADIUS*SHELL_RADIUS, 9.0, r2);
  }
  fragColor = vec4(sum*stride*starPulse(), 0.0, 0.0, 1.0);
}
