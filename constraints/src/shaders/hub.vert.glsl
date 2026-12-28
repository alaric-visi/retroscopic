// The boss at the middle of a vortex, where its arms meet.
layout(location = 0) in vec3 aBall;
layout(location = 1) in vec4 aVortex;
layout(location = 2) in vec3 aAngles;
void main(){
  Vortex v = findVortex(aVortex.x, aVortex.y, aVortex.z, aAngles.xy);
  float size = 0.055 * v.radius;
  float beat = 0.5 + 0.5*sin(uTime*1.7 + aVortex.w);
  vPosition = v.centre + vec3(0.0, 0.0, funnelHeight(v, 0.0)) + aBall*size;
  vNormal = aBall;
  vSurface = vec2(aBall.z*7.0, 0.0);
  vLight = vec2(1.0, 0.25 + 0.5*beat);
  vPulse = 0.0;
  gl_Position = uViewProj * vec4(vPosition, 1.0);
}
