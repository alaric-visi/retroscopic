// Trails spread and fade. r = the veins, g = the lights that run along them.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTrail;
void main(){
  vec2 px = 0.75/vec2(textureSize(uTrail, 0));
  vec2 around = textureLod(uTrail, vUv + px, 0.0).rg + textureLod(uTrail, vUv - px, 0.0).rg
    + textureLod(uTrail, vUv + vec2(px.x, -px.y), 0.0).rg + textureLod(uTrail, vUv + vec2(-px.x, px.y), 0.0).rg;
  vec2 trail = mix(textureLod(uTrail, vUv, 0.0).rg, around*0.25, vec2(0.45, 0.30));
  fragColor = vec4(trail*vec2(0.945, 0.93), 0.0, 1.0);
}
