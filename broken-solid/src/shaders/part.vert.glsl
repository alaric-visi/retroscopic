// Girders, hubs and filaments. All are instanced.
in float aFinish;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUv;
out float vAlong;            // distance along the part's own axis
flat out int vFinish;
flat out float vSeed;
void main(){
  mat4 place = modelMatrix * instanceMatrix;
  vWorld = (place * vec4(position, 1.0)).xyz;
  vNormal = mat3(place) * normal;
  vUv = uv;
  vAlong = position.z * length(instanceMatrix[2].xyz);
  vFinish = int(aFinish + 0.5);
  vSeed = fract(float(gl_InstanceID)*0.61803 + 0.137);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
