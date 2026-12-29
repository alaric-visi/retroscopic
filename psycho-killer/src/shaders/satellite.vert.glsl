// Beads in orbit around each bulb: more of a stir around the larger values.
void main(){
  int node = gl_InstanceID/SATELLITES;
  Spoke spoke = spokeOf(node);
  vec3 seed = hash31(float(gl_InstanceID)*1.7 + 11.0);
  mat3 frame = frameAlong(normalize(seed - 0.5));
  float angle = seed.x*TAU + uTime*(0.8 + 1.4*seed.y)*sign(seed.z - 0.5);
  vec3 offset = frame*vec3(direction(angle), 0.0)*spoke.bulb*(1.45 + 0.35*seed.z);
  placeBall(spoke.to + offset, (0.8 + 0.9*abs(spoke.value))*spoke.size);
  vLight = vec2(0.6, 0.55 + 0.5*heatOf(spoke.value));
}
