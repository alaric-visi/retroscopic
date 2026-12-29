// A click throws out sparks. Where each one is follows from its age alone, so nothing is stored.
out vec2 vLight;

const float DRAG = 1.1;                  // per second

vec3 flight(vec3 way, float speed, float age){
  return way*speed*(1.0 - exp(-DRAG*age))/DRAG + vec3(0.0, -60.0*age*age, 0.0);
}

// Sparks bounce off the edges of the stage, as the original's did.
vec2 bounced(vec2 p, vec2 wall){ return wall - abs(mod(p + wall, 4.0*wall) - 2.0*wall); }

void main(){
  int burst = gl_InstanceID/SPARKS;
  vec4 start = uBurst[burst];
  vec3 seed = hash31(float(gl_InstanceID % SPARKS)*1.13 + start.w), more = hash31(float(gl_InstanceID)*2.7 + 5.0);
  float life = 1.0 + 2.2*more.x*more.x;
  float left = 1.0 - start.z/life;
  vec3 way = normalize(vec3(direction(seed.x*TAU), 1.2*(seed.y - 0.35)));
  float speed = 180.0 + 720.0*seed.z*seed.z;

  bool head = gl_VertexID >= 2;
  float age = max(start.z - (head ? 0.0 : 0.075), 0.0);
  vec3 now = flight(way, speed, start.z), before = flight(way, speed, max(start.z - 0.075, 0.0));
  vec3 p = vec3(start.xy, 0.0) + flight(way, speed, age);
  vec2 along = normalize(now.xy - before.xy + vec2(1e-3, 0.0));
  float width = (head ? 1.0 : 0.25)*(1.0 + 1.6*more.y)*step(0.0, left);
  p.xy = bounced(p.xy, uStage.xy*1.05) + vec2(-along.y, along.x)*((gl_VertexID & 1) == 0 ? -width : width);
  float light = left <= 0.0 ? 0.0 : (head ? 1.9 : 0.0)*sqrt(left)*(0.7 + 0.3*sin(uTime*30.0 + more.z*TAU));
  vLight = vec2(light, light*0.75*left);
  gl_Position = left <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : uViewProj*vec4(p, 1.0);
}
