in vec2 vBand;
flat in float vRing;
out vec4 fragColor;

const float MARKERS = 8.0;

// Graduation lines `width` wide (0..1 of their spacing), anti-aliased, fading out when too fine.
float ticks(float x, float width){
  float pixel = fwidth(x);
  float fromLine = abs(fract(x + 0.5) - 0.5);
  float line = 1.0 - smoothstep(width - pixel, width + pixel, fromLine*2.0);
  return mix(line, width, smoothstep(0.3, 0.9, pixel));
}

void main(){
  float way = mod(vRing, 2.0)*2.0 - 1.0;
  float turn = vBand.x + way*uTime*0.004;
  float light = ticks(turn*360.0, 0.16) * step(0.30, vBand.y) * step(vBand.y, 0.52) * 0.45
              + ticks(turn*72.0, 0.05) * step(0.30, vBand.y) * step(vBand.y, 0.70) * 0.7
              + ticks(turn*12.0, 0.012) * step(0.30, vBand.y) * step(vBand.y, 0.95);

  // Short arcs, each one golden angle on from the last, shrinking as they go.
  float glow = 0.0;
  for (float i = 0.0; i < MARKERS; i++){
    float ahead = fract(turn - i*GOLDEN_ANGLE/TAU + way*uTime*0.009);
    glow += step(ahead, 0.022*(1.0 - i/MARKERS));
  }
  glow *= step(0.78, vBand.y) * step(vBand.y, 0.90);
  fragColor = vec4(light*0.42 + glow*0.55, glow*0.12, 0.0, 1.0);
}
