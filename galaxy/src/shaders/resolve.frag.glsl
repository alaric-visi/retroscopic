// Adds this frame's few samples to the picture carried over from earlier frames.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uMarch;
uniform sampler2D uHistory;

const float NEW_LIGHT = 0.09;  // share of each frame that is new, where a sample lands exactly
const float TOLERANCE = 3.0;   // how far old light may stray from its new surroundings

/** Where the matter seen here was on screen one frame ago. */
vec2 previousPosition(float depth){
  vec3 fromCamera = normalize(viewRay(vUv))*depth;
  vec3 world = uView*(fromCamera - vec3(0.0, 0.0, CAMERA_DISTANCE));
  return project(world*uLastView + vec3(0.0, 0.0, CAMERA_DISTANCE));
}

/** Catmull-Rom filter in five reads. Plain blending would blur a little more every frame. */
vec4 sharpSample(sampler2D image, vec2 uv){
  vec2 size = vec2(textureSize(image, 0));
  vec2 position = uv*size;
  vec2 centre = floor(position - 0.5) + 0.5;
  vec2 f = position - centre;
  vec2 w0 = f*(-0.5 + f*(1.0 - 0.5*f));
  vec2 w1 = 1.0 + f*f*(-2.5 + 1.5*f);
  vec2 w3 = f*f*(-0.5 + 0.5*f);
  vec2 w12 = 1.0 - w0 - w3;
  vec2 middle = (centre + (w12 - w1)/w12)/size;
  vec2 before = (centre - 1.0)/size;
  vec2 after = (centre + 2.0)/size;
  vec4 sum = texture(image, middle)*w12.x*w12.y
    + texture(image, vec2(before.x, middle.y))*w0.x*w12.y
    + texture(image, vec2(after.x, middle.y))*w3.x*w12.y
    + texture(image, vec2(middle.x, before.y))*w12.x*w0.y
    + texture(image, vec2(middle.x, after.y))*w12.x*w3.y;
  return sum/(w12.x*w12.y + (w0.x + w3.x)*w12.y + w12.x*(w0.y + w3.y));
}

void main(){
  ivec2 size = textureSize(uMarch, 0);
  vec2 position = (vUv - uJitter)*vec2(size);
  ivec2 nearest = ivec2(floor(position));

  vec4 sum = vec4(0.0), mean = vec4(0.0), square = vec4(0.0);
  float total = 0.0, closest = 0.0;
  for (int i = 0; i < 9; i++){
    ivec2 cell = nearest + ivec2(i % 3, i / 3) - 1;
    vec4 light = texelFetch(uMarch, clamp(cell, ivec2(0), size - 1), 0);
    vec2 away = vec2(cell) + 0.5 - position;
    float weight = exp(-4.5*dot(away, away));
    sum += light*weight;
    total += weight;
    closest = max(closest, weight);
    mean += light;
    square += light*light;
  }
  vec4 current = sum/total;
  mean /= 9.0;
  vec4 spread = sqrt(max(square/9.0 - mean*mean, 0.0))*TOLERANCE + 0.004;

  vec4 history = clamp(sharpSample(uHistory, previousPosition(current.z)), mean - spread, mean + spread);
  fragColor = mix(history, current, NEW_LIGHT*closest);
}
