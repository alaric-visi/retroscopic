// Shared by every shader, after the numbers from counts.ts.
// The block's layout must match writeFrameBlock() in renderer.ts.
layout(std140) uniform Frame {
  mat4 uViewProj;
  vec4 uEye;                        // xyz, w = seconds
  vec4 uStage;                      // half width, half height, pixels per unit at a distance of one, clock
  vec4 uPhase;                      // how strongly each phase is felt: vectorization, embedding, clustering, transformation
  vec4 uEchoAge;                    // x = 0 to 1, how far along the next echo is
  vec4 uWordPlace[WORDS];           // xyz, size
  vec4 uWordRight[WORDS];           // xyz, radius of the rim before scaling by size
  vec4 uWordUp[WORDS];              // xyz, brightness
  vec4 uWordSum[WORDS];             // arrow for the sum of the vector
  vec4 uNode[WORDS*DIMENSIONS];     // tip of each spoke, value
  vec4 uCluster[CLUSTERS];          // xyz, radius
  vec4 uLinkFrom[LINKS];            // xyz, strength
  vec4 uLinkTo[LINKS];              // xyz, how far the middle arches towards the eye
  vec4 uAxis[AXES];                 // xyz, from the middle to the tip
  vec4 uEcho[WORDS*ECHOES];         // xyz, radius
  vec4 uBurst[BURSTS];              // x, y, age in seconds, seed
};
#define uTime uEye.w
#define uClock uStage.w

const float TAU = 6.28318531;
const float SHEET_DEPTH = -190.0;

float hash11(float n){
  n = fract(n * 0.1031);
  n *= n + 33.33;
  return fract(2.0 * n * n);
}

vec3 hash31(float n){ return vec3(hash11(n), hash11(n + 517.3), hash11(n + 1291.7)); }

vec2 direction(float angle){ return vec2(cos(angle), sin(angle)); }

// Columns: right, up and the way it faces.
mat3 wordFrame(int word){
  return mat3(uWordRight[word].xyz, uWordUp[word].xyz, cross(uWordRight[word].xyz, uWordUp[word].xyz));
}

// A frame whose third column is `axis`.
mat3 frameAlong(vec3 axis){
  vec3 side = normalize(cross(axis, abs(axis.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)));
  return mat3(side, cross(axis, side), axis);
}

float viewDepth(vec3 p){ return dot(p - uEye.xyz, normalize(-uEye.xyz)); }

// 0 to 1: how strongly the front of any burst is passing through `p`.
float shock(vec2 p){
  float sum = 0.0;
  for (int i = 0; i < BURSTS; i++){
    float from = (distance(p, uBurst[i].xy) - uBurst[i].z*520.0)/46.0;
    sum += exp(-from*from - uBurst[i].z*2.2);
  }
  return sum;
}
