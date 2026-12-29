in vec2 vPlace;
in float vAge;
out vec4 fragColor;
#ifdef HOOFPRINT
// Depth of the print: a pressed horseshoe, the softer frog inside it, and sand heaped around the outside.
float depth(vec2 p){
  p.y -= 0.05;
  float r = length(p*vec2(1.0, 0.92)), heel = smoothstep(-0.55, -0.3, p.y);
  float wall = smoothstep(0.62, 0.52, r)*smoothstep(0.28, 0.42, r)*heel;
  float sole = smoothstep(0.60, 0.50, r)*0.55*smoothstep(-0.62, -0.45, p.y);
  float frog = smoothstep(0.17, 0.05, abs(p.x)*(1.0 + max(p.y + 0.3, 0.0)*2.4))*smoothstep(-0.5, -0.35, p.y)*smoothstep(0.2, -0.05, p.y)*0.3;
  float rim = (r - 0.70)*6.0, heap = exp(-rim*rim)*0.20*(0.5 + 0.5*texture(uNoise, p*0.35).r + 0.4*p.y);
  return heap - max(wall, sole) + frog;
}
void main(){
  const float e = 0.03;
  float h = depth(vPlace);
  vec2 slope = vec2(depth(vPlace + vec2(e, 0.0)) - h, depth(vPlace + vec2(0.0, e)) - h)/e;
  vec2 sun = normalize(uSun.xz);
  float shade = clamp(1.0 - dot(slope, sun)*0.26 + min(h, 0.0)*0.42, 0.18, 1.9);
  float fresh = smoothstep(1.0, 0.6, vAge)*smoothstep(1.0, 0.92, max(abs(vPlace.x), abs(vPlace.y)));
  fragColor = vec4(mix(1.0, shade, fresh));
}
#else
// Foam thrown out in a ring where a hoof strikes water.
void main(){
  float r = length(vPlace), reach = sqrt(vAge)*0.88 + 0.06;
  float lace = texture(uNoise, vPlace*0.23 + reach*0.1).g*0.7 + texture(uNoise, vPlace*0.9).r*0.5;
  float ring = smoothstep(0.13, 0.0, abs(r - reach)) + 0.5*smoothstep(0.08, 0.0, abs(r - reach*0.62)) + smoothstep(reach, 0.0, r)*0.55;
  float foam = smoothstep(0.45, 0.8, ring*lace*1.5)*(1.0 - vAge)*(1.0 - vAge);
  fragColor = vec4(0.55, 0.0, 0.0, foam*0.9*step(r, 1.0));
}
#endif
