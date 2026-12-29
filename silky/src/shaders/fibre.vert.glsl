// Loose curls of silk, floating.
vec3 curl(vec3 seed, float s){
  float a = s*(2.0 + 4.0*seed.x) + seed.y*TAU + uTime*0.15;
  return vec3(cos(a)*(8.0 + 14.0*seed.z), sin(a*0.7 + seed.x*TAU)*16.0, sin(a)*10.0)
    + (hash31(seed.x*911.0) - 0.5)*70.0*s;
}
void main(){
  vec3 seed = hash31(float(gl_InstanceID) + 40.0);
  vec3 more = hash31(float(gl_InstanceID) + 4000.0);
  float s = float(gl_VertexID/2)/float(FIBRE_JOINTS - 1);
  vec3 room = vec3(uStage.x*2.4, uStage.y*2.4, 900.0);
  vec3 drift = vec3(5.0*sin(uTime*0.1 + seed.x*TAU), 5.0 + 6.0*seed.y, 0.0)*uTime;
  vec3 home = (fract(seed + drift/room) - 0.5)*room - vec3(0, 0, 60.0);
  vec3 place = home + curl(more, s);
  vec3 way = normalize(curl(more, s + 0.02) - curl(more, s) + 1e-4);

  float side = float(gl_VertexID & 1)*2.0 - 1.0;
  float share = ribbon(place, way, 0.8, side);
  vec3 view = normalize(uEye.xyz - place);
  float away = distance(place, uMiddle.xyz);
  float shine = hairLight(way, view, LAMP) + hairLight(way, view, normalize(uMiddle.xyz - place))*exp(-away/330.0)*2.0;
  float light = (0.05 + 0.5*shine + 0.6*pulseAt(away/420.0)*exp(-away/500.0))*sin(s*TAU*0.5);
  vLight = vec2(light, 0.1*light)*share;
}
