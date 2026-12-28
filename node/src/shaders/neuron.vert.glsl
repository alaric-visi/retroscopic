in vec3 aPart;                     // radius, along, and 1 on the body
in float aItem;
out vec3 vPos;
out vec3 vLocal;                   // place within the cell, for its texture
out vec3 vNormal;
out vec3 vPart;                    // along, body, and how much of a pixel it fills
flat out vec2 vChargeSeed;

void main(){
  Cell cell = cellAt(aItem);
  float along = aPart.y;
  vec3 sway = sin(uTime*vec3(0.7, 0.9, 0.8) + cell.seed*60.0 + position*5.0)*0.035*along;
  float bodySize = mix(1.0, clearOfLens(cell.centre), aPart.z);
  vec3 centre = cell.centre + turned(position + sway, cell.turn)*cell.reach*bodySize;
  vNormal = turned(normal, cell.turn);
  float radius = aPart.x*cell.reach*(1.0 + 0.5*firing(along, cell.charge));
  float drawn = radius > 0.0 ? atLeastAPixel(radius, centre) : 0.0;
  vPos = centre + vNormal*drawn*clearOfLens(centre);
  vLocal = vPos - cell.centre + cell.seed*50.0;
  vPart = vec3(along, aPart.z, drawn > 0.0 ? radius/drawn : 1.0);
  vChargeSeed = vec2(cell.charge, cell.seed);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
