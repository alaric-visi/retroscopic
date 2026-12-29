// Looking through the lit, hazy air.
uniform sampler2D uGlow;

const float HAZE = 0.0010;           // light scattered towards the eye, per unit
const float CROWD_HIDES = 0.00022;

// x = light from the lamp, y = light from lanterns, z = how much of what is behind still shows
vec3 airBetween(vec3 from, vec3 ray, float near, float far, int steps){
  float stride = (far - near)/float(steps);
  vec3 air = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < steps; i++){
    vec3 p = from + ray*(near + (float(i) + 0.5)*stride);
    vec3 glow = readGrid(uGlow, p).rgb;
    float inside = fall(GRID_HALF*0.72, GRID_HALF*1.02, length(p));
    air.xy += vec2(glow.b*lampAt(p)*1.3, glow.r*0.55)*inside*air.z*HAZE*stride;
    air.z *= exp(-(0.0004 + glow.g*CROWD_HIDES)*inside*stride);
  }
  return air;
}
