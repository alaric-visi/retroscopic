// What the sculpture is made of, and how light falls on it. Light is a pair of brightnesses:
// x is ordinary light, y is heat, which the tube shows as a paler colour.

struct Surface {
  float albedo;
  float gloss;
  vec2 glow;
};

/** 1 on a thin line at every whole number. Fades out where it would be finer than a pixel. */
float seam(float x, float width, float pixel){
  float fromLine = abs(fract(x - 0.5) - 0.5);
  float soft = max(pixel, 1e-4);
  return (1.0 - smoothstep(width, width + soft, fromLine))*clamp(1.5 - 3.0*soft, 0.0, 1.0);
}

/** Lines that cut the faces of an eight-sided stone into triangles. */
float triangles(vec3 local, float count, float width, float pixel){
  vec3 a = abs(local)*count;
  return max(seam(a.x, width, pixel*count), max(seam(a.y, width, pixel*count), seam(a.z, width, pixel*count)));
}

float engravingCount(Shape s){ return s.part == MOON ? 5.0 : 6.0; }

/** How deep the surface is cut, from 0 to 1. `pixel` is the width of a pixel there. */
float engraving(Shape s, float pixel){
  float local = pixel*s.scale;
  if (s.part == BLOCK){
    // Fine rays and rings around each window, on stone that is slightly pitted.
    vec3 window = inWindow(s.local);
    float r = length(window.xy), turn = atan(window.y, window.x)/TAU;
    float border = seam(max(abs(window.x), abs(window.y))/WINDOW*2.0, 0.025, local*2.0/WINDOW);
    float rays = seam(turn*48.0, 0.10, local*48.0/(TAU*r))*step(0.42, r);
    return max(border, rays*0.6) + noises(s.local*19.0).x*0.35;
  }
  return triangles(s.local, engravingCount(s), 0.05, local);
}

/** Bright threads that wander over the stone, with pulses running along them. */
vec2 veins(vec3 p, float pixel){
  vec3 q = p*1.5 + vec3(0.0, uTime*0.02, 0.0);
  vec2 here = noises(q);
  const vec2 e = vec2(0.06, 0.0);
  vec3 slope = (vec3(noises(q + e.xyy).x, noises(q + e.yxy).x, noises(q + e.yyx).x) - here.x)/e.x*1.5;
  float away = abs(here.x - 0.5)/max(length(slope), 0.35); // in the world, so that threads keep one width
  float width = max(0.0035, pixel*0.7);
  float thread = smoothstep(width*2.0, width*0.5, away)*0.0035/width;
  float halo = exp(-away*70.0)*0.10;
  float pulse = pow(0.5 + 0.5*sin(here.y*30.0 - uTime*1.6), 8.0);
  float clear = smoothstep(0.25, 0.75, length(slope)); // no pools of light where the noise is level
  return (thread + halo)*clear*(0.4 + 0.6*uWake)*(vec2(0.7, 0.3) + vec2(2.2, 2.4)*pulse);
}

/** The ring of light a click sends out. */
vec2 clickLight(vec3 p){
  float light = 0.0;
  for (int i = 0; i < int(uRippleCount); i++){
    float age = uRipples[i].w, off = (length(p - uRipples[i].xyz) - age*2.2)*7.0;
    light += exp(-off*off - age*0.4)*strength(age);
  }
  return min(light, 1.0)*vec2(0.55, 0.50);
}

Surface surfaceAt(vec3 p, Shape s, float pixel){
  float cut = engraving(s, pixel);
  if (s.part == BLOCK){
    float grain = noises(s.local*5.0).x;
    vec3 window = inWindow(s.local);
    // The heart shines on the sides of the openings.
    float within = smoothstep(2.0, 2.3, window.z)*smoothstep(2.56, 2.42, window.z);
    float spill = exp(-max(petals(window.xy), 0.0)*90.0)*within*uBeat;
    return Surface(0.62*(0.65 + 0.6*grain)*(1.0 - 0.6*cut), 0.12, veins(s.local, pixel) + spill*vec2(0.30, 0.24));
  }
  // A scatter of the triangles is lit from within, more of them the more awake the piece is.
  float count = engravingCount(s);
  float seed = hash(floor(abs(s.local)*count) + sign(s.local)*3.0 + s.level*17.0 + floor(p*0.7)*5.0);
  float lit = smoothstep(0.90 - 0.22*uWake, 0.93 - 0.22*uWake, seed)*(1.0 - cut)*clamp(2.0 - pixel*s.scale*count*4.0, 0.0, 1.0);
  float blink = 0.55 + 0.45*sin(uTime*(0.6 + seed*1.5) + seed*90.0);
  vec2 glow = lit*blink*vec2(0.55, 0.45);
  // The bodies in orbit are lit along their engraving and barely mirror, or they would vanish against the lattice.
  if (s.part == MOON) return Surface(0.55 + 0.15*seed, 0.3, glow + cut*(0.45 + 0.4*uWake)*vec2(0.65, 0.45));
  return Surface(mix(0.75 + 0.2*seed, 0.22, cut), 0.9, glow);
}

/** How open the space above a surface is: corners and crevices come out darker. */
float openness(vec3 p, vec3 normal){
  float closed = 0.0, weight = 1.0;
  for (int i = 1; i <= 4; i++){
    float h = 0.055*float(i*i) + 0.03;
    closed += max(h - roughDistance(p + normal*h), 0.0)/h*weight;
    weight *= 0.75;
  }
  return clamp(1.0 - closed*0.42, 0.0, 1.0);
}

/** The faint clouds behind everything. */
vec2 sky(vec3 dir){
  vec3 p = dir*2.2 + vec3(0.0, uTime*0.004, 0.0);
  vec2 warp = noises(p*1.3) - 0.5;
  p += vec3(warp, warp.x - warp.y)*1.4;
  float strands = 0.0, weight = 0.5;
  for (int i = 0; i < 4; i++){ // folded noise makes wisps instead of blobs
    strands += (1.0 - abs(noises(p).x*2.0 - 1.0))*weight;
    p = p.zxy*2.13 + 3.7;
    weight *= 0.5;
  }
  float patches = smoothstep(0.35, 0.8, noises(dir*1.5 + 4.0).y);
  float light = pow(strands, 5.0)*patches;
  return vec2(0.003 + 0.16*light, 0.02*light);
}

/** What a polished face mirrors, felt out roughly. */
vec2 reflection(vec3 p, vec3 dir, float dither){
  float t = 0.10 + 0.06*dither, d = 1.0, end = crossing(p, dir).y;
  for (int i = 0; i < 14 && t < end; i++){
    d = roughDistance(p + dir*t);
    if (d < 0.02) break;
    t += max(d, 0.04);
  }
  if (d > 0.05) return sky(dir)*2.0;
  vec2 light = airLight(p + dir*(t - 0.10));
  return vec2(0.02 + 0.30*light.x + 0.9*light.y, 0.45*light.y);
}

vec2 shade(vec3 p, vec3 dir, vec3 normal, Shape s, float pixel, float dither){
  float facing = clamp(-dot(normal, dir), 0.0, 1.0);
  Surface surface = surfaceAt(p, s, pixel/max(facing, 0.3));
  float open = openness(p, normal);
  vec2 air = airLight(p + normal*0.14); // light that has found its way here through the gaps

  vec3 toKey = normalize(uKey - p);
  float diffuse = max(dot(normal, toKey), 0.0);
  float lit = diffuse > 0.0 ? passage(p + normal*0.04, uKey, 0.04 + 0.03*dither, 0.05, 18) : 0.0;
  vec3 mirror = reflect(dir, normal);
  float shine = pow(max(dot(mirror, toKey), 0.0), mix(12.0, 70.0, surface.gloss))*lit*surface.gloss;

  vec3 toCursor = uCursor*1.25 - p;
  float lamp = max(dot(normal, normalize(toCursor)), 0.0)/(0.6 + dot(toCursor, toCursor))*0.45;

  float fromHeart = 0.35 + 0.65*max(dot(normal, -normalize(p)), 0.0);
  float film = 0.5 + 0.5*cos(TAU*(facing*1.6 + length(p)*0.4 + s.level*0.37)); // bands of colour, as on a bubble
  float rim = pow(1.0 - facing, 4.0);

  vec2 light = vec2(surface.albedo*(open*(0.09 + 0.10*air.x) + 0.85*diffuse*lit + lamp*open), 0.0);
  light += surface.albedo*air.y*fromHeart*vec2(2.4, 1.5);
  light += shine*vec2(1.6, 1.0) + rim*open*(0.10 + 0.25*surface.gloss)*vec2(1.0, 0.15);

  float polish = surface.gloss*(0.12 + 0.65*pow(1.0 - facing, 3.0))*open*(0.55 + 0.9*film);
  if (polish > 0.04) light += polish*reflection(p + normal*0.05, mirror, dither);
  return light + surface.glow + clickLight(p)*(0.35 + 0.65*surface.albedo);
}
