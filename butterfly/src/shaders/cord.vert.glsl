in vec3 aLook;               // position along, brightness, rings
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLook;
void main(){
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vNormal = mat3(modelMatrix) * normal;
  vLook = aLook;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
