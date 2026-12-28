// The sharp part of the sky, stars and moon, over the soft part.
in vec3 vDir;
out vec4 fragColor;
uniform sampler2D uHeavens;

const float MOON_SIZE = 0.040; // radius, in radians

/** At most one star to each square of a grid. */
float stars(vec2 at, float density, float seed){
  vec2 cell = floor(at);
  vec3 r = vec3(hash(cell + seed), hash(cell + seed + 31.0), hash(cell + seed + 57.0));
  float size = pow(r.z, 14.0);
  float away = length(at - cell - 0.2 - 0.6*r.xy);
  float pixel = max(fwidth(at.y), 1e-4);
  float twinkle = 0.75 + 0.25*sin(uTime*(1.5 + 4.0*r.x) + r.y*TAU);
  return step(1.0 - density, fract(r.z*7.31))*(0.22 + 4.0*size)*twinkle*smoothstep(pixel*(1.3 + 1.2*size), 0.0, away);
}

vec2 moon(vec3 dir){
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), MOON)), top = cross(MOON, side);
  vec2 at = vec2(dot(dir, side), dot(dir, top))/MOON_SIZE;
  float r = length(at), soft = fwidth(r);
  if (r > 1.0 + soft || dot(dir, MOON) < 0.0) return vec2(0.0);
  vec3 ball = vec3(at, sqrt(max(1.0 - r*r, 0.0)));
  vec2 map = ball.xy/(0.6 + 0.4*ball.z);
  float seas = smoothstep(-0.12, 0.35, noise(map*1.9 + 4.0)*0.65 + noise(map*4.3)*0.25 + noise(map*9.0)*0.12);
  float rough = noise(map*17.0)*0.10 + noise(map*34.0)*0.07;
  float lit = smoothstep(-0.10, 0.55, dot(ball, normalize(vec3(-0.45, 0.35, 0.75))));
  float face = (0.62 + rough)*(1.0 - 0.5*seas)*(0.05 + 0.95*lit);
  return vec2(face*2.0, face*1.5)*face*1.6*smoothstep(1.0 + soft, 1.0 - soft, r);
}

void main(){
  vec3 dir = normalize(vDir);
  vec2 soft = texture(uHeavens, heavensAt(dir)).rg;
  vec2 at = vec2(atan(dir.x, -dir.z)*cos(asin(dir.y)), dir.y)*70.0;
  float points = (stars(at, 0.40, 0.0) + stars(at*2.3 + 11.0, 0.45, 90.0)*0.6)*exp(-soft.r*7.0)*smoothstep(0.02, 0.22, dir.y);
  vec2 far = points*vec2(1.0, 0.5) + moon(dir);
  fragColor = vec4(vec2(soft.r, 0.0) + far*soft.g, 0.0, 1.0);
}
