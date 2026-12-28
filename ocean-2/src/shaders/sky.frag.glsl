uniform vec3 sunDirection;
varying vec3 vWorldPos;
void main() {
  vec3 dir = normalize(vWorldPos);
  float sunDot = clamp(dot(dir, normalize(sunDirection)), 0.0, 1.0);
  float sundisk = pow(sunDot, 256.0) * 2.0;
  float haze = pow(clamp(1.0 - dir.y, 0.0, 1.0), 4.0) * 0.6;
  vec3 skyColor = mix(vec3(0.1, 0.2, 0.5), vec3(0.6, 0.35, 0.2), haze);
  skyColor += vec3(1.0, 0.85, 0.4) * sundisk;
  gl_FragColor = vec4(skyColor, 1.0);
}
