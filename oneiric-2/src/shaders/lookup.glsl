// Quick answers read from the two blocks: how far the sculpture is, and how much light is in the air.
uniform sampler3D uField;
uniform sampler3D uGlow;

/** The blocks are stacked in layers from bottom to top. */
vec3 inRoom(vec3 p){ return (p/ROOM*0.5 + 0.5).xzy; }

float roughDistance(vec3 p){ return textureLod(uField, inRoom(p), 0.0).r; }

/** The nearest place on the knot. Never blended, since neighbours may be near different parts of it. */
float roughPlace(vec3 p){
  ivec3 size = textureSize(uField, 0);
  return texelFetch(uField, clamp(ivec3(inRoom(p)*vec3(size)), ivec3(0), size - 1), 0).g;
}

/** x is the main light, y the light of the heart. */
vec2 airLight(vec3 p){ return textureLod(uGlow, inRoom(p), 0.0).rg; }

/** Where a ray enters and leaves the room. */
vec2 crossing(vec3 from, vec3 dir){
  vec3 inverse = 1.0/dir;
  vec3 a = (-ROOM - from)*inverse, b = (ROOM - from)*inverse;
  vec3 near = min(a, b), far = max(a, b);
  return vec2(max(max(near.x, near.y), max(near.z, 0.0)), min(far.x, min(far.y, far.z)));
}

/** How much light gets from a place to another: 1 for all of it. `blur` is the size of the source. */
float passage(vec3 from, vec3 to, float start, float blur, int steps){
  vec3 dir = to - from;
  float whole = length(dir), light = 1.0, t = start;
  dir /= whole;
  float end = min(whole, crossing(from, dir).y);
  for (int i = 0; i < steps && t < end; i++){
    float d = roughDistance(from + dir*t);
    light = min(light, 0.5 + 0.5*d/(blur*t + 0.01));
    if (light < 0.02) break;
    t += clamp(d, 0.05, 0.8);
  }
  light = clamp(light, 0.0, 1.0);
  return light*light*(3.0 - 2.0*light);
}
