// Quick answers read from the two blocks: how far the polyp is, and how much light is in the water.
uniform sampler3D uField;
uniform sampler3D uGlow;

const float MELT = 0.50; // how gently the body runs into the floor

/** The blocks are stacked in layers from bottom to top. */
vec3 inRoom(vec3 p){ return ((p - MIDDLE)/ROOM*0.5 + 0.5).xzy; }

/** Outside the block, the least that the distance could be. */
float roughPolyp(vec3 p){
  vec3 nearest = clamp(p, MIDDLE - ROOM, MIDDLE + ROOM);
  float d = textureLod(uField, inRoom(nearest), 0.0).r;
  return p == nearest ? d : length(vec2(max(d, 0.0), distance(p, nearest)));
}

/** The polyp and the floor it has melted into. */
float roughDistance(vec3 p){ return smin(roughPolyp(p), p.y - FLOOR, MELT); }

/** x is the main light, y the light of the bubbles. Beyond the block there is nothing to cast a shadow. */
vec2 airLight(vec3 p){
  vec3 edge = abs(p - MIDDLE)/ROOM;
  float beyond = smoothstep(0.8, 1.0, max(edge.x, max(edge.y, edge.z)));
  return mix(textureLod(uGlow, inRoom(p), 0.0).rg, vec2(1.0, 0.0), beyond);
}

/** Where a ray leaves the block. */
float exitFrom(vec3 from, vec3 dir){
  vec3 far = max((MIDDLE - ROOM - from)/dir, (MIDDLE + ROOM - from)/dir);
  return min(far.x, min(far.y, far.z));
}

/** How much light gets from a place to another: 1 for all of it. Some of it passes through the polyp. `blur` is the size of the source. */
float passage(vec3 from, vec3 to, float start, float blur, int steps){
  vec3 dir = to - from;
  float whole = length(dir), light = 1.0, inside = 0.0, t = start;
  dir /= whole;
  float end = min(whole, exitFrom(from, dir));
  for (int i = 0; i < steps && t < end; i++){
    float d = roughPolyp(from + dir*t), stride = clamp(abs(d), 0.06, 0.6);
    light = min(light, 0.5 + 0.5*d/(blur*t + 0.01));
    if (d < 0.0) inside += stride;
    t += stride;
  }
  light = clamp(light, 0.0, 1.0);
  return mix(exp(-inside*2.6/uClear)*0.75, 1.0, light*light*(3.0 - 2.0*light));
}
