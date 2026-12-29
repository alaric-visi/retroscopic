// Lets light seep one cell further through the swarm. Repeated every step, this settles into
// how light really spreads through a cloud: far in the open, hardly at all in a crowd.
out vec4 fragColor;      // r = light from lanterns, g = how crowded, b = how much of the lamp gets here
uniform sampler2D uCrowd;
uniform sampler2D uGlow;

const float KEPT = 0.965;       // of the light, from one cell to the next
const float CROWD_DIMS = 0.004;
const float CROWD_SHADES = 0.022;

float lightIn(ivec3 cell){
  if (any(lessThan(cell, ivec3(0))) || any(greaterThanEqual(cell, ivec3(GRID)))) return 0.0;
  return texelFetch(uGlow, ivec2(sliceCorner(cell.z)) + cell.xy, 0).r;
}

void main(){
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  ivec3 cell = ivec3(pixel % GRID, pixel.x/GRID + pixel.y/GRID*GRID_ACROSS);
  vec2 crowd = texelFetch(uCrowd, pixel, 0).rg;

  float around = lightIn(cell + ivec3(1, 0, 0)) + lightIn(cell - ivec3(1, 0, 0))
               + lightIn(cell + ivec3(0, 1, 0)) + lightIn(cell - ivec3(0, 1, 0))
               + lightIn(cell + ivec3(0, 0, 1)) + lightIn(cell - ivec3(0, 0, 1));
  float light = crowd.r*0.05 + around/6.0*KEPT/(1.0 + crowd.g*CROWD_DIMS);

  // The lamp's light comes from one cell nearer the middle, less what the crowd here takes.
  vec3 p = ((vec3(cell) + 0.5)/float(GRID) - 0.5)*2.0*GRID_HALF;
  float out_ = length(p);
  float lamp = out_ < CELL*1.5 ? 1.0 : readGrid(uGlow, p - p/out_*CELL).b*exp(-crowd.g*CROWD_SHADES);

  fragColor = vec4(light, crowd.g, lamp, 0.0);
}
