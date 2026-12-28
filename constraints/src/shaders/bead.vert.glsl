// Beads: riders that travel round the rings, and markers at each quarter turn of the spirals.
layout(location = 0) in vec3 aBall;
layout(location = 1) in vec2 aCable;     // which cable, and how far along it
void main(){
  float along = aCable.y;
  if (isRing(aCable.x)) along += uTime*0.006*(mod(aCable.x, 2.0)*2.0 - 1.0);
  float size = 3.6 * cableThickness(aCable.x, along);
  vPosition = cablePoint(aCable.x, along) + aBall*size;
  vNormal = aBall;
  vSurface = vec2(aBall.z*3.0, 0.0);
  vLight = vec2(1.0, 0.28);
  vPulse = 0.0;
  gl_Position = uViewProj * vec4(vPosition, 1.0);
}
