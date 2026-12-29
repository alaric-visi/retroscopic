// Warp threads that run in under the silk, sweep up behind it, and shiver as each pulse goes by.
const float FLOOR = -470.0;
const float BACK = -780.0;
const float BEND = 520.0;          // radius of the sweep from floor to wall
const float SPACING = 17.0;

vec3 warpThread(float x, float s){
  float run = 1500.0, quarter = BEND*TAU*0.25;
  float at = s*(run + quarter + 1500.0);
  if (at < run) return vec3(x, FLOOR, BACK + BEND + run - at);
  at -= run;
  if (at < quarter){
    float turn = at/BEND;
    return vec3(x, FLOOR + BEND*(1.0 - cos(turn)), BACK + BEND*(1.0 - sin(turn)));
  }
  return vec3(x, FLOOR + BEND + at - quarter, BACK);
}

void main(){
  float s = float(gl_VertexID/2)/float(LOOM_JOINTS - 1);
  float seed = hash11(float(gl_InstanceID)*3.1);
  float x = (float(gl_InstanceID) - 0.5*float(LOOM_THREADS) + 0.8*seed)*SPACING;
  vec3 place = warpThread(x, s);
  vec3 way = normalize(warpThread(x, s + 0.004) - warpThread(x, s - 0.004));
  vec3 off = vec3(0, way.z, -way.y);                          // away from the surface the threads lie in

  float away = distance(place, uMiddle.xyz);
  float d = away/900.0;
  float pulse = pulseAt(1.0 + d);
  float swell = sin(x*0.006 + uTime*0.5)*sin(s*17.0 - uTime*0.35 + x*0.0021);
  place += off*(12.0*swell + pulse*16.0*sin(uTime*38.0 + float(gl_InstanceID)*2.4));

  float side = float(gl_VertexID & 1)*2.0 - 1.0;
  float share = ribbon(place, way, 1.8, side);
  vec3 view = normalize(uEye.xyz - place);
  vec3 toSilk = normalize(uMiddle.xyz - place);
  float glint = hairLight(way, view, toSilk);
  float bead = pow(0.5 + 0.5*sin(s*(150.0 + 60.0*seed) - uTime*(0.6 + seed) + seed*90.0), 26.0);
  float reach = exp(-sq(away/900.0));
  float light = (0.03 + reach*(0.26 + 1.3*glint + 2.4*bead))*(0.4 + 1.2*hash11(seed*777.0)) + 0.05*(0.5 + 0.5*swell)*glint + 0.55*pulse*exp(-d*0.9);
  float ends = smoothstep(0.02, 0.22, s)*smoothstep(1.0, 0.75, s);
  vLight = vec2(light, 0.25*pulse*exp(-d) + 0.2*reach*bead)*ends*share;
}
