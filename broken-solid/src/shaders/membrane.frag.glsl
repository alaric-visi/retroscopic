// Under each plate. From the front: molten light behind the cracks.
// From behind, where the original faces were invisible: a faint etched pane you can see through.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vRest;
in vec2 vUv;
in vec3 vFromSides;
uniform float uTime;
out vec4 fragColor;

float line(float x, float width){
  float w = fwidth(x);
  float d = abs(fract(x - 0.5) - 0.5);
  return mix(1.0 - smoothstep(width*0.5, width*0.5 + w, d), width, smoothstep(0.3, 0.8, w));
}

void main(){
#ifdef PANE
  float grid = max(line(vUv.x*4.0, 0.03), line(vUv.y*4.0, 0.03));
  float fine = max(line(vUv.x*20.0, 0.05), line(vUv.y*20.0, 0.05));
  float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld))), 3.0);
  float signal = 0.006 + 0.045*grid + 0.012*fine + 0.05*rim;
  fragColor = vec4(signal * (1.0 + 1.5*stress(vRest, uTime)), 0.0, 0.0, 0.0);
#else
  float flow = noise(vUv*7.0 + vec2(uTime*0.35, -uTime*0.22));
  float veins = pow(1.0 - abs(noise(vUv*16.0 + flow*2.5 - uTime*0.15)*2.0 - 1.0), 4.0);
  float glow = (0.10 + 0.95*stress(vRest, uTime)) * (0.10 + 0.45*flow + 1.3*veins);
  // Cooler towards the frame, where the lifted plates leave it exposed.
  glow *= 0.12 + 0.88*smoothstep(0.02, 0.22, min(vFromSides.x, min(vFromSides.y, vFromSides.z)));
  fragColor = vec4(glow, glow, 0.0, 1.0);
#endif
}
