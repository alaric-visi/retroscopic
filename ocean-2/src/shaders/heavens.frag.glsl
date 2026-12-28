// The soft part of the sky: glow, high wisps and deep cloud, all round. Painted as a picture, a slice at a
// time, so that the view and every reflection in the water can share it. Distances here are in kilometres.
in vec2 vUv;
out vec4 fragColor; // light, and how much of what lies behind shows through

const float EARTH = 6371.0;
const float BASE = 0.9, TOP = 3.6;    // height of the cloud layer
const float REACH = 15.0;             // how much of the layer to look through
const int STRIDES = 22;               // to cross the layer where it is clear
const int SLOWER = 5;                 // how much shorter the steps are inside a cloud
const int MOST_STEPS = 90;
const float DRIFT = 0.012;            // a second
const float THICKNESS = 7.0;

/** How far along a line of sight a given height is reached, over the curve of the Earth. */
float reaches(float climb, float height){
  float b = EARTH*climb;
  return sqrt(b*b + 2.0*EARTH*height + height*height) - b;
}

/** How deep inside a cloud a place is, below 0 outside. `parted` thins the cloud, so the sun is never quite shut out. */
float insideAt(vec3 p, float height, float parted){
  p.xz -= WIND*uTime*DRIFT;
  float up = (height - BASE)/(TOP - BASE);
  float bank = dot(noises(p.xz*0.085 + 3.0, 0.45), vec2(0.5, 0.25));    // where the sky is crowded
  float tall = 0.30 + 0.70*smoothstep(-0.1, 0.5, bank);
  float edge = 0.475 + 0.45*smoothstep(tall*0.3, tall, up) + 0.30*smoothstep(0.10, 0.0, up);
  return textureLod(uBillows, p*vec3(0.13, 0.17, 0.13), 0.0).r + bank*0.34 - parted - edge;
}

/** Curls eaten out of the edges. */
float curled(float inside, vec3 p){
  p.xz -= WIND*uTime*DRIFT*1.3;
  float curls = textureLod(uBillows, p.zxy*0.71, 0.0).g;
  return clamp((inside - (1.0 - curls)*0.17)*9.0, 0.0, 1.0);
}

/** Light that heads on roughly the way it was going, as it does in cloud. */
float forwards(float c, float g){ return (1.0 - g*g)/pow(1.0 + g*g - 2.0*g*c, 1.5); }

/** Light from the cloud, and how much gets past it. Strides through clear air, and slows down inside a cloud. */
vec2 clouds(vec3 dir, float towardsSun, float angle, float backdrop){
  float from = reaches(dir.y, BASE), to = min(reaches(dir.y, TOP), from + REACH);
  float far = (to - from)/float(STRIDES), near = far/float(SLOWER), stride = far;
  float glow = 0.12*forwards(towardsSun, 0.72) + 0.50 + 0.45*max(-towardsSun, 0.0);
  float parted = 0.10*exp(-angle*angle*12.0);

  float light = 0.0, clear = 1.0, t = from + near*hash(gl_FragCoord.xy);
  int empty = 0;
  for (int i = 0; i < MOST_STEPS && t < to && clear > 0.02; i++, t += stride){
    vec3 p = dir*t;
    float height = p.y + dot(p.xz, p.xz)/(2.0*EARTH);
    float inside = insideAt(p, height, parted);
    if (stride == far && inside > -0.10){      // nearly at a cloud: go back and take it slowly
      t -= far;
      stride = near;
      empty = 0;
      continue;
    }
    if (inside <= 0.0){
      if (++empty > 2*SLOWER) stride = far;
      continue;
    }
    empty = 0;
    float dense = curled(inside, p);
    if (dense <= 0.0) continue;
    float shade = 0.0;
    for (float s = 0.12; s < 1.2; s *= 2.6) shade += clamp(insideAt(p + SUNLIGHT*s, height + SUNLIGHT.y*s, parted)*7.0, 0.0, 1.0)*s;
    float sun = 0.88*exp(-shade*3.4) + 0.12*exp(-shade*0.7);
    float lit = sun*glow*0.90 + 0.026 + 0.07*(height - BASE)/(TOP - BASE);
    float kept = exp(-dense*stride*THICKNESS), air = 1.0 - exp(-t*0.020);
    light += clear*(1.0 - kept)*mix(lit, backdrop, air);
    clear *= mix(kept, 1.0, air*0.3);
  }
  return vec2(light, clear);
}

/** Ice, very high up, combed out by the wind. */
float wisps(vec3 dir){
  vec2 p = dir.xz*reaches(dir.y, 9.0)*0.045 - WIND*uTime*DRIFT*0.03;
  p = vec2(dot(p, vec2(0.92, 0.39)), dot(p, vec2(-0.39, 0.92))*3.4);
  p += 0.5*vec2(noise(p*0.8), noise(p*0.8 + 9.0));
  float sum = noise(p*1.1)*0.5 + noise(p*vec2(2.1, 3.7) + 5.0)*0.28 + noise(p*vec2(4.0, 9.0) + 2.0)*0.16;
  return smoothstep(0.05, 0.75, sum)*smoothstep(0.01, 0.14, dir.y);
}

void main(){
  float turn = (vUv.x - 0.5)*TAU, climb = vUv.y*vUv.y*QUARTER;
  vec3 dir = vec3(sin(turn)*cos(climb), sin(climb), -cos(turn)*cos(climb));
  float towardsSun = dot(dir, SUNLIGHT), angle = acos(clamp(towardsSun, -1.0, 1.0));

  float light = 0.045 + 0.180*exp(-dir.y*6.0);                         // dusk, palest low down
  light += (0.16*exp(-angle*2.3) + 0.22*exp(-angle*9.0))*exp(-dir.y*1.8);
  float ice = wisps(dir);
  light += ice*(0.05 + 0.15*exp(-angle*2.6));

  vec2 cloud = clouds(dir, towardsSun, angle, light);
  fragColor = vec4(light*cloud.y + cloud.x, cloud.y*(1.0 - 0.4*ice), 0.0, 1.0);
}
