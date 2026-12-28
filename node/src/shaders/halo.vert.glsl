// A soft ball of light round each cell, drawn into the small haze picture.
in float aItem;
out vec2 vAt;
out vec3 vPos;
flat out float vLight;

void main(){
  Cell cell = cellAt(aItem);
  vAt = position.xy;
  vec4 seen = viewMatrix * vec4(cell.centre, 1.0);
  seen.xy += position.xy*cell.reach*2.1;
  vPos = cell.centre + vec3(position.xy, 0.0)*cell.reach*2.1;
  float near = smoothstep(20.0, 120.0, -seen.z);             // do not fog the lens
  vLight = (0.045 + 0.34*cell.charge*cell.charge)*distanceFade(cell.centre)*near;
  gl_Position = projectionMatrix * seen;
}
