// Motes circling the core. They show the beams, because each is lit only when the cage lets light through.
in vec4 aMote;      // position, random seed
uniform float uPixelsPerUnit;
out float vLight;
void main(){
  float seed = aMote.w, turn = uTime*(0.02 + 0.05*fract(seed*7.7));
  vec3 p = aMote.xyz + 0.10*sin(uTime*vec3(0.31, 0.27, 0.23)*(0.6 + seed) + seed*vec3(31.0, 57.0, 83.0));
  p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  float size = (0.007 + 0.012*pow(fract(seed*9.7), 3.0)) * uPixelsPerUnit / max(-view.z, 0.3);
  gl_PointSize = clamp(size, 1.5, 24.0);
  float coverage = min(size*size / 2.25, 1.0);
  vLight = coverage * (0.05 + 0.75*cageLight(p)*starPulse() / (0.5 + 0.25*dot(p, p))) / (1.0 + 0.01*size*size);
}
