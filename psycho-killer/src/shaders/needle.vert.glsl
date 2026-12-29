// Compass needles. Around the vectors they show the pull between words; in the transformation, where it sends each point.
out vec2 vLight;

const float LAYER = -70.0;

vec2 pull(vec2 p){
  vec2 sum = vec2(0.0);
  for (int i = 0; i < WORDS; i++){
    vec2 d = p - uWordPlace[i].xy;
    float charge = i % 2 == 0 ? 1.0 : -1.0;
    sum += charge*uWordRight[i].w*d/(dot(d, d) + 2500.0);
  }
  return sum;
}

vec2 wave(vec2 p){
  return vec2(sin(uClock*0.012 + p.x*0.01 + p.y*0.005), cos(uClock*0.012 + p.y*0.01 + p.x*0.005));
}

void main(){
  vec2 half2 = uStage.xy*1.15;
  int columns = int(ceil(sqrt(float(NEEDLES)*half2.x/half2.y)));
  int rows = NEEDLES/columns;
  vec2 cell = vec2(float(gl_InstanceID % columns) + 0.5, float(gl_InstanceID/columns) + 0.5);
  vec2 p = (cell/vec2(float(columns), float(rows))*2.0 - 1.0)*half2;

  vec2 field = pull(p), swirl = wave(p);
  vec2 way = normalize(field/(length(field) + 1e-4)*uPhase.x + swirl*uPhase.w + vec2(1e-4, 0.0));
  float strength = uPhase.x*smoothstep(0.02, 0.9, length(field)) + uPhase.w*(0.25 + 0.4*length(swirl));
  float flash = shock(p);
  float reach = (5.0 + 8.0*strength + 8.0*flash)*step(gl_InstanceID < columns*rows ? 0.0 : 1.0, 0.5);

  // Tail, two shoulders and head, as a strip.
  int corner = gl_VertexID;
  float along = corner == 0 ? -1.0 : corner == 3 ? 1.0 : 0.25;
  float across = corner == 1 ? 1.0 : corner == 2 ? -1.0 : 0.0;
  p += way*along*reach + vec2(-way.y, way.x)*across*1.7;
  float run = 0.7 + 0.5*sin(dot(cell, vec2(0.21, 0.13)) - uTime*2.2);
  float light = strength*run*(0.14 + 0.75*(along*0.5 + 0.5)) + flash*0.6;
  vLight = vec2(light, 0.25*light*step(0.5, along) + flash*0.3);
  gl_Position = uViewProj*vec4(p, LAYER + 60.0*flash, 1.0);
}
