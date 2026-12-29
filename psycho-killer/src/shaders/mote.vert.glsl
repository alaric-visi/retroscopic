// The neighbours of the words. Each has a place in every phase, and drifts from one to the next.
out vec2 vLight;

float bell(float a, float b){ return sqrt(-2.0*log(max(a, 1e-4)))*cos(b*TAU); }

// Two thin rings around the word, like Saturn's. One in three is dust between the words.
vec3 ringed(int word, vec3 seed, vec3 more){
  float angle = seed.x*TAU + uTime*(0.10 + 0.22*(1.0 - seed.y));
  if (more.x < 0.33) return vec3((seed.yz*2.0 - 1.0)*uStage.xy*1.1, -150.0 + 260.0*more.y) + 8.0*sin(uTime*0.4*more + seed*TAU);
  float band = more.x < 0.72 ? 1.21 : 1.31;
  float reach = uWordRight[word].w*(band + 0.05*(seed.y - 0.5) + 0.012*bell(more.y, more.z));
  return uWordPlace[word].xyz + wordFrame(word)*vec3(direction(angle)*reach, bell(more.y, more.z)*3.0)*uWordPlace[word].w;
}

// All of space, thicker near the word.
vec3 scattered(int word, vec3 seed, vec3 more){
  vec3 wide = vec3((seed.xy*2.0 - 1.0)*uStage.xy*1.2, mix(-170.0, 160.0, seed.z));
  vec3 near = uWordPlace[word].xyz + vec3(bell(seed.x, seed.y), bell(seed.y, seed.z), -0.6 - abs(bell(seed.z, seed.x)))*95.0; // behind the dial
  return mix(wide, near, step(0.45, more.x)) + 9.0*sin(uTime*(0.3 + 0.5*more) + seed*TAU);
}

vec3 clustered(int cluster, vec3 seed, vec3 more){
  float turn = uTime*0.10*(seed.z - 0.3);
  vec3 p = vec3(bell(seed.x, seed.y), bell(seed.y, seed.z), bell(seed.z, more.x))*0.40;
  p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn))*p.xz;
  return uCluster[cluster].xyz + p*min(1.0, 0.97/length(p))*uCluster[cluster].w;
}

// Two winding arms that follow the turning words.
vec3 swirled(vec3 seed, vec3 more){
  float reach = 0.10 + 1.05*sqrt(seed.x);
  float angle = floor(more.x*2.0)*TAU*0.5 - reach*4.2 + uClock*0.006 + bell(seed.y, seed.z)*0.20/reach;
  return vec3(direction(angle)*reach*uStage.xy, bell(seed.z, more.y)*26.0 - 40.0 + 60.0*(1.0 - reach));
}

void main(){
  float id = float(gl_VertexID);
  vec3 seed = hash31(id*0.731 + 1.0), more = hash31(id*1.373 + 77.0);
  int word = gl_VertexID % WORDS;
  int cluster = more.z < 0.06 ? 2 : word/2;
  vec3 p = ringed(word, seed, more)*uPhase.x + scattered(word, seed, more)*uPhase.y
    + clustered(cluster, seed, more)*uPhase.z + swirled(seed, more)*uPhase.w;
  float flash = shock(p.xy);
  p.z += 90.0*flash*seed.x;

  float twinkle = 0.55 + 0.45*sin(uTime*(1.0 + 3.0*more.y) + id);
  float bright = pow(more.y, 6.0);
  float size = 1.3 + (2.6 - 1.6*uPhase.x)*bright;
  float pixels = size*uStage.z/max(viewDepth(p), 1.0);
  gl_Position = uViewProj*vec4(p, 1.0);
  gl_PointSize = max(pixels*2.0, 1.5);
  float crowded = 1.0 - 0.3*uPhase.x; // the rings are dense enough
  float light = (0.22 + 0.9*bright)*twinkle*crowded*min(pixels*pixels, 1.0) + flash;
  vLight = vec2(light, light*(0.15 + 0.5*bright));
}
