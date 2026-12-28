// Fog in the cube, lit by the lamps near it. Soft enough to work out at a quarter of the size.
in vec2 vUv;
out vec4 fragColor;
uniform highp sampler3D uCrowd;    // how many shards are nearby
uniform mat4 uFromScreen;
const int STEPS = 16;

void main(){
  vec4 far = uFromScreen * vec4(vUv*2.0 - 1.0, 1.0, 1.0);
  vec3 ray = normalize(far.xyz/far.w - uEye);
  vec3 toLow = (-HALF_CUBE - uEye)/ray, toHigh = (HALF_CUBE - uEye)/ray;
  vec3 enter = min(toLow, toHigh), leave = max(toLow, toHigh);
  float start = max(max(enter.x, max(enter.y, enter.z)), 0.0), end = min(leave.x, min(leave.y, leave.z));

  float stride = max(end - start, 0.0)/float(STEPS), light = 0.0;
  float jitter = hash21(gl_FragCoord.xy);
  for (int i = 0; i < STEPS; i++){
    vec3 p = uEye + ray*(start + (float(i) + jitter)*stride);
    float wave = lampWave(p), crowd = texture(uCrowd, p/(2.0*HALF_CUBE) + 0.5).r;
    light += wave*wave*wave * crowd*crowd * distanceFade(p);
  }
  fragColor = vec4(light*stride*0.0022, 0.0, 0.0, 1.0);
}
