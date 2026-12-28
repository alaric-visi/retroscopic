// Fills the screen, behind everything.
out vec3 vDir;
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vDir = uForward*uFocal + uRight*p.x*uAspect + uUp*p.y;
  gl_Position = vec4(p, 1.0, 1.0);
}
