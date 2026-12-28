// The green CRT: combines the passes and turns signal strength into phosphor light.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uTrail;
uniform sampler2D uBloom;
uniform vec2 uResolution;
uniform float uScanPitch;   // scanline spacing in device pixels

// Deep green in the shadows, pure phosphor in the mids, pale mint when overdriven.
vec3 phosphor(float signal){
  vec3 dim = vec3(0.008, 0.042, 0.019);
  float v = 1.0 - exp(-2.9*pow(signal, 1.25));
  vec3 mid = vec3(0.10, 0.96, 0.40) * v;
  vec3 hot = vec3(0.70, 0.10, 0.46) * smoothstep(0.55, 1.0, v) * v;
  return dim + mid + hot;
}

void main(){
  vec2 scene = texture(uScene, vUv).rg;
  vec2 trail = texture(uTrail, vUv).rg;
  float bloom = texture(uBloom, vUv).r;

  float afterglow = max(trail.r*0.34 + trail.g*0.20 - scene.r*0.5, 0.0);
  float signal = scene.r + afterglow + bloom;

  vec2 centred = vUv*2.0 - 1.0;
  signal *= 1.0 - 0.22*dot(centred, centred);

  // Scanlines: a bright beam spreads and fills the gap, as on a real tube.
  float scan = 0.5 + 0.5*cos(gl_FragCoord.y * TAU / uScanPitch);
  signal *= mix(mix(0.66, 0.92, clamp(signal, 0.0, 1.0)), 1.06, scan);

  float sweep = abs(vUv.y - fract(uTime*0.12));
  signal += smoothstep(0.03, 0.0, sweep) * (0.05 + 0.25*signal);

  vec3 col = phosphor(signal);
  float grain = hash21(gl_FragCoord.xy + fract(uTime)*997.0) - 0.5;
  col += grain * 0.030 * (vec3(0.15, 1.0, 0.45) + 0.4);
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
