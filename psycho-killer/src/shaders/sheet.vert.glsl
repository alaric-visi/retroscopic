layout(location = 0) in vec2 aSheet;     // -1 to 1
out vec2 vSheet;                         // where on the sheet, before it was bent
out float vHeight;

void main(){
  vSheet = aSheet*uStage.xy*1.7;
  vec3 p = onSheet(vSheet);
  vHeight = p.z - SHEET_DEPTH;
  gl_Position = uViewProj*vec4(p, 1.0);
}
