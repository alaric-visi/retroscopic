// Moves every wave on to the present moment. Deep-water waves travel faster the longer they are.
uniform sampler2DArray uSpectrum;
layout(location = 0) out vec4 table0;
layout(location = 1) out vec4 table1;
layout(location = 2) out vec4 table2;

const float GRAVITY = 9.81;
const float TENSION = 1.0/(370.0*370.0); // what drives the smallest ripples

vec2 times(vec2 a, vec2 b){ return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }

vec4 wave(int table){
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec2 k = waveNumber(at, table);
  float n = max(length(k), 1e-4);
  float turn = sqrt(GRAVITY*n*(1.0 + n*n*TENSION))*uTime;
  vec2 phase = vec2(cos(turn), -sin(turn)); // minus, so that waves run with the wind and not into it
  vec4 start = texelFetch(uSpectrum, ivec3(at, table), 0);
  vec2 height = times(start.xy, phase) + times(start.zw, vec2(phase.x, -phase.y));
  // Water also moves sideways, towards the crests, which sharpens them. The transform handles two real
  // pictures at once, so height and x share the first pair of numbers.
  return vec4(height*(1.0 - k.x/n), vec2(-height.y, height.x)*k.y/n);
}

void main(){
  table0 = wave(0);
  table1 = wave(1);
  table2 = wave(2);
}
