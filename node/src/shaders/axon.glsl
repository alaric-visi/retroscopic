uniform highp sampler2D uLinks;    // two rows, written by network.ts

struct Axon { Cell from; Cell to; float start; float end; float pulse; float seed; float span; vec3 c1; vec3 c2; vec3 flatWay; };

// A gentle bow or S-bend from one cell to the other. The curve lies in a plane, so the tube never twists.
Axon axonAt(float index){
  int i = int(index + 0.5);
  vec4 ends = texelFetch(uLinks, ivec2(i, 0), 0);
  vec4 state = texelFetch(uLinks, ivec2(i, 1), 0);
  Axon a;
  a.from = cellAt(ends.x);
  a.to = cellAt(ends.y);
  a.start = ends.z;
  a.end = ends.w;
  a.pulse = state.x;
  a.seed = state.y;
  vec3 way = a.to.centre - a.from.centre;
  a.span = length(way);
  a.flatWay = normalize(cross(way, hash31(a.seed*91.0) - 0.5));
  vec3 bow = cross(a.flatWay, way/a.span) * a.span * mix(0.10, 0.30, hash11(a.seed*37.0));
  a.c1 = a.from.centre + way*0.3 + bow;
  a.c2 = a.from.centre + way*0.7 + bow*mix(-0.9, 1.0, hash11(a.seed*53.0));
  return a;
}

vec3 pointOn(Axon a, float t){
  float s = 1.0 - t;
  return s*s*s*a.from.centre + 3.0*s*s*t*a.c1 + 3.0*s*t*t*a.c2 + t*t*t*a.to.centre;
}

vec3 headingOn(Axon a, float t){
  float s = 1.0 - t;
  return normalize(s*s*(a.c1 - a.from.centre) + 2.0*s*t*(a.c2 - a.c1) + t*t*(a.to.centre - a.c2));
}
