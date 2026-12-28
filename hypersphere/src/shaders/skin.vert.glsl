// A whole torus as a thin membrane. Each copy is one strip of it.
uniform float uTori[3];
out vec3 vPosition;
out vec3 vNormal;
out vec2 vPlace;

void main(){
  int row = gl_InstanceID % int(SKIN_ROWS);
  float torus = uTori[gl_InstanceID/int(SKIN_ROWS)];
  float a = float(gl_VertexID >> 1)/SKIN_STEPS*TAU;
  float b = float(row + (gl_VertexID & 1))/SKIN_ROWS*TAU;
  float ring = (a - b)*0.5, turn = (a + b)*0.5;

  vec4 q = uTurn[0]*onRing(torus, ring, turn);
  vec4 alongA = uTurn[0]*vec4(-sin(a), cos(a), 0.0, 0.0)*cos(torus);
  vec4 alongB = uTurn[0]*vec4(0.0, 0.0, -sin(b), cos(b))*sin(torus);
  vPosition = flatten4(q);
  vNormal = cross(flattenStep(q, alongA), flattenStep(q, alongB));
  vPlace = vec2(a - b, a + b)/TAU;
  gl_Position = toScreen(vPosition);
}
