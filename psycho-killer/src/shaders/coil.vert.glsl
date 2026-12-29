// A spring wound round each rod. It stretches as the value pulses.
layout(location = 0) in vec3 aStrand;    // along, angle around the wire

const float TURNS = 9.0;

void main(){
  Spoke spoke = spokeOf(gl_InstanceID);
  mat3 frame = frameAlong(spoke.axis);
  vec2 wind = direction(aStrand.x*TURNS*TAU);
  vec3 outward = frame[0]*wind.x + frame[1]*wind.y;
  vec2 facing = direction(aStrand.y);
  vNormal = outward*facing.x + spoke.axis*facing.y;
  float wire = 1.05*spoke.size;
  vec3 centre = mix(spoke.from, spoke.to - spoke.axis*spoke.bulb, mix(0.1, 0.94, aStrand.x));
  vPosition = centre + outward*(spoke.rod + 2.2*spoke.size) + vNormal*wire;
  vRibs = vec2(0.0);
  float pulse = fract(aStrand.x - uTime*0.45 + hash11(float(gl_InstanceID)));
  vLight = vec2(1.25, 1.1*exp(-pulse*9.0)*(0.35 + 0.65*heatOf(spoke.value)));
  gl_Position = uViewProj*vec4(vPosition, 1.0);
}
