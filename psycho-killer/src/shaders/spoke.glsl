// The rod between a hub and a bulb. Thickness and the size of the bulb both follow the value.
struct Spoke {
  vec3 from;
  vec3 to;
  vec3 axis;       // unit length
  float value;
  float size;      // of the word it belongs to
  float bulb;      // radius
  float rod;       // radius
};

const float HUB_RADIUS = 17.0;

Spoke spokeOf(int node){
  int word = node/DIMENSIONS;
  Spoke spoke;
  spoke.size = uWordPlace[word].w;
  spoke.value = uNode[node].w;
  spoke.to = uNode[node].xyz;
  vec3 whole = spoke.to - uWordPlace[word].xyz;
  spoke.axis = normalize(whole);
  spoke.from = spoke.to - spoke.axis*max(length(whole) - HUB_RADIUS*spoke.size, 0.0);
  spoke.bulb = (abs(spoke.value)*10.0 + 4.5)*spoke.size;
  spoke.rod = (abs(spoke.value)*1.5 + 0.8)*spoke.size;
  return spoke;
}

// Negative values are the hot ones, as cyan was against the original's magenta.
float heatOf(float value){ return smoothstep(0.15, -0.35, value); }
