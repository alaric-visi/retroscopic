// Tiny far-off galaxies.
out float vSpin;
out vec2 vTilt;
void main(){
  vec4 a = random4(uvec4(gl_VertexID, 21u, 13u, 17u));
  vec4 b = random4(uvec4(gl_VertexID, 19u, 23u, 29u));
  vec3 view = onSphere(a.xy)*uView*1000.0;
  float size = 12.0 + 40.0*pow(b.x, 5.0);
  place(view, size);
  float turn = b.y*TAU;
  vTilt = vec2(cos(turn), sin(turn));
  vSpin = b.z;
  vLight = vec2(0.75, 0.25 + 0.4*b.w)*visibility(view)*(0.5 + 0.5*a.w);
}
