// Hangs the beams across the picture, level with the shell's horizon: the near lattice stays in front
// of them and everything inside the sphere sits behind.
out vec2 vUv;
void main(){
  float distance = length(cameraPosition), depth = distance - SHELL_RADIUS*SHELL_RADIUS/distance;
  vec4 clip = projectionMatrix * vec4(0.0, 0.0, -depth, 1.0);
  vUv = position.xy*0.5 + 0.5;
  gl_Position = vec4(position.xy, clip.z/clip.w, 1.0);
}
