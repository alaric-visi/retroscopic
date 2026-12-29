// Each cell leaves one point of trail behind it. A few carry a light.
uniform sampler2D uCells;
flat out vec2 vTrail;
void main(){
  vec4 cell = texelFetch(uCells, ivec2(gl_VertexID % CELLS, gl_VertexID / CELLS), 0);
  vTrail = vec2(0.11, gl_VertexID % 640 == 0 ? 1.0 : 0.0);
  gl_PointSize = vTrail.y > 0.0 ? 2.0 : 1.0;
  gl_Position = vec4(cell.xy*2.0 - 1.0, 0.0, 1.0);
}
