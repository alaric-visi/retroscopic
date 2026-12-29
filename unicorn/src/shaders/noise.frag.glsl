// Paints the repeating noise image once, at start-up.
in vec2 vUv;
out vec4 fragColor;

float lattice(vec2 cell, float period, float seed){ return hash21(mod(cell, period) + seed*17.0); }
float value(vec2 uv, float period, float seed){
  vec2 p = uv*period, i = floor(p), f = fract(p);
  f = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  return mix(mix(lattice(i, period, seed), lattice(i + vec2(1, 0), period, seed), f.x),
             mix(lattice(i + vec2(0, 1), period, seed), lattice(i + vec2(1, 1), period, seed), f.x), f.y);
}
float layered(vec2 uv, float period, float seed){
  float sum = 0.0, weight = 0.5;
  for (int i = 0; i < 6; i++){ sum += weight*value(uv, period, seed + float(i)); period *= 2.0; weight *= 0.5; }
  return sum/0.984;
}
// Distance to the borders between random cells: thin bright walls, like foam.
float cells(vec2 uv, float period, float seed, float wall){
  vec2 p = uv*period, i = floor(p), f = fract(p);
  float first = 8.0, second = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 g = vec2(x, y), o = hash22(mod(i + g, period) + seed);
    float d = length(g + o - f);
    if (d < first){ second = first; first = d; } else second = min(second, d);
  }
  return 1.0 - smoothstep(0.0, wall, second - first);
}
// Fine strands running up the image, each a slightly different shade and slightly wavy.
float strands(vec2 uv){
  float sway = (value(uv, 8.0, 3.0) - 0.5)*0.02;
  float sum = 0.0;
  for (int i = 0; i < 3; i++){
    float across = 96.0*exp2(float(i)*0.5 + 0.0);
    across = floor(across/8.0)*8.0;
    vec2 p = vec2((uv.x + sway)*across, uv.y*(6.0 + 4.0*float(i)));
    vec2 cell = vec2(mod(floor(p.x), across), 0.0);
    float offset = hash21(cell + float(i)*31.0);
    float run = p.y + offset*7.0;
    float shade = hash21(vec2(cell.x, mod(floor(run), 6.0 + 4.0*float(i))) + 5.0*float(i));
    float round_ = 1.0 - pow(abs(fract(p.x)*2.0 - 1.0), 2.0);
    float taper = smoothstep(0.0, 0.25, fract(run))*smoothstep(1.0, 0.6, fract(run));
    sum = max(sum, round_*taper*(0.45 + 0.55*shade));
  }
  return sum;
}
void main(){
  vec2 uv = vUv;
  // Bubbles of three sizes, pulled out of shape, with walls that thicken and vanish: no two holes alike.
  vec2 bend = vec2(layered(uv, 6.0, 11.0), layered(uv, 6.0, 23.0)) - 0.5;
  float thick = layered(uv, 6.0, 37.0), wall = 0.15 + 0.75*smoothstep(0.35, 0.65, thick);
  float foam = cells(uv + bend*0.26, 9.0, 1.0, wall)*(0.45 + 0.55*thick) + cells(uv + bend*0.16, 23.0, 9.0, 0.55)*0.32*(1.3 - thick)
             + cells(uv + bend*0.05, 58.0, 5.0, 0.6)*0.18;
  foam = min(foam, 1.0);
  fragColor = vec4(layered(uv, 4.0, 1.0), foam, hash21(floor(gl_FragCoord.xy)), strands(uv));
}
