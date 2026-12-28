// The distant sky: stars spread everywhere, and more of them gathered in a band.
void main(){
  vec4 a = random4(uvec4(gl_VertexID, 11u, 2u, 9u));
  vec4 b = random4(uvec4(gl_VertexID, 4u, 8u, 6u));
  vec3 dir = onSphere(a.xy);
  bool inBand = a.z < 0.55;
  if (inBand) dir = normalize(vec3(dir.xy, dir.z*0.16*(0.3 + b.z)));
  dir = normalize(vec3(dir.x, dir.yz*mat2(0.62, -0.78, 0.78, 0.62)));

  vec3 view = dir*uView*1000.0;
  float magnitude = pow(b.x, inBand ? 40.0 : 16.0);
  bool flares = magnitude > 0.72;
  place(view, 2.4 + 5.0*magnitude + (flares ? 26.0 : 0.0));
  float twinkle = 0.8 + 0.2*sin(uTime*(0.6 + 2.0*b.y) + a.w*TAU);
  float light = (0.10 + 0.22*b.z*b.z*b.z + 1.2*magnitude)*twinkle*visibility(view);
  vLight = light*vec2(1.0, b.w > 0.7 ? 0.8 : 0.1);
  vSpikes = flares ? 1.0 : 0.0; // after place, which clears it
}
