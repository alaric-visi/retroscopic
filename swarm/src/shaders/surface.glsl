// What a firefly is made of. FINE is set for the full model, which is seen close up.
struct Look {       // the same for a whole part of one firefly
  int part;
  vec3 skin;        // shade, seed, length on screen in pixels
  vec4 light;       // from pose.frag.glsl, as is the next
  vec4 air;
};

const float LANTERN_STARTS = 0.66;   // along the body


#ifdef FINE
// Tilts the surface by a height drawn on it, without needing to know which way its uv runs.
vec3 embossed(vec3 at, vec3 n, float height){
  vec3 across = dFdx(at), down = dFdy(at);
  vec3 r1 = cross(down, n), r2 = cross(n, across);
  float area = dot(across, r1);
  vec3 slope = sign(area)*(dFdx(height)*r1 + dFdy(height)*r2);
  return normalize(max(abs(area), 1e-9)*n - slope);
}
float pits(vec2 p){
  vec2 cell = floor(p), f = fract(p) - 0.5;
  float r = hash(uint(cell.x*57.0 + cell.y*131.0 + 9000.0));
  return fall(0.12, 0.32, length(f + (r - 0.5)*0.35));
}
#endif
// x = how bright a point of the solid parts looks from the eye, y = how much of that is from lanterns
vec2 solidLook(Look look, vec3 at, vec3 n, vec2 uv){
  vec3 v = -normalize(at);
  n = normalize(n);
  if (dot(n, v) < 0.0) n = -n;
  float tone = look.skin.x, height = 0.0, glow = 0.0;
  Skin skin = Skin(0.10 + 0.16*tone, 0.30 + 0.35*tone, 0.34);

  if (look.part == BODY){
    float bands = 0.5 + 0.5*cos(uv.y*TAU*9.0);
    float tail = smoothstep(LANTERN_STARTS - 0.02, LANTERN_STARTS + 0.03, uv.y);
    skin.shade *= mix(0.55, 1.5, bands*0.5 + tail*0.5);
    skin.shine *= 0.7;
    glow = tail*(0.35 + 0.65*bands)*fall(0.9, 1.0, uv.y);
    height = bands*0.022;
#ifdef FINE
    // Short hairs on the chest, and pores in the lantern.
    height += 0.010*pits(uv*vec2(46.0, 60.0));
    glow *= 0.8 + 0.4*pits(uv*vec2(34.0, 48.0));
#endif
  } else if (look.part == SHIELD){
    float rim = smoothstep(0.80, 0.97, abs(cos(uv.x*TAU)));
    float mark = fall(0.35, 0.55, length(vec2(cos(uv.x*TAU)*1.2, (uv.y - 0.5)*2.4)));
    skin.shade *= mix(1.5, 0.35, mark) + rim*1.6;
    skin.rough = 0.28;
  } else if (look.part == CASE){
    float edge = smoothstep(0.42, 0.49, abs(uv.x - 0.5));
    skin.shade = mix(skin.shade*0.7, 0.42, edge);
    skin.shine += 0.22;
#ifdef FINE
    height = 0.020*sq(sin(uv.x*TAU*3.0)) - 0.012*pits(uv*vec2(18.0, 38.0));
#endif
  } else if (look.part == EYE){
    skin = Skin(0.02, 0.75, 0.22);
#ifdef FINE
    vec2 lens = uv*vec2(26.0, 17.0);
    lens.x += 0.5*mod(floor(lens.y), 2.0);
    height = 0.007*fall(0.1, 0.5, length(fract(lens) - 0.5));
#endif
  }
#ifdef FINE
  // Too small to see from here, detail would only sparkle.
  n = embossed(at, n, height*smoothstep(40.0, 140.0, look.skin.z));
  if (dot(n, v) < 0.02) n = normalize(n + v*(0.04 - dot(n, v)));
#endif

  float cool = lamps(skin, at + uEye.xyz, n, v, look.air.x*turnedDown(at)) + scopeLamp(skin, at, n, v);
  float own = glow*(0.05 + look.air.y*7.0)*(0.55 + 0.45*max(dot(n, v), 0.0));
  // Its own lantern also lights its legs, its wing cases and the back of its neck.
  float spill = look.part == BODY ? 0.0 : look.air.y*0.35*skin.shade;
  float warm = neighbours(skin, n, v, look.light) + own + spill;
  return vec2(cool + warm, warm)*look.air.z + look.air.w*vec2(1.0, 0.4);
}

// A see-through wing: the same two numbers, then how much it hides of what is behind it.
vec3 wingLook(Look look, vec3 at, vec3 n, vec2 uv, float veins){
  vec3 v = -normalize(at);
  n = normalize(n);
  if (dot(n, v) < 0.0) n = -n;
  // A film this thin mirrors some shades and not others, depending on the angle.
  float facing = dot(n, v);
  float film = 0.5 + 0.5*cos(TAU*(1.2 + uv.x*1.4 + uv.y*0.9 + look.skin.y)*(0.6 + facing));
  Skin skin = Skin(mix(0.05, 0.22, veins), mix(0.10 + 0.25*film, 0.3, veins), 0.38);
  vec3 p = at + uEye.xyz;
  float cool = lamps(skin, p, n, v, look.air.x*turnedDown(at)) + scopeLamp(skin, at, n, v);
  // Lamp light shining through from behind.
  cool += max(dot(-n, normalize(-p)), 0.0)*look.air.x*turnedDown(at)*(0.35 - 0.2*veins);
  float warm = neighbours(skin, n, v, look.light) + look.air.y*0.30*fall(0.0, 0.9, uv.y)*(0.3 + veins);
  float cover = mix(0.10 + 0.20*pow(max(1.0 - facing, 0.0), 3.0), 0.75, veins);
  return vec3(vec2(cool + warm, warm)*look.air.z + look.air.w*cover*vec2(1.0, 0.4), cover);
}
