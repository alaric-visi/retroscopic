in vec4 aMote;      // position, random seed
uniform float uTime;
uniform float uPixelsPerUnit;
out float vLight;
void main(){
  float seed = aMote.w;
  vec3 drift = 0.12*sin(uTime*vec3(0.11, 0.07, 0.09)*(0.6 + seed) + seed*vec3(31.0, 57.0, 83.0));
  vec4 view = viewMatrix * vec4(aMote.xyz + drift, 1.0);
  gl_Position = projectionMatrix * view;
  float size = (0.004 + 0.006*fract(seed*9.7)) * uPixelsPerUnit / max(-view.z, 0.3);
  gl_PointSize = clamp(size, 1.5, 24.0);
  float twinkle = 0.6 + 0.4*sin(uTime*(0.5 + seed) + seed*90.0);
  vLight = 0.11 * twinkle * min(size*size / 2.25, 1.0) * smoothstep(0.3, 1.0, -view.z) / (1.0 + 0.02*size*size);
}
