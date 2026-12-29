// What everything is made of, and how light falls on it. Light is a pair of brightnesses:
// x is ordinary light, y is heat, which the tube shows as a paler colour.

/** Fades out detail that would be finer than a pixel, so that it does not shimmer. `finest` is how many fit in a unit. */
float drawable(float finest, float pixel){ return clamp(1.8 - pixel*finest, 0.0, 1.0); }

/** Ridges of sand, pushed up by the swell. */
float sandRidges(vec3 p){
  float bend = noises(p*1.1).x*5.0 + noises(p*2.9).y*1.2;
  float wave = 0.5 + 0.5*sin(p.x*13.0 + p.z*5.0 + bend*1.7);
  return wave*wave;
}

/** How far the surface is pushed in, in world units. `pixel` is the width of a pixel there. */
float engraving(vec3 p, Shape s, float pixel){
  if (s.part == TENTACLE) return 0.0022*cos(s.local.x*150.0)*drawable(110.0, pixel) - 0.003*noises(p*26.0).x;
  if (s.part == BODY){
    float pores = noises(p*34.0).x*0.6 + noises(p*15.0).y;
    float side = cos(s.local.y), pleats = cos(s.local.x*(s.local.y > 0.75 ? 48.0 : 24.0));
    return 0.0045*pores*drawable(60.0, pixel) + 0.010*side*pleats*smoothstep(-0.8, -0.45, s.local.y)
      - 0.016*s.melt*sandRidges(p);
  }
  if (s.part == PEBBLE) return 0.008*noises(p*22.0 + s.id.x*30.0).x + 0.005*noises(p*50.0).y*drawable(60.0, pixel);
  if (s.part == BUD) return 0.0035*cos(atan(s.local.z, s.local.x)*12.0)*smoothstep(1.0, 0.5, abs(s.local.y));
  return -0.022*sandRidges(p) - 0.006*noises(p*42.0).x*drawable(70.0, pixel);
}

/** The bright net that light makes below a rippling surface: thin lines where two drifting noises are equal. */
float ripplesOfLight(vec3 p){
  vec2 q = p.xz - uKey.xz/uKey.y*p.y;
  vec2 bend = noises(vec3(q*1.3, uTime*0.20)) - 0.5;
  vec2 large = noises(vec3(q*2.6 + bend*1.6, uTime*0.45)), small = noises(vec3(q.yx*5.2 - bend*1.8, uTime*0.55 + 7.0));
  float net = exp(-abs(large.x - large.y)*14.0) + 0.6*exp(-abs(small.x - small.y)*11.0);
  return net*net;
}

/** Open water: brighter towards the surface, where the light ripples. */
vec2 sky(vec3 dir){
  float up = clamp(dir.y*0.5 + 0.5, 0.0, 1.0);
  vec2 surface = dir.xz/max(dir.y, 0.12);
  float shimmer = noises(vec3(surface*2.2, uTime*0.25)).x*noises(vec3(surface*5.0, uTime*0.4)).y;
  return vec2(0.005 + 0.075*up*up*up + 0.9*shimmer*smoothstep(0.25, 0.9, dir.y), 0.12*shimmer*smoothstep(0.5, 1.0, dir.y));
}

/** How open the space above a surface is: corners and crevices come out darker. */
float openSpace(vec3 p, vec3 normal){
  float closed = 0.0, weight = 1.0;
  for (int i = 1; i <= 4; i++){
    float h = 0.045*float(i*i) + 0.03;
    closed += max(h - roughDistance(p + normal*h), 0.0)/h*weight;
    weight *= 0.75;
  }
  return clamp(1.0 - closed*0.42, 0.0, 1.0);
}

/** The glassy bubbles that a ray meets inside the body. */
vec2 bubblesAlong(vec3 p, vec3 dir, float end){
  vec2 light = vec2(0.0);
  for (int i = 0; i < BUBBLES; i++){
    vec3 from = p - uBubbles[i].xyz;
    float size = uBubbles[i].w, near = -dot(from, dir);
    float missed = dot(from, from) - near*near, room = size*size - missed;
    if (room < 0.0 || near < 0.0 || near > end) continue;
    float t = near - sqrt(room);
    vec3 normal = (from + dir*t)/size;
    float edge = 1.0 + dot(normal, dir), glint = max(dot(reflect(dir, normal), normalize(uKey)), 0.0);
    float pulse = 0.6 + 0.4*sin(uTime*1.7 + float(i)*2.1);
    light += exp(-max(t, 0.0)*1.1/uClear)*(vec2(0.35, 0.12)*pulse + edge*edge*edge*vec2(1.6, 0.9)*pulse + pow(glint, 24.0)*vec2(2.0, 2.0));
  }
  return light;
}

/** Follows light through the body: past thin walls that divide it, and the gut in the middle. */
vec2 within(vec3 p, vec3 dir, float dither){
  const float STRIDE = 0.18;
  float clear = 1.0, t = STRIDE*(0.2 + dither);
  vec2 light = vec2(0.0);
  for (int i = 0; i < 12; i++){
    vec3 q = p + dir*t;
    float deep = -roughPolyp(q);
    if ((deep < 0.0 && t > 0.2) || q.y < FLOOR) break;
    float across = length(q.xz), angle = atan(q.z, q.x) + 0.10*sin(q.y*3.0 + uOoze);
    float wall = pow(abs(cos(angle*12.0)), 18.0)*smoothstep(0.30, 0.55, across)*smoothstep(0.0, 0.10, deep);
    float gut = smoothstep(0.30, 0.20, across + 0.05*sin(q.y*11.0 - uOoze*4.0))*smoothstep(-1.2, -0.7, q.y);
    float stuff = 0.38 + 8.0*wall + 3.0*gut;
    vec2 air = airLight(q);
    light += clear*stuff*STRIDE*(vec2(0.62, 0.04)*air.x + vec2(0.55, 0.22)*air.y);
    clear *= exp(-stuff*STRIDE*0.85/uClear);
    t += STRIDE;
  }
  return light + bubblesAlong(p, dir, t);
}

/** Light on sand and pebbles. */
vec2 dryLight(float albedo, float slant, float reach, float net, float open, vec2 air){
  return vec2(albedo*(max(slant, 0.0)*reach*(0.28 + 0.75*net) + open*0.15 + air.y*0.55*open), albedo*air.y*0.18);
}

vec2 shade(vec3 p, vec3 dir, vec3 normal, Shape s, float pixel, float dither){
  vec3 toKey = normalize(uKey - p);
  float facing = clamp(-dot(normal, dir), 0.0, 1.0), slant = dot(normal, toKey);
  float open = openSpace(p, normal), net = ripplesOfLight(p);
  float reach = passage(p + normal*0.05, uKey, 0.04 + 0.04*dither, 0.07, 14);
  vec2 air = airLight(p + normal*0.08);
  vec3 mirror = reflect(dir, normal);
  float shine = max(dot(mirror, toKey), 0.0);

  if (s.part == SAND || s.part == PEBBLE){
    float grit = noises(p*60.0).x, albedo = s.part == SAND ? 0.30 + 0.28*grit + 0.18*sandRidges(p) : 0.26 + 0.6*s.id.y*grit;
    vec2 light = dryLight(albedo, slant, reach, net, open, air);
    float spark = smoothstep(0.93, 1.0, noises(p*75.0).y)*drawable(75.0, pixel);
    return light + spark*reach*vec2(0.5, 0.2);
  }

  // Wet flesh: light goes in, wanders, and comes out again.
  float fresnel = 0.03 + 0.97*pow(1.0 - facing, 5.0), rim = pow(1.0 - facing, uRim);
  vec2 gloss = reach*(pow(shine, 160.0)*vec2(2.6, 2.2) + pow(shine, 22.0)*vec2(0.22, 0.05)) + fresnel*sky(mirror)*1.6*open;
  float soaked = max(slant*0.6 + 0.4, 0.0)*reach*(0.55 + 0.7*net*max(normal.y, 0.0));
  vec2 light;
  if (s.part == TENTACLE){
    float along = s.local.x, tip = smoothstep(0.80, 0.97, along);
    float beat = pow(0.5 + 0.5*sin(along*7.0 - uOoze*9.0 + s.id.y*2.4), 6.0);
    float bands = 0.35 + 0.65*smoothstep(-0.3, 0.5, sin(along*30.0 + 2.0*noises(p*9.0).x));
    float thin = 1.0 - facing*0.45; // light shows most where little flesh is in the way
    light = vec2(0.34*bands*soaked + (0.05 + 0.07*bands)*reach*thin*uClear + 0.02*open, 0.0);
    light += vec2(0.30, 0.10)*air.y*open + facing*(tip*(0.16 + 0.60*beat)*vec2(1.0, 0.65) + beat*(1.0 - tip)*vec2(0.10, 0.02));
  } else if (s.part == BUD){
    float heart = exp(-3.0*dot(s.local - vec3(0.0, 0.7, 0.0), s.local - vec3(0.0, 0.7, 0.0)));
    float pulse = 0.6 + 0.4*sin(uTime*0.9 + s.id.y*TAU);
    light = vec2(0.35*soaked + 0.12*uClear*reach + 0.05*open, 0.0) + heart*pulse*vec2(0.9, 0.45);
  } else {
    vec3 bent = refract(dir, normalize(mix(normal, normalize(p), 0.75)), 0.80); // small bumps would only blur what lies inside
    light = vec2(0.13*soaked*(1.0 + 0.9*s.id.x) + 0.03*open, 0.0) + s.id.x*vec2(0.05, 0.01);
    // Freckles and pale stripes in the skin let more or less of the inside show.
    float freckles = smoothstep(0.60, 0.42, noises(p*24.0).x*0.55 + noises(p*53.0).y*0.45);
    float stripes = 0.5 + 0.5*cos(s.local.x*24.0);
    light += 0.60*within(p, bent, dither)*(1.0 - fresnel)*(1.0 - s.melt)*(0.52 + 0.26*freckles + 0.45*stripes*stripes);
    // The foot spreads out into a thin film of slime over the sand.
    light = mix(light, dryLight(0.34 + 0.2*sandRidges(p), slant, reach, net, open, air), s.melt*0.85);
  }
  vec3 press = p - uFinger;
  light += exp(-9.0*dot(press, press))*vec2(0.22, 0.10); // a faint glint under the finger
  return light + gloss*(1.0 - 0.9*s.melt) + rim*(0.25 + 0.35*reach)*open*vec2(0.9, 0.16)*(1.0 - s.melt);
}
