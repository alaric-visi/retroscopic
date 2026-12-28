// Dust strung along finer rings than the rails, sliding slowly round them.
out vec2 vLight;

const float TORI = 11.0;
const float RINGS = 44.0;

void main(){
  float id = float(gl_VertexID);
  vec3 seed = vec3(hash(vec3(id, 1.7, 4.1)), hash(vec3(id, 8.3, 2.9)), hash(vec3(id, 5.5, 9.2)));
  float size = hash(vec3(id, 3.3, 6.6));
  float torus = (floor(seed.x*TORI) + 0.5)/TORI*TAU*0.25;
  float ring = floor(seed.y*RINGS)/RINGS*TAU*0.5;
  vec3 p = flatten4(uTurn[0]*onRing(torus, ring, seed.z*TAU + uTime*0.06));

  float pixels = (0.0016 + 0.0030*size*size*size)*uFocal/distanceTo(p);
  float drawn = max(pixels, 0.9);
  float twinkle = 0.7 + 0.3*sin(uTime*(1.0 + 3.0*seed.y) + seed.z*TAU);
  vLight = vec2(0.9, 0.0)*min(pixels*pixels/(drawn*drawn), 1.0)*twinkle*air(p);
  gl_Position = toScreen(p);
  gl_PointSize = drawn*2.0 + 1.0;
}
