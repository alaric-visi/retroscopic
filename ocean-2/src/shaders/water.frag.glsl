uniform float time;
uniform vec3  sunDirection;
uniform vec3  sunColor;
uniform vec3  waterColor;
uniform vec3  cameraPos;
varying vec3  vWorldPos;
varying vec2  vUv;

float waveH(float x, float z, float t) {
  float y = 0.0;
  y += 1.20 * sin(0.08 * x + 0.90 * t);
  y += 0.70 * sin(0.13 * z + 1.30 * t + 0.50);
  y += 0.50 * sin(0.10 * x + 0.08 * z + 1.70 * t + 1.20);
  y += 0.30 * sin(0.20 * x - 0.14 * z + 2.30 * t + 2.10);
  y += 0.15 * sin(0.40 * z + 3.10 * t + 0.30);
  y += 0.20 * sin(0.30 * x + 0.15 * z - 2.50 * t + 1.80);
  y += 0.08 * sin(0.60 * x + 0.50 * z + 4.00 * t + 0.70);
  y += 0.05 * sin(0.90 * z - 0.40 * x + 3.50 * t + 2.40);
  return y;
}

vec3 waveNormal(float x, float z, float t) {
  float eps = 0.5;
  float h  = waveH(x,       z,       t);
  float hx = waveH(x + eps, z,       t);
  float hz = waveH(x,       z + eps, t);
  return normalize(vec3(-(hx - h) / eps, 1.0, -(hz - h) / eps));
}

void main() {
  float x = vWorldPos.x;
  float z = vWorldPos.z;

  vec3 N = waveNormal(x, z, time);
  vec3 V = normalize(cameraPos - vWorldPos);
  vec3 L = normalize(sunDirection);

  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.85 + 0.04;
  float spec    = pow(max(dot(reflect(-L, N), V), 0.0), 512.0) * 3.0;

  vec3 shallowColor = vec3(0.0, 0.25, 0.35);
  float depth = clamp(N.y, 0.0, 1.0);
  vec3 waterC = mix(waterColor, shallowColor, depth * 0.4);
  vec3 skyRefl = mix(vec3(0.55, 0.32, 0.12), vec3(0.1, 0.2, 0.5), clamp(N.y * 1.5, 0.0, 1.0));

  vec3 col = mix(waterC, skyRefl, fresnel);
  col += sunColor * spec;

  // Subtle foam on wave crests
  float waveTop = clamp((N.y - 0.85) * 8.0, 0.0, 1.0);
  col = mix(col, vec3(1.0), waveTop * 0.18);

  gl_FragColor = vec4(col, 0.95);
}
