out vec3 vDirection;
void main(){
  vDirection = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
