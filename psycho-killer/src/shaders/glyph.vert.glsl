// Letters that always face the eye, drawn as a stack of slices so that they have depth.
layout(location = 0) in vec3 aAnchor;
layout(location = 1) in vec4 aPlace;     // offset across and up from the anchor, size, character
layout(location = 2) in vec3 aInk;       // light, heat, relief
out vec2 vUv;
out vec3 vInk;                           // light, heat, 0 on the front slice to 1 on the last
flat out vec4 vCell;
uniform vec2 uAtlas;                     // columns, rows

const vec2 CORNERS[6] = vec2[6](vec2(0, 0), vec2(1, 0), vec2(0, 1), vec2(0, 1), vec2(1, 0), vec2(1, 1));

void main(){
  float slice = float(GLYPH_SLICES - 1 - gl_VertexID/6); // furthest first
  vec2 corner = CORNERS[gl_VertexID % 6];
  vec3 back = normalize(uEye.xyz);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), back));
  vec3 up = cross(back, right);
  vec2 cell = vec2(mod(aPlace.w, uAtlas.x), floor(aPlace.w/uAtlas.x));

  float deep = slice/float(GLYPH_SLICES - 1);
  bool hidden = aInk.z == 0.0 && slice > 0.5;
  // The stack leans away down and to the right, or it would be invisible from straight ahead.
  vec2 lean = vec2(0.45, -0.6)*deep*aInk.z;
  vec2 offset = aPlace.xy + (corner - 0.5)*vec2(0.842, 1.263)*aPlace.z + lean;
  vec3 p = aAnchor + right*offset.x + up*offset.y - back*deep*aInk.z;
  vUv = (cell + vec2(corner.x, 1.0 - corner.y))/uAtlas;
  vInk = vec3(aInk.xy, deep);
  gl_Position = hidden ? vec4(2.0, 2.0, 2.0, 1.0) : uViewProj*vec4(p, 1.0);
}
