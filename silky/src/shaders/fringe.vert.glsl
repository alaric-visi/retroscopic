// Threads hanging from all four edges, gathered into knotted tassels.
const float BUNDLE = 9.0;

void main(){
  int edge = gl_InstanceID/STRANDS;
  float number = float(gl_InstanceID % STRANDS);
  float along = (number + 0.5)/float(STRANDS);
  float knot = (floor(number/BUNDLE) + 0.5)*BUNDLE/float(STRANDS);
  float s = float(gl_VertexID/2)/float(STRAND_JOINTS - 1);
  vec3 seed = hash31(float(gl_InstanceID));

  bool sideEdge = edge < 2;
  float end = float(edge & 1);
  vec2 uv = sideEdge ? vec2(end, along) : vec2(along, end);
  Silk silk = silkAt(uv);
  vec3 outward = normalize(sideEdge ? silk.across : silk.up)*(end*2.0 - 1.0);
  vec3 beside = sideEdge ? silk.up : silk.across;             // one step between cloth points
  vec3 front = normalize(cross(silk.across, silk.up));
  vec3 drift = clothVelocity(uv);

  // Sideways: straight to the knot, then loose. In units of cloth points.
  float gather = smoothstep(0.0, 0.22, s);
  float loose = max(s - 0.22, 0.0);
  float spread = gather*(knot - along)*float(NODES - 1) + (seed.x - 0.5)*1.5*loose;
  float reach = 74.0*(0.8 + 0.35*seed.y);
  float sway = sin(uTime*(1.3 + seed.x) + seed.z*TAU + s*3.0)*4.0*loose;

  #define STRAND(S) (outward*reach*(S) + (vec3(0, -30.0, 0) - drift*0.20)*(S)*(S))
  vec3 place = silk.place + STRAND(s) + beside*spread + front*((seed.z - 0.5)*16.0*loose + sway);
  vec3 way = normalize(STRAND(s + 0.05) - STRAND(s) + beside*(s < 0.22 ? (knot - along)*12.0 : 0.0));

  float side = float(gl_VertexID & 1)*2.0 - 1.0;
  float wrapped = smoothstep(0.045, 0.02, abs(s - 0.24));     // the knot itself
  float share = ribbon(place, way, mix(1.5, 0.7, s) + 2.6*wrapped, side);
  vec3 view = normalize(uEye.xyz - place);
  float d = fromMiddle(uv);
  float shine = hairLight(way, view, LAMP) + 0.6*hairLight(way, view, RIM);
  float light = (0.16 + 0.55*shine*(0.6 + 0.8*seed.y) + 0.35*wrapped)*(1.0 - 0.5*s);
  float pulse = pulseAt(d + 0.35*s);
  vLight = vec2(light + pulse*0.5, pulse*0.25)*mix(0.35, 1.0, share);
}
