in vec2 vAt;
in vec3 vPos;
flat in float vLight;
out vec4 fragColor;

void main(){
  float r2 = dot(vAt, vAt);
  if (r2 > 1.0) discard;
  float cloud = 0.75 + 0.25*sin(vPos.x*0.11 + uTime*0.2)*sin(vPos.y*0.13 + 1.0);
  float soft = 1.0 - r2;
  fragColor = vec4(soft*soft*soft*cloud*vLight, 0.0, 0.0, 1.0);
}
