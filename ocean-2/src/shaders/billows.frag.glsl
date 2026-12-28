// Run once for each layer of a block of noise: heaped shapes, the finer curls that
// nibble at their edges, and two plain noises with NOISE_CELLS bumps across the block.
in vec2 vUv;
out vec4 fragColor;
uniform float uDepth; // of this layer, from 0 to 1

vec3 randomIn(vec3 cell, float period){
  cell = mod(cell, period);
  return hash3(dot(cell, vec3(1.0, 57.0, 113.0)) + period*7.0);
}

vec3 smoothNoise(vec3 p, float period){
  vec3 i = floor(p), f = fract(p), u = f*f*(3.0 - 2.0*f);
  vec3 sum = vec3(0.0);
  for (int corner = 0; corner < 8; corner++){
    vec3 c = vec3(corner & 1, corner >> 1 & 1, corner >> 2);
    vec3 share = mix(1.0 - u, u, c);
    sum += randomIn(i + c, period)*share.x*share.y*share.z;
  }
  return sum;
}

/** Round heaps: 1 at scattered points, falling away from each. */
float heaps(vec3 p, float period){
  vec3 i = floor(p), f = fract(p);
  float nearest = 1.0;
  for (int n = 0; n < 27; n++){
    vec3 c = vec3(n % 3, n/3 % 3, n/9) - 1.0;
    vec3 to = c + randomIn(i + c, period) - f;
    nearest = min(nearest, dot(to, to));
  }
  return 1.0 - sqrt(nearest);
}

float heapsOnHeaps(vec3 at, float period){
  return heaps(at*period, period)*0.60 + heaps(at*period*2.0, period*2.0)*0.27 + heaps(at*period*4.0, period*4.0)*0.13;
}

void main(){
  vec3 at = vec3(vUv, uDepth);
  vec3 plain = smoothNoise(at*NOISE_CELLS, NOISE_CELLS);
  float soft = smoothNoise(at*4.0, 4.0).x*0.55 + smoothNoise(at*8.0, 8.0).x*0.29 + plain.x*0.16;
  fragColor = vec4(mix(soft, heapsOnHeaps(at, 4.0), 0.5), heapsOnHeaps(at, 8.0), plain.yz);
}
