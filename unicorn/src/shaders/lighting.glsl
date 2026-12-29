uniform highp sampler2DShadow uShadow;
uniform mat4 uShadowMatrix;
uniform sampler2D uMirror;    // the unicorn upside down: brightness, and how solid
uniform vec2 uSceneSize;
uniform vec4 uHorn;           // position of the horn's light, and strength

const float SUNLIGHT = 1.25;

// 1 in full sun, 0 in shadow.
float sunlight(vec3 at, float bias){
  vec3 p = (uShadowMatrix * vec4(at, 1.0)).xyz;
  if (any(greaterThan(abs(p - 0.5), vec3(0.499)))) return 1.0;
  float lit = 0.0;
  const float texel = 1.0/2048.0;
  for (int i = 0; i < 4; i++){
    vec2 corner = vec2(float(i & 1), float(i >> 1))*1.6 - 0.8;
    lit += texture(uShadow, vec3(p.xy + corner*texel, p.z - bias));
  }
  return lit*0.25;
}

// Soft light from the sky and sand for a surface facing `n`. Brightest from the sunset, dimmest from below.
float ambient(vec3 n){
  float sunset = max(dot(n, normalize(vec3(uSun.x, 0.25, uSun.z))), 0.0);
  float overhead = 0.5 + 0.5*n.y;
  float sea = max(dot(n, vec3(-0.62, 0.42, 0.66)), 0.0);   // pale light from the side away from the sun
  return 0.055 + 0.10*overhead + 0.26*sunset*sunset + 0.30*sea*sea;
}

float hornLight(vec3 at, vec3 n){
  vec3 to = uHorn.xyz - at;
  float d2 = dot(to, to) + 0.02;
  return uHorn.w * max(dot(n, to)/sqrt(d2)*0.7 + 0.3, 0.0) / (d2*(1.0 + d2));
}

float gloss(vec3 n, vec3 eye, vec3 light, float sharpness){
  return pow(max(dot(n, normalize(eye + light)), 0.0), sharpness) * (sharpness + 8.0)/8.0;
}
float fresnel(float facing, float base){ return base + (1.0 - base)*pow(1.0 - clamp(facing, 0.0, 1.0), 5.0); }
