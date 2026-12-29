// Reads the cloth: a smooth surface through its 65 x 65 points, with its slopes and its bend.
uniform sampler2D uCloth;     // positions, then velocities above them

struct Silk { vec3 place; vec3 across; vec3 up; float hollow; };

vec4 weights(float t){
  float s = 1.0 - t;
  return vec4(s*s*s, 3.0*t*t*t - 6.0*t*t + 4.0, 3.0*s*s*s - 6.0*s*s + 4.0, t*t*t)/6.0;
}
vec4 slopes(float t){
  float s = 1.0 - t;
  return vec4(-0.5*s*s, 1.5*t*t - 2.0*t, -1.5*s*s + 2.0*s, 0.5*t*t);
}
vec4 bends(float t){ return vec4(1.0 - t, 3.0*t - 2.0, 1.0 - 3.0*t, t); }

vec3 clothPoint(ivec2 node){ return texelFetch(uCloth, clamp(node, ivec2(0), ivec2(NODES - 1)), 0).xyz; }

Silk silkAt(vec2 uv){
  vec2 g = uv*float(NODES - 1);
  ivec2 corner = ivec2(min(floor(g), float(NODES - 2)));
  vec2 t = g - vec2(corner);
  vec4 wx = weights(t.x), wy = weights(t.y);
  vec4 sx = slopes(t.x), sy = slopes(t.y);
  vec4 bx = bends(t.x), by = bends(t.y);
  Silk silk = Silk(vec3(0), vec3(0), vec3(0), 0.0);
  vec3 bend = vec3(0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++){
    vec3 p = clothPoint(corner + ivec2(i, j) - 1);
    silk.place += p*wx[i]*wy[j];
    silk.across += p*sx[i]*wy[j];
    silk.up += p*wx[i]*sy[j];
    bend += p*(bx[i]*wy[j] + wx[i]*by[j]);
  }
  // Above 0 at the bottom of a fold, below 0 on its crest, seen from the front.
  silk.hollow = dot(bend, normalize(cross(silk.across, silk.up)))/length(silk.across);
  return silk;
}

vec3 clothVelocity(vec2 uv){
  ivec2 node = clamp(ivec2(uv*float(NODES - 1) + 0.5), ivec2(0), ivec2(NODES - 1));
  return texelFetch(uCloth, node + ivec2(0, NODES), 0).xyz;
}

vec4 project(vec3 place){
#ifdef FROM_LAMP
  return vec4((uLampView*vec4(place, 1.0)).xyz*2.0 - 1.0, 1.0);
#else
  return uViewProj*vec4(place, 1.0);
#endif
}
