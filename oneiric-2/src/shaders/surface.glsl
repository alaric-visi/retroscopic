// What the sculpture is made of, and how light falls on it. Light is a pair of brightnesses:
// x is ordinary light, y is heat, which the tube shows as a paler colour.

struct Surface {
  float albedo;
  float gloss;
  float thin;  // how much light comes through from behind
  vec2 glow;
};

/** Noise on the skin of a strand. `n` sets how fine it is, and must be whole: only then does the skin join up where the knot closes. */
vec2 skinNoise(Shape s, float n){ return noises(vec3(s.local.x*GRAIN_SIZE*n/TAU, s.local.y*n*0.22, s.seed*40.0)); }

/** Fades out detail that would be finer than a pixel, so that it does not shimmer. `finest` is how many fit in a unit. */
float drawable(float finest, float pixel){ return clamp(1.8 - pixel*finest, 0.0, 1.0); }

/** Small round grains packed over the skin, no two rows alike. */
float granules(Shape s){
  vec2 around = vec2(PLACES, ROWS)*7.0;
  vec4 brick = bricks(s.local.xy*around/TAU + skinNoise(s, 5.0)*2.5);
  float size = 0.30 + 0.20*hash(vec3(mod(brick.zw, around), s.seed*50.0));
  return sqrt(max(1.0 - dot(brick.xy, brick.xy)/(size*size), 0.0));
}

/** The net of fibres in the wall of the vessel. */
float web(Shape s, float pixel){
  vec2 bend = skinNoise(s, 6.0) - 0.5;
  vec2 q = vec2(s.local.x*70.0 + s.local.y*2.0, s.local.x*70.0 - s.local.y*2.0) + bend*1.6;
  vec2 line = abs(fract(q) - 0.5);
  return max(smoothstep(0.38, 0.48, line.x), smoothstep(0.38, 0.48, line.y))*drawable(110.0, pixel);
}

/** The veins of a petal: a rib up the middle, and finer ones fanning out from it. */
float ribs(vec3 local){
  float side = abs(local.y);
  float fan = abs(fract(side*3.0 - local.x*4.0) - 0.5)*2.0;
  return max(smoothstep(0.10, 0.02, side), smoothstep(0.30, 0.0, fan)*0.6)*smoothstep(0.0, 0.15, local.x);
}

/** How far the surface is pushed in, in world units. `pixel` is the width of a pixel there. */
float engraving(Shape s, float pixel){
  if (s.part == CORAL) return 0.014*skinNoise(s, 9.0).x - 0.010*granules(s)*drawable(150.0, pixel);
  if (s.part == POLYP) return 0.0015*cos(s.local.z*46.0)*smoothstep(0.25, 0.5, s.local.z)*drawable(220.0, pixel); // rings along the arms
  if (s.part == VESSEL) return 0.010*web(s, pixel);
  if (s.part == PETAL) return -0.004*ribs(s.local);
  if (s.part == HEART) return 0.006*cos(s.local.x*90.0)*cos(s.local.y*90.0)*cos(s.local.z*90.0);
  return 0.0;
}

/** The ring of light a click sends out. */
vec2 clickLight(vec3 p){
  float light = 0.0;
  for (int i = 0; i < int(uRippleCount); i++) light += ringAt(p, uRipples[i], 5.0)*exp(-uRipples[i].w*0.4)*strength(uRipples[i].w);
  return min(light, 1.0)*vec2(0.55, 0.35);
}

Surface surfaceAt(Shape s, float facing, float pixel){
  float wave = pulse(s.u);
  if (s.part == NERVE) return Surface(0.2, 0.0, 0.0, uNerve*(0.30 + 0.9*wave)*(0.3 + facing)*vec2(1.0, 0.6));
  if (s.part == HEART) return Surface(0.5, 0.4, 0.2, s.glow*uNerve*vec2(1.1, 0.8));
  if (s.part == PETAL){
    float rib = ribs(s.local), edge = smoothstep(0.86, 1.0, abs(s.local.y))*smoothstep(0.15, 0.6, s.local.x);
    vec2 glow = (rib*0.16*(1.2 - s.local.x) + edge*0.10 + 1.3*s.local.x*exp(-s.local.x*4.0))*(0.7 + 0.6*uWake)*vec2(1.0, 0.45);
    return Surface(0.45 + 0.30*rib, 0.35, 0.8, glow);
  }
  if (s.part == VESSEL){
    // Light runs through the vessel, seen best where the wall is looked straight through.
    float beads = pow(0.5 + 0.5*sin(s.u*24.0 - uTime*2.2), 10.0);
    vec2 within = (0.02 + 0.12*wave + (0.35 + 0.65*uWake)*beads)*facing*facing*vec2(0.9, 0.55);
    float net = web(s, pixel);
    return Surface(0.10 + 0.20*net, 0.9 - 0.5*net, 0.4, within*(1.0 - 0.6*net) + net*(0.02 + 0.30*wave)*vec2(1.0, 0.4));
  }
  if (s.part == POLYP){
    float lit = s.glow*(0.16 + 0.35*uWake + 1.3*wave + 0.35*step(0.86, s.seed));
    return Surface((0.36 + 0.45*s.seed)*(0.40 + 0.85*smoothstep(0.1, 0.8, s.local.z)), 0.30, 0.40, lit*vec2(1.0, 0.65));
  }
  float patches = skinNoise(s, 4.0).x, speck = granules(s);
  float ring = smoothstep(0.35, 0.0, abs(s.local.z - 1.05)); // paler around the foot of each polyp
  return Surface((0.05 + 0.24*patches + 0.26*speck)*(1.0 + 0.5*ring), 0.15, 0.12, wave*speck*speck*vec2(0.16, 0.08));
}

/** How open the space above a surface is: corners and crevices come out darker. */
float openSpace(vec3 p, vec3 normal){
  float closed = 0.0, weight = 1.0;
  for (int i = 1; i <= 4; i++){
    float h = 0.05*float(i*i) + 0.03;
    closed += max(h - roughDistance(p + normal*h), 0.0)/h*weight;
    weight *= 0.75;
  }
  return clamp(1.0 - closed*0.40, 0.0, 1.0);
}

/** Slow layers of haze behind everything. Soft, and never sharp. */
vec2 sky(vec3 dir){
  vec3 p = dir*2.2 + vec3(0.0, 0.0, uTime*0.025);
  vec2 warp = noises(p*1.2) - 0.5;
  p += vec3(warp, warp.x - warp.y)*1.5;
  float cloud = noises(p).x*0.55 + noises(p.zxy*2.1 + 3.7).x*0.30 + noises(p.yzx*4.3 - uTime*0.018).y*0.15;
  return vec2(0.004 + 0.075*smoothstep(0.35, 0.85, cloud)*(0.6 + 0.4*dir.y), 0.0);
}

/** What a glossy surface mirrors, felt out roughly. */
vec2 reflection(vec3 p, vec3 dir, float dither){
  float t = 0.12 + 0.06*dither, d = 1.0, end = crossing(p, dir).y;
  for (int i = 0; i < 12 && t < end; i++){
    d = roughDistance(p + dir*t);
    if (d < 0.02) break;
    t += max(d, 0.05);
  }
  if (d > 0.05) return sky(dir)*2.0 + vec2(0.05*smoothstep(-0.2, 0.9, dir.y), 0.0);
  vec2 light = airLight(p + dir*(t - 0.10));
  return vec2(0.02 + 0.25*light.x + 0.5*light.y, 0.2*light.y);
}

vec2 shade(vec3 p, vec3 dir, vec3 normal, Shape s, float pixel, float dither){
  float facing = clamp(-dot(normal, dir), 0.0, 1.0);
  Surface surface = surfaceAt(s, facing, pixel);
  float open = openSpace(p, normal);
  vec2 air = airLight(p + normal*0.10);

  vec3 toKey = normalize(uKey - p);
  float slant = dot(normal, toKey);
  float reach = passage(p + normal*0.05, uKey, 0.05 + 0.04*dither, 0.06, 18);
  float diffuse = max(slant, 0.0)*reach;
  float through = surface.thin*(max(-slant, 0.0)*0.7 + 0.15)*reach;
  vec3 mirror = reflect(dir, normal);
  float shine = pow(max(dot(mirror, toKey), 0.0), mix(14.0, 90.0, surface.gloss))*reach*surface.gloss;

  vec3 toCursor = uCursor*1.25 - p;
  float lamp = max(dot(normal, normalize(toCursor)), 0.0)/(0.6 + dot(toCursor, toCursor))*0.40;

  float within = smoothstep(1.05, 0.25, s.depth); // the nerve and the hearts light what faces the middle
  float film = 0.5 + 0.5*cos(TAU*(facing*1.4 + s.u*0.8)); // bands of colour, as on a bubble
  float rim = pow(1.0 - facing, 4.0);

  vec2 light = vec2(surface.albedo*(open*(0.045 + 0.07*air.x) + 0.95*diffuse + 0.8*through + lamp*open), 0.0);
  light += surface.albedo*air.y*(open*(0.06 + 0.9*within) + 0.45*surface.thin*surface.thin)*vec2(1.0, 0.35);
  light += shine*vec2(1.3, 0.7) + rim*open*(0.10 + 0.22*surface.gloss)*vec2(1.0, 0.12);

  float polish = surface.gloss*(0.10 + 0.65*pow(1.0 - facing, 3.0))*open*(0.6 + 0.8*film);
  if (polish > 0.05) light += polish*reflection(p + normal*0.05, mirror, dither);
  return light + surface.glow + clickLight(p)*(0.05 + 1.3*surface.albedo)*(0.3 + 0.7*facing);
}
