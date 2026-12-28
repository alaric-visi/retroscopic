// Stars far behind everything. Most are faint.
out vec2 vLight;

void main(){
  float id = float(gl_VertexID);
  vec2 place = vec2(hash(vec3(id, 2.3, 7.7)), hash(vec3(id, 6.1, 3.9)))*2.0 - 1.0;
  float size = pow(hash(vec3(id, 9.4, 1.3)), 7.0);
  float phase = hash(vec3(id, 4.8, 5.2))*TAU;
  float twinkle = 0.65 + 0.35*sin(uTime*(0.6 + phase*0.3) + phase);
  vLight = vec2(0.10 + 0.75*size, size*0.35)*twinkle;
  gl_Position = vec4(place, 0.999, 1.0);
  gl_PointSize = (0.9 + 2.2*size)*uSceneSize.y/560.0 + 1.0;
}
