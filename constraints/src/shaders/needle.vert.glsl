// Thousands of needles behind the machine, each lying along the flow around it.
out vec2 vLight;

const float FIELD_RADIUS = 5.2;
const float FIELD_DEPTH = -0.85;

// Neighbouring sites turn opposite ways, so the flow meshes between them like gears.
vec2 flowAt(vec2 p){
  vec2 flow = vec2(-p.y, p.x) / (0.4 + dot(p, p));
  for (float site = 0.0; site < SITES; site++){
    vec2 d = p - siteCentre(site);
    float turning = mod(site, 2.0)*2.0 - 1.0;
    flow += (vec2(-d.y, d.x)*turning - d*0.35) / (0.12 + dot(d, d));
  }
  return flow;
}

void main(){
  float index = float(gl_InstanceID);
  float radius = FIELD_RADIUS * sqrt((index + 0.5)/NEEDLES);
  vec2 centre = radius * direction(index*GOLDEN_ANGLE);
  vec2 flow = flowAt(centre);
  float strength = length(flow);
  vec2 along = flow / max(strength, 1e-4);

  float ripple = pow(0.5 + 0.5*sin(radius*3.2 - uTime*1.1), 6.0);
  float end = float(gl_VertexID >> 1) - 0.5;
  float side = float(gl_VertexID & 1)*2.0 - 1.0;
  vec2 size = vec2(0.052 + 0.03*min(strength*0.4, 1.0), 0.0022);
  vec2 p = centre + along*end*size.x + vec2(-along.y, along.x)*side*size.y*(0.6 - end);

  vLight = vec2((0.09 + 0.08*min(strength, 2.0) + 0.22*ripple) * (0.55 + 0.9*(end + 0.5)), 0.0);
  gl_Position = uViewProj * vec4(p, FIELD_DEPTH + 0.05*ripple, 1.0);
}
