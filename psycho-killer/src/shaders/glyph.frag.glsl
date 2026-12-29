in vec2 vUv;
in vec3 vInk;
out vec4 fragColor;
uniform sampler2D uLetters;

void main(){
  float ink = texture(uLetters, vUv).r;
  if (vInk.z > 0.0){
    fragColor = vec4(vInk.x*ink*0.16*(1.0 - 0.6*vInk.z), 0.0, 0.0, 1.0);
    return;
  }
  // A blurred copy stands in for the distance to the edge: bright bevel, darker face.
  float inside = textureLod(uLetters, vUv, 2.2).r;
  float bevel = 1.0 - smoothstep(0.55, 0.95, inside);
  fragColor = vec4(vInk.xy*ink*(0.75 + 0.45*bevel), 0.0, 1.0);
}
