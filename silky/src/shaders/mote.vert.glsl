// Dust, mostly near the silk, stirred by its passing.
out vec2 vLight;
void main(){
  float id = float(gl_VertexID);
  vec3 seed = hash31(id);
  vec3 room = vec3(uStage.x*2.5, uStage.y*2.5, 1100.0);
  vec3 wander = vec3(sin(uTime*0.21 + seed.y*TAU), sin(uTime*0.17 + seed.z*TAU), cos(uTime*0.19 + seed.x*TAU));
  vec3 place = (fract(seed + vec3(0.0, uTime*(0.002 + 0.006*seed.x), 0.0)) - 0.5)*room + wander*22.0;
  vec3 from = place - uMiddle.xyz;
  float away = length(from);
  float pulse = pulseAt(away/420.0);
  place += from/max(away, 1.0)*pulse*26.0;

  gl_Position = uViewProj*vec4(place, 1.0);
  float grain = 0.9 + 2.4*pow(hash11(id + 77.0), 8.0);
  float size = grain*uStage.z/gl_Position.w;
  gl_PointSize = max(size, 1.5);
  float twinkle = 0.55 + 0.45*sin(uTime*(0.8 + 2.0*seed.z) + seed.x*90.0);
  float light = (0.10 + 1.1*exp(-away/260.0) + 0.9*pulse*exp(-away/600.0))*twinkle*min(1.0, sq(size/1.5));
  vLight = vec2(light, 0.35*light*exp(-away/300.0));
}
