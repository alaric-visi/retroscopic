// Splinters that have come loose. Each drifts out from the plate it broke from, then starts again.
in vec4 aOrigin;    // where it broke away, random seed
in vec3 aHeading;
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out float vHeat;

mat3 tumble(vec3 axis, float angle){
  float c = cos(angle), s = sin(angle);
  return mat3(c) + (1.0 - c)*outerProduct(axis, axis) + s*mat3(0, axis.z, -axis.y, -axis.z, 0, axis.x, axis.y, -axis.x, 0);
}

void main(){
  float seed = aOrigin.w;
  float age = fract(uTime*(0.018 + 0.03*fract(seed*5.3)) + seed*7.0);
  float size = (0.0045 + 0.020*pow(fract(seed*31.7), 5.0)) * smoothstep(0.0, 0.08, age) * smoothstep(1.0, 0.7, age);
  mat3 spin = tumble(normalize(aHeading.yzx + 0.3), uTime*(0.4 + 1.6*fract(seed*3.1)) + seed*TAU);
  vec3 stretch = vec3(1.0, 0.45 + 0.4*fract(seed*13.0), 0.25 + 0.5*fract(seed*19.0));
  vec3 centre = aOrigin.xyz + aHeading*(0.03 + 0.75*age);
  vWorld = (modelMatrix * vec4(centre + spin*(position*stretch*size), 1.0)).xyz;
  vNormal = mat3(modelMatrix) * spin * (normal/stretch);
  vHeat = pow(1.0 - age, 4.0) * stress(aOrigin.xyz, uTime);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
