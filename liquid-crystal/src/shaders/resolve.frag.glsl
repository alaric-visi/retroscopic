// Adds this frame's sample of every pixel to the picture carried over from earlier frames.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSurface;
uniform sampler2D uHistory;

const float NEW_LIGHT = 0.09; // share of each frame that is new
const int REACH = 2;          // pixels to its neighbours: as wide as one pixel of the crystal
const float TOLERANCE = 1.25; // how far old light may stray from its new surroundings

void main(){
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uSurface, 0) - 1;
  vec2 current = texelFetch(uSurface, here, 0).rg;
  vec2 mean = vec2(0.0), square = vec2(0.0);
  for (int i = 0; i < 9; i++){
    vec2 light = texelFetch(uSurface, clamp(here + (ivec2(i % 3, i / 3) - 1)*REACH, ivec2(0), last), 0).rg;
    mean += light;
    square += light*light;
  }
  mean /= 9.0;
  vec2 spread = sqrt(max(square/9.0 - mean*mean, 0.0))*TOLERANCE + 0.004;

  vec2 before = screenAt(placeAt(vUv, uView), uLastView);
  bool known = uHasHistory > 0.5 && all(greaterThan(before, vec2(0.0))) && all(lessThan(before, vec2(1.0)));
  vec2 history = known ? clamp(texture(uHistory, before).rg, mean - spread, mean + spread) : current;
  fragColor = vec4(mix(history, current, NEW_LIGHT), 0.0, 1.0);
}
