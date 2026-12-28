// Drops thrown up wherever the sea is foaming. Each one keeps being thrown from a new place.
uniform sampler2DArray uMovement;
uniform sampler2DArray uRipples;
out vec2 vOn;
out float vLight;

const float FIELD = 46.0;                 // drops stay within a square this wide that follows the eye
const float WIND_SPEED = 1.2;

void main(){
  float id = float(gl_InstanceID);
  vec3 r = hash3(id);
  float life = mix(0.7, 1.5, r.z), clock = uTime/life + r.x*17.0;
  float age = fract(clock)*life;
  vec3 s = hash3(id + 0.37*mod(floor(clock), 977.0) + 5000.0);
  vec2 middle = uEye.xz + normalize(uForward.xz)*FIELD*0.5;
  vec2 home = s.xy*FIELD;
  home += FIELD*floor((middle + FIELD*0.5 - home)/FIELD);

  float foam = textureLod(uRipples, vec3(home/PATCH[0], 0), 0.0).b;
  vec3 seen = textureLod(uMovement, vec3(home/PATCH[0], 0), 0.0).grb + vec3(home.x, 0.0, home.y) - uEye;
  seen.y += 1.0;
  seen.xz += (WIND*WIND_SPEED + (r.xy - 0.5)*1.4)*age;
  seen.y += (1.0 + 2.2*s.z*s.z)*age - 0.5*4.5*age*age;

  vOn = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.0 - 1.0;
  float away = dot(seen, uForward);
  float size = mix(0.006, 0.020, r.y*r.y)*(1.0 + age), pixel = max(away, 0.1)/(uFocal*uSceneSize.y*0.5);
  float drawn = max(size, pixel*0.9);
  vLight = smoothstep(0.45, 0.9, foam)*sin(age/life*QUARTER*2.0)*size/drawn*smoothstep(1.5, 4.0, away)*0.8;
  gl_Position = vLight < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : project(seen + (uRight*vOn.x + uUp*vOn.y)*drawn*1.6);
}
