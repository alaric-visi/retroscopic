uniform samplerCube uCourtyard;

const vec3 MOON = vec3(0.42, 0.81, 0.41);   // a cool light from outside

struct Surface {
  vec3 normal;
  float albedo;
  float gloss;               // 0 rough .. 1 polished
  float metal;
  float cavity;              // 1 open .. 0 buried in a gap
  float glow;                // light the surface gives off itself
};

float courtyard(vec3 direction, float gloss){
  return textureLod(uCourtyard, direction, 6.0*(1.0 - gloss)).r * 4.0;
}

// Returns signal strength in x and glow in y.
vec2 shade(Surface s, vec3 world){
  vec3 toEye = cameraPosition - world;
  float dist = length(toEye), fromStar = length(world);
  vec3 v = toEye / dist, toStar = -world / fromStar;
  float facing = clamp(dot(s.normal, v), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 5.0);
  float power = exp2(3.0 + 6.0*s.gloss);

  float star = starPulse() * 1.5 / (0.6 + 0.12*fromStar*fromStar);
  if (fromStar > CAGE_RADIUS*1.15) star *= 0.06 + 0.94*cageLight(world);
  float starFacing = max(dot(s.normal, toStar), 0.0);
  float glint = pow(max(dot(s.normal, normalize(toStar + v)), 0.0), power) * (0.2 + power*0.010);

  float moonFacing = max(dot(s.normal, MOON), 0.0);
  float moonGlint = pow(max(dot(s.normal, normalize(MOON + v)), 0.0), power) * (0.2 + power*0.010);

  // Surfaces that face inwards see the dark interior, not the moon or the courtyard.
  float outside = smoothstep(-0.3, 0.5, -dot(s.normal, toStar));
  moonFacing *= outside;

  float lit = s.albedo * (0.012 + 0.03*facing + 0.22*moonFacing + 1.05*star*starFacing);
  lit += mix(0.15, 0.8, s.metal) * (star*glint*step(0.001, starFacing) + 0.8*moonGlint*moonFacing);
  lit += courtyard(reflect(-v, s.normal), s.gloss) * mix(0.05, 0.80, s.metal) * (0.55 + 0.9*fresnel) * mix(0.10, 1.0, outside);
  lit *= s.cavity;

  float haze = exp(-0.055*max(dist - 2.0, 0.0));
  // Capped near full brightness, or anti-aliasing cannot soften the edges of highlights.
  return vec2(min(lit + s.glow*0.75, 1.8), min(s.glow, 4.0)) * haze;
}
