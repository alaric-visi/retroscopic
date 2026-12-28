// The head of each main strand: a flat square, shaded as a ball.
layout(location = 0) in vec4 aPoint;
layout(location = 1) in vec4 aTraits; // light, heat, width, random
out vec2 vCorner;
flat out vec3 vCentre;
flat out vec3 vAxis;
flat out vec4 vTraits; // light, heat, size in pixels, share of a pixel it really covers

void main(){
  vCentre = flatten4(uTurn[0]*aPoint);
  vAxis = normalize(vCentre - flatten4(uTurn[1]*aPoint) + 1e-5);
  float size = mix(0.0075, 0.018, aTraits.y)*uFocal/distanceTo(vCentre);
  float drawn = max(size, 1.2);
  vTraits = vec4(aTraits.x, aTraits.y, drawn, min(size*size/(drawn*drawn), 1.0));
  vCorner = (vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.0 - 1.0)*(1.0 + 1.0/drawn);
  gl_Position = toScreen(vCentre, vCorner*drawn);
}
