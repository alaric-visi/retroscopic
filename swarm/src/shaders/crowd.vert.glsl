// Drops every firefly into the light grid, spread smoothly over 3 x 3 x 3 cells. Each is drawn
// three times, once for each slice it reaches.
uniform sampler2D uPlaces;
uniform sampler2D uMoods;
flat out vec2 vMiddle;
flat out vec2 vAmount;   // light, then how much of a firefly
void main(){
  ivec2 at = seat(gl_VertexID);
  vec4 place = texelFetch(uPlaces, at, 0);
  float flash = flashAt(texelFetch(uMoods, at, 0).x);
  vec3 cell = cellsAt(place.xyz);
  int slice = int(cell.z) + gl_InstanceID - 1;
  float off = abs(cell.z - float(slice) - 0.5);
  float share = off < 0.5 ? 0.75 - off*off : 0.5*sq(max(1.5 - off, 0.0));
  vMiddle = sliceCorner(slice) + cell.xy;
  vAmount = vec2(flash, 1.0)*share*sq(lengthOf(place.w));
  vec2 size = vec2(GRID*GRID_ACROSS, GRID*(GRID/GRID_ACROSS));
  gl_Position = vec4((floor(vMiddle) + 0.5)/size*2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 3.0;
}
