// A core wire with thinner strands wound round it.
layout(location = 0) in vec3 aStrand;    // along, angle around the strand, which strand
layout(location = 1) in vec2 aCable;     // which cable

const float WINDS = 60.0;

void main(){
  float cable = aCable.x, along = aStrand.x;
  vec3 p = cablePoint(cable, along);
  vec3 forward = normalize(cablePoint(cable, along + 0.0005) - p);
  vec3 up = vec3(0.0, 0.0, 1.0);
  vec3 side = cross(up, forward);

  float thickness = cableThickness(cable, along);
  bool wound = aStrand.z > 0.5;
  if (wound){
    vec2 wind = direction(along*WINDS*TAU + aStrand.z*TAU*0.5) * thickness * 2.3;
    p += side*wind.x + up*wind.y;
  }
  vec2 facing = direction(aStrand.y);
  vNormal = side*facing.x + up*facing.y;
  vPosition = p + vNormal*thickness*(wound ? 0.55 : 1.0);
  vSurface = vec2(0.0);
  vLight = vec2(wound ? 0.8 : 1.1, isRing(cable) ? 0.10 : 0.05);
  vPulse = along*3.0 - uTime*0.11*(mod(cable, 2.0)*2.0 - 1.0) + cable*0.31;
  gl_Position = uViewProj * vec4(vPosition, 1.0);
}
