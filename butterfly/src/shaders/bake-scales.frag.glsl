// Overlapping rows of wing scales, rooted low and pointing up the tile. Normal xy, brightness, height.
in vec2 vUv;
out vec4 fragColor;

const vec2 COUNT = vec2(32.0, 32.0);
const float REACH = 2.1;            // rows covered by one scale

// How far along its scale the top of a scale reaches, rounded with three small teeth.
float tipAt(float x){ return REACH*(1.0 - 0.30*pow(abs(x)*2.0, 2.6)) + 0.10*cos(x*TAU*3.0); }

vec4 scaleAt(vec2 grid){
  float row = floor(grid.y);
  for (float back = 3.0; back >= 0.0; back--){     // scales nearer the root lie on top
    float base = row - back;
    float shift = 0.5*mod(base, 2.0);
    float column = floor(grid.x + shift);
    vec2 id = mod(vec2(column, base), COUNT);
    vec2 random = hash22(id + 3.1);
    float x = fract(grid.x + shift) - 0.5, y = grid.y - base;
    float tip = tipAt(x) - 0.30*random.x;
    if (y > tip) continue;
    float lift = y / tip;
    return vec4(x, lift, random);
  }
  return vec4(0.0);
}

float height(vec2 grid){
  vec4 s = scaleAt(grid);
  float ribs = 0.5 + 0.5*cos(s.x*TAU*5.0);
  return s.y*0.62 + 0.10*ribs*s.y - 0.55*s.x*s.x + 0.12*s.w;
}

void main(){
  vec2 grid = vUv*COUNT;
  const float STEP = 0.05;
  float here = height(grid);
  vec2 slope = vec2(here - height(grid + vec2(STEP, 0.0)), here - height(grid + vec2(0.0, STEP))) / STEP;
  vec4 s = scaleAt(grid);
  slope = clamp(slope, -1.2, 1.2)*0.42 + (s.zw - 0.5)*0.55;       // each scale sits at its own angle
  vec3 normal = normalize(vec3(slope, 1.0));
  float ribs = 0.5 + 0.5*cos(s.x*TAU*5.0);
  float tone = (0.45 + 0.55*s.z)*(0.62 + 0.38*s.y)*(0.86 + 0.14*ribs);
  fragColor = vec4(normal.xy*0.5 + 0.5, tone, clamp(here + 0.2, 0.0, 1.0));
}
