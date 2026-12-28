// Stars, too far away to move. They are hidden by the sculpture.
uniform sampler2D uPicture;
out vec2 vLight;

void main(){
  float id = float(gl_VertexID);
  vec3 seed = hash3(id);
  float up = seed.x*2.0 - 1.0, turn = seed.y*TAU;
  vec3 dir = vec3(vec2(cos(turn), sin(turn))*sqrt(1.0 - up*up), up);
  vec3 view = dir*uView;
  vec2 uv = project(view);
  bool visible = view.z > 0.05 && textureLod(uPicture, uv, 0.0).z > FAR*0.9;

  float size = pow(seed.z, 9.0); // many faint, few bright
  float twinkle = 0.75 + 0.25*sin(uTime*(1.0 + 3.0*seed.x) + seed.y*40.0);
  vLight = (0.16 + 1.8*size)*twinkle*vec2(1.0, 0.15 + 0.6*size);
  gl_Position = visible ? vec4(uv*2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = (2.6 + 3.5*size)*max(uSceneSize.y/1100.0, 0.6);
}
