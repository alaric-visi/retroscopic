// The galaxy. Edits here show up live.
// From outside: SIGHT is how far the camera sees, richness(p) is a rough map of where the
// light is, uTime is in seconds.

#define STEPS 90
#define csqr(a) vec2(a.x*a.x - a.y*a.y, 2.0*a.x*a.y)

// How much glowing matter is at a point.
float swirls(vec3 p){
  vec3 centre = p;
  float matter = 0.0;
  for (int i = 0; i < 12; i++){
    p = 0.7*abs(p)/dot(p, p) - 0.7;
    p.yz = csqr(p.yz);
    p = p.zxy;
    matter += exp(-(i < 9 ? 19.0 : 32.0)*abs(dot(p, centre))); // the last levels are the finest threads
  }
  return matter;
}

// How strongly matter blocks the view, per unit of distance. Knots are far denser than haze.
float opacity(float matter){ return (exp(2.0*matter) - 1.0)/11.0; }

float brightness(float matter){ return opacity(min(matter, 3.0))*matter; }

// Dims the haze right in front of the camera, and the far half of the galaxy, so that what is
// between them stands out.
float spotlight(float distance){
  return mix(0.3, 1.0, smoothstep(1.0, 8.0, distance))*mix(1.0, 0.45, smoothstep(14.0, 20.0, distance));
}

// Follows one line of sight. Returns x: gas light, y: hot light, z: depth, w: how clear the view is.
vec4 march(vec3 eye, vec3 dir, float dither){
  float gas = 0.0, hot = 0.0, clear = 1.0, depth = 0.0, weight = 1e-5;
  float t = 0.0;
  for (int i = 0; i < STEPS && t < SIGHT && clear > 0.02; i++){
    float stride = clamp(0.16/sqrt(richness(eye + dir*t) + 1e-4), 0.03, 0.9);
    float at = t + stride*dither;
    float matter = swirls(eye + dir*at);
    float blocked = 1.0 - exp(-opacity(matter)*stride);
    float light = clear*blocked*0.4*matter*spotlight(at);
    gas += light;
    hot += light*smoothstep(1.1, 3.2, matter);
    depth += light*matter*at;
    weight += light*matter;
    clear *= 1.0 - blocked;
    t += stride;
  }
  return vec4(gas, hot, depth/weight, clear);
}
