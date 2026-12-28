in vec3 vPosition;
in vec3 vOutward;
in vec3 vAlong;
in vec2 vPlace;
flat in float vSlope;
flat in float vKind;
out vec4 fragColor;

void main(){
  vec3 normal = normalize(normalize(vOutward) - normalize(vAlong)*vSlope);
  bool conduit = vKind < 0.5, lamp = vKind > 1.5;

  // Conduit is wrapped in cable; collars are knurled and carry a painted band.
  float winding = vPlace.x*34.0 + vPlace.y*2.0;
  float groove = conduit ? lines(winding, 0.35) : lines(vPlace.y*18.0, 0.25)*0.7;
  if (conduit) normal = normalize(normal + normalize(vAlong)*sin(winding*TAU)*0.5*(1.0 - smoothstep(0.2, 0.5, fwidth(winding))));

  float light = lit(vPosition, normal)*1.7*(1.0 - 0.6*groove);
  float pulse = exp(-fract(vPlace.x/RAIL_PERIODS*2.0 - uTime*0.35)*14.0);
  float glow = lamp ? (0.5 + 1.8*pulse)*(1.0 - 0.8*lines(vPlace.y*12.0, 0.22)) : 0.0;
  vec2 signal = vec2(light + glow + pulse*0.18, lamp ? 0.15 + 0.9*pulse : 0.0);
  fragColor = vec4(signal*air(vPosition), 0.0, 1.0);
}
