// Stars born inside the gas, at the places chosen by the seed pass.
uniform sampler2D uSeeds;
void main(){
  int width = textureSize(uSeeds, 0).x;
  vec4 seed = texelFetch(uSeeds, ivec2(gl_VertexID % width, gl_VertexID / width), 0);
  vec4 random = random4(uvec4(gl_VertexID, 3u, 5u, 1u));

  vec3 view = seed.xyz*uView + vec3(0.0, 0.0, CAMERA_DISTANCE);
  float magnitude = pow(random.x, 70.0);
  float near = clamp(12.0/view.z, 0.7, 2.0);
  place(view, (2.4 + 7.0*magnitude)*near);

  float twinkle = 0.85 + 0.15*sin(uTime*(1.0 + 3.0*random.y) + random.z*TAU);
  float light = (0.05 + 0.30*random.y*random.y*random.y + 1.8*magnitude)*twinkle*visibility(view)*smoothstep(0.5, 3.0, view.z);
  vLight = light*vec2(1.0, 0.75*random.w*random.w);
}
