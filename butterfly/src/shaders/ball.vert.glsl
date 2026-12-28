in vec3 aCentre;
in vec3 aRadii;
in vec2 aLook;               // brightness, finish
out vec3 vWorld;
out vec3 vNormal;
out vec3 vBall;              // position on the unit ball
flat out vec2 vLook;
void main(){
  vBall = position;
  vLook = aLook;
  vWorld = (modelMatrix * vec4(aCentre + position*aRadii, 1.0)).xyz;
  vNormal = mat3(modelMatrix) * normalize(position / aRadii);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
