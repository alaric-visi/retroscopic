// One step of an inverse fast Fourier transform (Stockham's), along rows or columns.
uniform sampler2DArray uSource;
uniform float uSpan;    // 2, 4, 8 ... up to the width of the table
uniform float uUpright; // 1 for columns
layout(location = 0) out vec4 table0;
layout(location = 1) out vec4 table1;
layout(location = 2) out vec4 table2;

void main(){
  ivec2 at = ivec2(gl_FragCoord.xy);
  bool upright = uUpright > 0.5;
  int index = upright ? at.y : at.x, span = int(uSpan), reach = span/2;
  int first = index/span*reach + index % reach, second = first + TABLE_SIZE/2;
  ivec2 a = upright ? ivec2(at.x, first) : ivec2(first, at.y);
  ivec2 b = upright ? ivec2(at.x, second) : ivec2(second, at.y);
  float turn = TAU*float(index % span)/uSpan;
  vec2 t = vec2(cos(turn), sin(turn));

  vec4 sums[TABLES];
  for (int i = 0; i < TABLES; i++){
    vec4 v = texelFetch(uSource, ivec3(b, i), 0);
    sums[i] = texelFetch(uSource, ivec3(a, i), 0) + t.x*v + t.y*vec4(-v.y, v.x, -v.w, v.z);
  }
  table0 = sums[0];
  table1 = sums[1];
  table2 = sums[2];
}
