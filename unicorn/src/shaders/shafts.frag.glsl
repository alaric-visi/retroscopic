// Shafts of light: smears the brightest sky away from the sun, so whatever stands in front leaves dark streaks.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uBright;
uniform vec3 uSunOnScreen;   // position, and how strongly it shows
void main(){
  const int STEPS = 20;
  vec2 stride = (uSunOnScreen.xy - vUv)*0.85/float(STEPS);
  vec2 at = vUv + stride*hash21(gl_FragCoord.xy);
  float sum = 0.0, weight = 1.0;
  for (int i = 0; i < STEPS; i++){
    vec2 inside = step(vec2(0.0), at)*step(at, vec2(1.0));
    sum += texture(uBright, at).r*inside.x*inside.y*weight;
    at += stride; weight *= 0.95;
  }
  fragColor = vec4(sum/float(STEPS)*uSunOnScreen.z, 0.0, 0.0, 1.0);
}
