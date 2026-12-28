// The soft part of the sky: glow, aurora and cloud. Drawn once as a picture, so that the view and every
// reflection in the water can share it.
in vec2 vUv;
out vec4 fragColor; // light, and how much of what lies behind shows through

const int CURTAINS = 3;

float layers(vec2 p, int count){
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < count; i++){
    sum += size*noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6)*p + 3.7;
    size *= 0.5;
  }
  return sum;
}

/** A hanging sheet of light: a sharp wavy hem, fine rays, fading upwards. */
float curtain(float turn, float climb, float id){
  float fold = turn + 0.16*noise(vec2(turn*2.1 + id*9.0, uTime*0.045)) + 0.05*noise(vec2(turn*7.0 - id, uTime*0.09));
  float hem = 0.10 + 0.055*id + 0.06*noise(vec2(fold*2.4 + id*5.0, uTime*0.03));
  float rays = 0.55 + 0.30*noise(vec2(fold*26.0 + id*3.0, uTime*0.22)) + 0.30*noise(vec2(fold*80.0, uTime*0.35 + id));
  float tall = 0.10 + 0.05*noise(vec2(fold*5.0, uTime*0.06 + id*2.0));
  float above = climb - hem;
  float shown = smoothstep(-0.25, 0.55, noise(vec2(turn*1.15 + id*4.0, uTime*0.025 + id)));
  return smoothstep(-0.008, 0.012, above)*exp(-max(above, 0.0)/tall)*rays*shown;
}

float cloud(vec2 p){ return layers(p + 0.7*layers(p*0.6 + uTime*0.008, 2), 5); }

void main(){
  float turn = (vUv.x - 0.5)*2.0*QUARTER, climb = vUv.y*vUv.y*QUARTER;
  vec3 dir = vec3(sin(turn)*cos(climb), sin(climb), -cos(turn)*cos(climb));
  float nearMoon = max(dot(dir, MOON), 0.0);

  float light = 0.006 + 0.020*exp(-dir.y*5.0);
  light += smoothstep(0.15, 0.0, dir.y)*(0.13 + 0.10*sin(turn*5.2 + 0.6 + uTime));   // the original's three slow glows
  for (int i = 0; i < CURTAINS; i++) light += 0.55*curtain(turn, climb, float(i));
  light += 0.06*pow(nearMoon, 40.0) + 0.30*pow(nearMoon, 700.0);

  vec2 above = dir.xz/(dir.y + 0.09);   // where this line of sight meets a flat layer of cloud
  vec2 overhead = above*vec2(0.55, 0.9) + vec2(uTime*0.012, -uTime*0.02);
  float thick = smoothstep(0.02, 0.45, cloud(overhead));
  float towards = smoothstep(0.02, 0.45, cloud(overhead + normalize(MOON.xz/MOON.y - above)*0.16));
  float edge = clamp(thick - towards*0.75, 0.0, 1.0);   // lit where it thins out towards the moon
  float lit = 0.012 + edge*(0.05 + 0.7*pow(nearMoon, 20.0)) + 0.40*thick*(1.0 - thick)*pow(nearMoon, 5.0);
  float veil = thick*0.86*smoothstep(0.015, 0.10, dir.y);
  fragColor = vec4(mix(light, lit, veil), 1.0 - veil, 0.0, 1.0);
}
