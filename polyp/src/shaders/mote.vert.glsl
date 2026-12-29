// Specks in the water: spawn let go by the crown, and dust that sinks past. Those near the eye are large and soft.
uniform sampler2D uPicture;
out vec2 vLight;

const float SPAWN = 0.18; // share of the specks that come from the polyp

vec3 hash3(float n){ return vec3(hash(vec3(n, 1.7, 4.1)), hash(vec3(n, 8.3, 2.9)), hash(vec3(n, 5.5, 9.2))); }

void main(){
  vec3 seed = hash3(float(gl_VertexID)), more = hash3(float(gl_VertexID) + 7919.0);
  vec3 sway = sin(uTime*(0.25 + 0.4*seed) + more*TAU);
  vec3 p;
  vec2 light;
  if (more.x < SPAWN){
    float life = fract(seed.x + uOoze*(0.10 + 0.10*seed.y)), turn = seed.z*TAU + life*1.5;
    float reach = 0.10 + 1.5*sqrt(more.y)*life;
    p = vec3(cos(turn)*reach, 0.95 + 1.9*life, sin(turn)*reach) + sway*0.12*life;
    light = vec2(0.85, 0.55)*smoothstep(0.0, 0.1, life)*(1.0 - life);
  } else {
    float fall = fract(seed.x - uTime*(0.006 + 0.012*seed.y));
    float turn = seed.z*TAU + uTime*0.02, reach = 6.0*sqrt(more.y);
    p = vec3(cos(turn)*reach, FLOOR + 5.5*fall, sin(turn)*reach) + sway*0.15;
    vec2 air = airLight(p);
    light = (0.05 + 0.30*air.x + 0.6*air.y)*vec2(1.0, 0.15)*smoothstep(0.0, 0.08, fall)*smoothstep(1.0, 0.85, fall);
  }

  vec3 view = (p - uEye)*uView;
  float away = length(view);
  vec2 uv = project(view);
  bool visible = view.z > 0.6 && away < textureLod(uPicture, uv, 0.0).z;
  float perPixel = 1.0/(max(view.z, 0.6)*pixelAngle());
  float size = 0.0035 + 0.006*more.z*more.z;
  float blur = 0.014*max(3.4 - view.z, 0.0); // out of focus close to the eye
  float drawn = min(max((size + blur)*perPixel, 1.4), 40.0);
  vLight = light*min(size*size*perPixel*perPixel*(1.0 + 2.5*blur/size)/(drawn*drawn), 1.0);
  gl_Position = visible ? vec4(uv*2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = drawn*2.0;
}
