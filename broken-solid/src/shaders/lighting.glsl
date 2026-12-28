uniform float uTime;
uniform vec3 uKeyDirection;
uniform mat4 uShadowMatrix;
uniform highp sampler2DShadow uShadowMap;

struct Surface {
  vec3 normal;
  float albedo;
  float gloss;               // 0 rough .. 1 polished
  float metal;
  float cavity;              // 1 open .. 0 buried in a gap
  float glow;                // light the surface gives off itself
};

float keyVisibility(vec3 world, vec3 normal){
  vec3 p = (uShadowMatrix * vec4(world + normal*0.018, 1.0)).xyz * 0.5 + 0.5;
  float texel = 1.0 / float(textureSize(uShadowMap, 0).x);
  float sum = 0.0;
  for (int i = 0; i < 4; i++){
    vec2 corner = vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0;
    sum += texture(uShadowMap, vec3(p.xy + corner*texel, p.z - 0.0012));
  }
  return sum * 0.25;
}

// A small studio for metal to reflect: overhead panel, a strip light and a dark floor.
float studio(vec3 r, float gloss){
  float soft = mix(0.45, 0.06, gloss);
  float panel = smoothstep(0.62 - soft, 0.62 + soft, r.y);
  float strip = smoothstep(0.08 + soft, 0.0, abs(r.x*0.8 + r.y*0.3 - 0.35)) * smoothstep(-0.3, 0.5, r.z);
  return 0.07 + 0.09*r.y + 0.62*panel + 0.55*strip;
}

// Returns signal strength in x and glow in y.
vec2 shade(Surface s, vec3 world){
  vec3 toEye = cameraPosition - world;
  float dist = length(toEye);
  vec3 v = toEye / dist;
  float facing = clamp(dot(s.normal, v), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 5.0);

  float key = max(dot(s.normal, uKeyDirection), 0.0);
  if (key > 0.0) key *= keyVisibility(world, s.normal);
  float power = exp2(3.0 + 6.0*s.gloss);
  float highlight = pow(max(dot(s.normal, normalize(uKeyDirection + v)), 0.0), power) * (0.25 + power*0.012);

  vec3 toGhost = -world;   // the ghost glows at the origin
  float ghost = max(dot(s.normal, normalize(toGhost)), 0.0) / (1.0 + 1.6*dot(toGhost, toGhost));

  float lit = s.albedo * (0.15 + 0.05*s.normal.y + 0.13*facing + 1.08*key + 1.1*ghost);
  lit += studio(reflect(-v, s.normal), s.gloss) * mix(0.08, 0.42, s.metal) * (0.6 + 1.4*fresnel);
  lit += highlight * key * mix(0.25, 0.9, s.metal);
  lit *= s.cavity;

  float fog = exp(-0.10*max(dist - 2.0, 0.0)*max(dist - 2.0, 0.0));
  // Capped near full brightness, or anti-aliasing cannot soften the edges of highlights.
  return vec2(min(lit + s.glow*0.75, 1.8), min(s.glow, 4.0)) * fog;
}
