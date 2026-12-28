uniform float uTime;

// The original piece's three lights, which its unlit materials ignored.
const vec3 KEY = vec3(0.5145, 0.6860, 0.5145);
const vec3 FILL = vec3(-0.8165, 0.4082, 0.4082);
const vec3 RIM = vec3(0.0, -0.1961, -0.9806);

struct Surface {
  vec3 normal;
  float albedo;
  float gloss;               // 0 rough .. 1 polished
  float through;             // light that shines through from behind
  float cavity;              // 1 open .. 0 buried in a gap
  float glow;                // light the surface gives off itself
};

// A small studio to reflect: an overhead panel, a strip light and a dark floor.
float studio(vec3 r, float gloss){
  float soft = mix(0.45, 0.08, gloss);
  float panel = smoothstep(0.62 - soft, 0.62 + soft, r.y);
  float strip = smoothstep(0.08 + soft, 0.0, abs(r.x*0.8 + r.y*0.3 - 0.35)) * smoothstep(-0.3, 0.5, r.z);
  return 0.05 + 0.07*r.y + 0.55*panel + 0.50*strip;
}

vec3 eyeDirection(vec3 world){ return normalize(cameraPosition - world); }

// Returns signal strength in x and glow in y.
vec2 shade(Surface s, vec3 world){
  vec3 v = eyeDirection(world);
  float key = max(dot(s.normal, KEY), 0.0);
  float fresnel = pow(1.0 - clamp(dot(s.normal, v), 0.0, 1.0), 5.0);
  float power = exp2(3.0 + 5.0*s.gloss);
  float highlight = pow(max(dot(s.normal, normalize(KEY + v)), 0.0), power) * (0.2 + power*0.010);

  float lit = s.albedo * (0.15 + 1.05*key + 0.32*max(dot(s.normal, FILL), 0.0) + 0.40*max(dot(s.normal, RIM), 0.0));
  lit += s.albedo * s.through * 0.55*max(dot(-s.normal, KEY), 0.0);
  lit += (0.10 + s.albedo) * s.gloss * (0.30*studio(reflect(-v, s.normal), s.gloss)*(0.5 + 1.8*fresnel) + 0.9*highlight*step(0.001, key));
  lit *= s.cavity;

  float fog = exp(-0.055*max(distance(cameraPosition, world) - 3.0, 0.0));
  // Capped near full brightness, or anti-aliasing cannot soften the edges of highlights.
  return vec2(min(lit + s.glow*0.8, 1.7), min(s.glow, 3.0)) * fog;
}
