// One shard of a plate, lifted and tilted by the stress passing through it.
in vec3 aFaceNormal;
in vec3 aTangent;
in vec4 aShard;     // centre, random seed
in vec4 aSurface;   // plating uv, depth into the plate 0..1, distance from the crack

uniform float uTime;

out vec3 vWorld;
out vec3 vNormal;
out vec3 vFaceNormal;
out vec3 vTangent;
out vec4 vSurface;
out float vHeat;
flat out float vSeed;

vec3 turn(vec3 v, vec3 axis, float angle){
  return v*cos(angle) + cross(axis, v)*sin(angle) + axis*dot(axis, v)*(1.0 - cos(angle));
}

void main(){
  float seed = aShard.w, wild = fract(seed*17.13);
  float heat = stress(aShard.xyz, uTime);
  float bob = 0.5 + 0.5*sin(uTime*(0.5 + wild) + seed*TAU);
  float lift = 0.006*wild + heat*(0.018 + 0.085*wild*wild)*(0.75 + 0.25*bob);
  float swing = heat*(fract(seed*7.7) - 0.5)*0.55;

  vec3 axis = turn(aTangent, aFaceNormal, seed*TAU);
  vec3 local = aShard.xyz + turn(position - aShard.xyz, axis, swing) + aFaceNormal*lift;
  mat3 toWorld = mat3(modelMatrix);
  vWorld = (modelMatrix * vec4(local, 1.0)).xyz;
  vNormal = toWorld * turn(normal, axis, swing);
  vFaceNormal = toWorld * turn(aFaceNormal, axis, swing);
  vTangent = toWorld * turn(aTangent, axis, swing);
  vSurface = aSurface;
  vHeat = heat;
  vSeed = seed;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
