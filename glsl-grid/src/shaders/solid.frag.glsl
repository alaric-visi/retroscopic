// Lights the lattice for some of the pixels, at a slightly different spot each frame.
in vec3 vWorld;
in vec3 vNormal;
flat in float vPart;
in float vOpen;
out vec4 fragColor; // light, energy (both squeezed), distance

// Noise whose errors cancel between neighbours, and between frames.
float ditherNoise(){
  float still = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  return fract(still + uFrame*0.61803399);
}

void main(){
  vec3 dir = normalize(vWorld - uEye);
  vec3 normal = normalize(vNormal);
  vec2 light = gl_FrontFacing ? shade(vWorld, dir, normal, vPart, vOpen, ditherNoise()) : inside(vWorld, dir, normal);
  fragColor = vec4(squeeze(max(light, 0.0)), distance(vWorld, uEye), 1.0);
}
