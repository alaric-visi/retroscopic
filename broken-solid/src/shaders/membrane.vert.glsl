in vec3 aFromSides;   // distance to each side of the triangle
out vec3 vWorld;
out vec3 vNormal;
out vec3 vRest;
out vec2 vUv;
out vec3 vFromSides;
void main(){
  vRest = position;
  vUv = uv;
  vFromSides = aFromSides;
  vNormal = mat3(modelMatrix) * normal;
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
