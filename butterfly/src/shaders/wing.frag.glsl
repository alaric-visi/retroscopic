// The membrane: baked relief and pattern, covered in scales that each catch the light separately.
in vec3 vWorld;
in vec3 vNormal;
in vec2 vPlan;
in vec2 vUv;
flat in vec3 vAcross;
flat in vec3 vOutward;
out vec4 fragColor;

uniform sampler2D uRelief;    // normal xy, height, glow
uniform sampler2D uPattern;   // brightness, gloss, light through, scale strength
uniform sampler2D uScales;    // normal xy, brightness, height

const float TILES = 1.55;     // scale tiles per unit

void main(){
  vec3 v = eyeDirection(vWorld), face = normalize(vNormal);
  if (dot(face, v) < 0.0) face = -face;                    // both sides of the wing are finished

  vec4 relief = texture(uRelief, vUv), pattern = texture(uPattern, vUv);
  // Rows of scales run across the wing's length, which leans about 45 degrees.
  vec4 scale = texture(uScales, mat2(0.8, 0.6, -0.6, 0.8) * vPlan * TILES);
  vec2 tilt = (scale.xy*2.0 - 1.0) * mat2(0.8, 0.6, -0.6, 0.8);
  vec2 bump = (relief.xy*2.0 - 1.0) + tilt*0.75*pattern.a;

  Surface s;
  s.normal = normalize(face + vAcross*bump.x + vOutward*bump.y);
  // Layered scales interfere with light, so bands of brightness sweep over the wing as it turns.
  float film = 0.5 + 0.5*cos(TAU*(2.2*dot(s.normal, v) + 0.55*vPlan.x + 0.30*vPlan.y + 0.25*scale.b));
  s.albedo = pattern.r * mix(1.0, 0.45 + 1.10*scale.b, pattern.a) * (0.60 + 0.85*film);
  s.gloss = pattern.g + 0.22*film;
  s.through = pattern.b;
  s.cavity = mix(1.0, 0.55 + 0.45*scale.a, pattern.a) * (0.55 + 0.45*smoothstep(0.0, 0.35, relief.b));
  s.glow = relief.a * (0.25 + 0.95*scale.b) * scale.a;
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}
