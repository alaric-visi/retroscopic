// The sharp part of the sky, sun, shafts and stars, over the soft part.
in vec3 vDir;
out vec4 fragColor;
uniform sampler2D uHeavens;

const float SUN_SIZE = 0.085; // radius, in radians
const int SHAFT_STEPS = 12;

/** A disc with a darker edge, mottled and spotted, shivering where it is seen through the air low down. */
vec2 sun(vec3 dir){
  vec3 side = normalize(cross(SUN, vec3(0.0, 1.0, 0.0))), top = cross(side, SUN);
  vec2 at = vec2(dot(dir, side), dot(dir, top))/SUN_SIZE;
  float low = exp(-dir.y*22.0);
  at.x += 0.030*low*noise(vec2(dir.y*260.0, uTime*0.7));
  float r = length(at), soft = fwidth(r);
  if (r > 1.0 + soft || dot(dir, SUN) < 0.0) return vec2(0.0);
  float edge = sqrt(max(1.0 - r*r, 0.0));
  vec2 map = at/(0.55 + 0.45*edge);
  float mottle = noise(map*9.0 + uTime*0.02)*0.09 + noise(map*24.0 - uTime*0.03)*0.07 + noise(map*52.0)*0.035;
  float spot = smoothstep(0.62, 0.78, noise(map*4.6 + 5.1)*0.8 + noise(map*13.0)*0.25);
  float bright = (0.42 + 0.58*edge + mottle)*(1.0 - 0.55*spot)*(1.0 - 0.35*low);
  return vec2(1.5, 0.95)*bright*bright*smoothstep(1.0 + soft, 1.0 - soft, r);
}

/** Light let through between the clouds on the way from the sun to here. */
float shafts(vec3 dir){
  float angle = acos(clamp(dot(dir, SUNLIGHT), -1.0, 1.0));
  float strength = 0.30*exp(-angle*3.0);
  if (strength < 0.01) return 0.0;
  float sum = 0.0, start = hash(gl_FragCoord.xy + fract(uTime)*61.0);
  for (int i = 0; i < SHAFT_STEPS; i++){
    float part = (float(i) + start)/float(SHAFT_STEPS);
    sum += textureLod(uHeavens, heavensAt(normalize(mix(SUNLIGHT, dir, part*0.85))), 2.0).g;
  }
  float open = sum/float(SHAFT_STEPS);
  return strength*open*open;
}

/** At most one star to each square of a grid. */
float stars(vec2 at){
  vec2 cell = floor(at);
  vec3 r = vec3(hash(cell), hash(cell + 31.0), hash(cell + 57.0));
  float away = length(at - cell - 0.2 - 0.6*r.xy), pixel = max(fwidth(at.y), 1e-4);
  float twinkle = 0.75 + 0.25*sin(uTime*(1.5 + 4.0*r.x) + r.y*TAU);
  return step(0.62, fract(r.z*7.31))*(0.15 + 2.5*pow(r.z, 12.0))*twinkle*smoothstep(pixel*1.7, 0.0, away);
}

void main(){
  vec3 dir = normalize(vDir);
  vec2 soft = textureLod(uHeavens, heavensAt(dir), 0.0).rg;
  vec2 at = vec2(atan(dir.x, -dir.z)*cos(asin(dir.y)), dir.y)*60.0;
  float night = smoothstep(0.10, 0.45, dir.y)*smoothstep(0.75, -0.2, dot(dir, SUN));
  vec2 far = sun(dir) + stars(at)*night*vec2(1.0, 0.4);
  fragColor = vec4(vec2(soft.r + shafts(dir), 0.0) + far*soft.g, 0.0, 1.0);
}
