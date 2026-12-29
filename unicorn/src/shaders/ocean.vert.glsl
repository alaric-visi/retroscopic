// The sea: swell offshore, and waves that steepen, curl and break as they near the beach.
out vec3 vAt;
out vec3 vNormal;
out vec4 vSurf;               // height, foam on the breaking face, foam trailing behind, how far the crest is out

const float SPACING = 10.0, PACE = 2.1;      // metres between breakers, metres a second

// Sideways and upward movement of the surface. `foam` = fresh, trailing.
vec3 swell(vec2 at, inout vec2 foam, out float crestAt){
  float along = at.y + uScroll, out_ = max(at.x - SHORE, 0.0);
  float bend = 1.7*sin(along*TAU/64.0) + 0.9*sin(along*TAU/25.6 + 2.0) + 0.35*sin(along*TAU/8.0 + 0.7);
  float phase = (out_ + PACE*uTime + bend)/SPACING, number = floor(phase);
  float behind = (phase - number - 0.5)*SPACING;            // metres seaward of the crest
  crestAt = out_ - behind;
  float grows = smoothstep(30.0, 9.5, crestAt)*smoothstep(1.0, 5.0, crestAt);
  float size = 0.80 + 0.30*sin(along*TAU/32.0 + number*2.7) + 0.14*sin(along*TAU*46.0/WORLD_LENGTH + number*5.1);
  float steep = smoothstep(17.0, 9.0, crestAt), broken = smoothstep(9.6, 6.4, crestAt);
  float high = 0.80*grows*size*(1.0 - 0.5*broken);
  float width = behind < 0.0 ? mix(1.9, 0.72, steep) : mix(2.6, 1.9, steep);
  float shape = exp(-behind*behind/(width*width));
  float curl = steep*(1.0 - 0.65*broken);
  float churn = broken*0.10*sin(along*TAU*579.0/WORLD_LENGTH + number*3.0 + uTime*5.0)*sin(behind*6.0 - uTime*4.0);
  vec3 move = vec3(-high*curl*0.75*shape*shape, high*shape*(1.0 + churn), 0.0);
  foam = vec2(broken*smoothstep(-1.5, -0.5, behind)*exp(-max(behind, 0.0)*0.9)*grows*1.4, broken*smoothstep(7.5, 0.0, behind)*step(-0.2, behind)*smoothstep(0.6, 3.0, crestAt));
  foam.x += steep*(1.0 - broken)*smoothstep(0.72, 1.0, shape)*0.7*smoothstep(0.7, -0.2, behind)*grows;

  float offshore = smoothstep(4.0, 34.0, out_);
  for (int i = 0; i < 5; i++){
    float f = float(i), length_ = 23.0/(1.0 + f*0.95), tall = 0.26*pow(0.62, f)*offshore;
    vec2 way = normalize(vec2(-1.0, sin(f*2.4)*0.62));
    float turns = floor(way.y/length_*WORLD_LENGTH)/WORLD_LENGTH;            // whole waves along the beach
    float angle = TAU*(at.x*way.x/length_ + along*turns) - uTime*sqrt(9.8*TAU/length_)*0.62 + f*1.7;
    move += vec3(-way.x*cos(angle)*tall*0.8, sin(angle)*tall, -way.y*cos(angle)*tall*0.8);
  }
  float edge = out_ - (shoreEdge(along) - SHORE);
  move.y += 0.012 + 0.05*smoothstep(0.0, 3.0, edge) + 0.20*smoothstep(3.0, 26.0, edge);
  return move;
}
void main(){
  vec2 at = position.xz, foam, unused;
  float crest, ignore, e = 0.05 + 0.01*length(at);
  vec3 here = swell(at, foam, crest);
  vec3 outward = vec3(e, 0.0, 0.0) + swell(at + vec2(e, 0.0), unused, ignore) - here;
  vec3 along = vec3(0.0, 0.0, e) + swell(at + vec2(0.0, e), unused, ignore) - here;
  vNormal = normalize(cross(along, outward));
  if (vNormal.y < 0.0) vNormal = -vNormal;
  vAt = vec3(at.x, 0.0, at.y) + here;
  vSurf = vec4(here.y, foam, crest);
  gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.0);
}
