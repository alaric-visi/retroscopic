// Fine stripes that grow along the molecules. Each texel agrees with those ahead and behind, and
// disagrees with those half a stripe to either side, which is all it takes to make a fingerprint.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uMolecules;
uniform sampler2D uFingerprint;
uniform float uStep;

const float HALF_STRIPE = 4.6; // texels
const float RATE = 0.35;

float at(vec2 texels){ return texture(uFingerprint, vUv + texels/vec2(textureSize(uFingerprint, 0))).r; }

void main(){
  vec4 molecules = texture(uMolecules, vUv);
  vec2 along = direction(molecules.xy);
  vec2 across = vec2(-along.y, along.x)*HALF_STRIPE;
  vec2 moved = -molecules.zw*0.9*vec2(textureSize(uFingerprint, 0))/vec2(textureSize(uMolecules, 0));
  float here = at(moved);
  float agree = here + at(moved + along*2.0) + at(moved - along*2.0) + at(moved + along*4.5) + at(moved - along*4.5);
  float disagree = at(moved + across) + at(moved - across) + 0.5*(at(moved + across + along*3.0) + at(moved - across - along*3.0));
  float seed = (hash(gl_FragCoord.xy + uStep*17.0) - 0.5)*0.05;
  float wanted = tanh(1.1*(agree*0.4 - disagree*0.55) + seed);
  fragColor = vec4(mix(here, wanted, RATE), 0.0, 0.0, 1.0);
}
