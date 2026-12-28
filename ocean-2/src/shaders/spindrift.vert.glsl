// Puffs of spray torn off crests that are foaming, and carried down the wind. Each keeps starting from a new place.
uniform sampler2DArray uMovement;
uniform sampler2DArray uRipples;
out vec2 vOn;
out float vLight;
flat out float vSeed;

const float FIELD = 340.0;         // the square of sea they come from, around the middle of the orbit
const float WIND_SPEED = 9.0;
const float CALM = 0.35;           // less foam than this throws up nothing

void main(){
  float id = float(gl_InstanceID);
  vec3 r = hash3(id);
  float life = mix(0.6, 1.5, r.z), clock = uTime/life + r.x*17.0;
  float age = fract(clock)*life;
  vec3 s = hash3(id + 0.37*mod(floor(clock), 977.0) + 5000.0);
  vec2 home = (s.xy - 0.5)*FIELD;

  float foam = textureLod(uRipples, vec3(home/PATCH[0], 0), 1.0).b;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // off the screen, where most of them stay
  if (foam < CALM) return;
  float height = swellAt(bend(home), vec2(0.0), vec2(0.0)).height;
  vec3 place = vec3(home.x, height, home.y) + textureLod(uMovement, vec3(home/PATCH[0], 0), 0.0).grb;
  float torn = smoothstep(CALM, 0.8, foam)*smoothstep(-0.5, 1.5, place.y);

  place.xz += WIND*WIND_SPEED*(0.5 + 0.7*r.y)*age;
  place.y += 0.2 + (1.4*s.z + 0.3)*age - 0.9*age*age;
  vec3 seen = place - uEye;

  vOn = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.0 - 1.0;
  vSeed = r.x*NOISE_CELLS;
  float size = mix(0.25, 1.0, r.y*r.y)*(0.5 + 1.3*age/life);
  float into = max(dot(normalize(seen), SUNLIGHT), 0.0);    // spray glows with the sun behind it
  vLight = torn*sin(age/life*QUARTER*2.0)*(0.10 + 0.65*pow(into, 6.0));
  if (vLight > 0.003) gl_Position = project(seen + (uRight*vOn.x*1.7 + uUp*vOn.y*0.8)*size);
}
