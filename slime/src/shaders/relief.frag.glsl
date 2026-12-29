// Smooths the thickness and works out its slope, one direction at a time.
// Across: r = height, g = slope across.  Up: r = height, gb = slopes.
out vec4 fragColor;
uniform sampler2D uSource;
uniform float uUpwards;

const int REACH = 4;
const float WIDTH = 1.7;    // map points

void main(){
  ivec2 at = ivec2(gl_FragCoord.xy), size = textureSize(uSource, 0), along = uUpwards > 0.5 ? ivec2(0, 1) : ivec2(1, 0);
  float point = uUpwards > 0.5 ? uMap.w/float(size.y) : uMap.z/float(size.x);
  vec2 sum = vec2(0.0);
  float slope = 0.0, total = 0.0;
  for (int i = -REACH; i <= REACH; i++){
    vec2 here = texelFetch(uSource, clamp(at + along*i, ivec2(0), size - 1), 0).rg;
    float weight = exp(-0.5*sq(float(i)/WIDTH));
    sum += here*weight;
    slope += here.r*weight*float(i);
    total += weight;
  }
  sum /= total;
  slope /= total*WIDTH*WIDTH*point;
  fragColor = uUpwards > 0.5 ? vec4(sum.r, sum.g, slope, 1.0) : vec4(sum.r, slope, 0.0, 1.0);
}
