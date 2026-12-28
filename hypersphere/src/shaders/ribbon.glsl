// Draws a curve as a ribbon that always faces the viewer. Vertices alternate from side to side along it.
out vec2 vAcross; // pixels from the middle of the ribbon, and its half thickness
out vec2 vLight;  // ordinary light, and heat
out float vWind;  // distance along the curve, for marks that repeat

void ribbon(vec3 here, vec3 next, float width, vec2 light){
  vec2 along = toPixels(next) - toPixels(here);
  along = dot(along, along) > 1e-8 ? normalize(along) : vec2(1.0, 0.0);
  float halfWidth = min(0.5*width/distanceTo(here), 0.0165)*uFocal;
  float drawn = max(halfWidth, 0.6); // anything thinner is drawn fainter instead
  float reach = (gl_VertexID & 1) == 0 ? -drawn - 1.0 : drawn + 1.0;
  vAcross = vec2(reach, drawn);
  vLight = light*halfWidth/drawn;
  gl_Position = toScreen(here, vec2(-along.y, along.x)*reach);
}
