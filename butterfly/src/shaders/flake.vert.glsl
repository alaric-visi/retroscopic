// A scale shaken loose from a wing, tumbling away and fading.
in vec4 aOrigin;             // where it left the wing, random seed
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vCorner;
flat out float vFade;
void main(){
  float seed = aOrigin.w, wild = fract(seed*37.7);
  float age = fract(uTime*(0.035 + 0.03*wild) + seed);
  vec3 start = (modelMatrix * vec4(aOrigin.xyz, 1.0)).xyz;
  vec3 drift = vec3(sin(seed*61.0), -0.55 - 0.5*wild, cos(seed*47.0)) * age * 0.9;
  drift += 0.10*sin(vec3(5.0, 7.0, 6.0)*age + seed*vec3(17.0, 29.0, 41.0));

  float spin = age*(9.0 + 16.0*wild) + seed*TAU;
  vec3 a = normalize(vec3(cos(spin), sin(spin*0.7), sin(spin)));
  vec3 b = normalize(cross(a, vec3(0.3, 1.0, sin(spin*0.4))));
  vFade = smoothstep(0.0, 0.08, age) * smoothstep(1.0, 0.6, age);
  float size = (0.004 + 0.005*wild) * vFade;
  vCorner = position.xy;
  vNormal = cross(a, b);
  vWorld = start + drift + (a*position.x + b*position.y*1.7)*size;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
