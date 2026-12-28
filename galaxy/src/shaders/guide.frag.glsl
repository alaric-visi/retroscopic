// Runs once per layer. Maps how much light each block of space gives off, so that rays can
// take small steps where there is something to see and long ones where there is not.
in vec2 vUv;
out vec4 fragColor;
uniform float uLayer; // 0 to 1
uniform float uBlock; // how far to look around, a little over one block

const uint SAMPLES = 24u;

void main(){
  float sum = 0.0;
  for (uint i = 0u; i < SAMPLES; i++){
    vec3 offset = random4(uvec4(gl_FragCoord.xy, uint(uLayer*4096.0), i)).xyz - 0.5;
    float light = brightness(swirls(fromGuide(vec3(vUv, uLayer) + offset*uBlock)));
    sum += light*light;
  }
  fragColor = vec4(sqrt(sum/float(SAMPLES)), 0.0, 0.0, 1.0);
}
