in vec2 aPlan;               // position on the flat pattern
uniform vec4 uMapping;       // pattern position to texture coordinates
out vec3 vWorld;
out vec3 vNormal;
out vec2 vPlan;
out vec2 vUv;
flat out vec3 vAcross;
flat out vec3 vOutward;
void main(){
  mat3 toWorld = mat3(modelMatrix);
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vNormal = toWorld * normal;
  vAcross = toWorld * vec3(1.0, 0.0, 0.0);
  vOutward = toWorld * vec3(0.0, 0.0, -1.0);
  vPlan = aPlan;
  vUv = uMapping.xy + aPlan*uMapping.zw;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
