// Specks in the air: spores let go by the coral, and dust that drifts past. Those near the eye are large and soft.
uniform sampler2D uPicture;
out vec2 vLight;

const float SPORES = 0.45; // share of the specks that come from the coral

void main(){
  float id = float(gl_VertexID);
  vec3 seed = hash3(id), more = hash3(id + 7919.0);
  vec3 sway = sin(uTime*(0.25 + 0.4*seed) + more*TAU);
  vec3 p;
  vec2 light;
  if (more.x < SPORES){
    float life = fract(seed.x + uTime*(0.05 + 0.05*seed.y));
    float u = seed.z*TAU, turn = more.y*TAU;
    vec3 slope;
    vec3 middle = knotPoint(u, uKnot, slope);
    mat3 across = knotFrame(u, uKnot, slope);
    vec3 away = across*vec3(cos(turn), sin(turn), 0.0);
    p = (middle + away*(0.45 + 0.9*life) + vec3(0.0, 0.5*life*life, 0.0))*uBreath + sway*0.10*life;
    light = (0.10 + 0.35*uWake + 0.7*pulse(u))*vec2(1.0, 0.7)*smoothstep(0.0, 0.1, life)*(1.0 - life);
  } else {
    float rise = fract(seed.x + uTime*(0.006 + 0.010*seed.y));
    float turn = seed.z*TAU + uTime*0.03 + rise*1.5, reach = 5.4*sqrt(more.y);
    p = vec3(cos(turn)*reach, (rise*2.0 - 1.0)*2.6, sin(turn)*reach) + sway*0.15;
    vec2 air = airLight(p);
    light = (0.06 + 0.12*air.x + 0.5*air.y)*vec2(1.0, 0.2)*smoothstep(0.0, 0.12, rise)*smoothstep(1.0, 0.85, rise);
  }
  for (int i = 0; i < int(uRippleCount); i++) // a click lights the air as it passes
    light += ringAt(p, uRipples[i], 3.0)*strength(uRipples[i].w)*vec2(0.5, 0.35);

  vec3 view = (p - uEye)*uView;
  float away = length(view);
  vec2 uv = project(view);
  bool visible = view.z > 0.6 && away < textureLod(uPicture, uv, 0.0).z;
  float perPixel = 1.0/(max(view.z, 0.6)*pixelAngle());
  float size = 0.0035 + 0.006*more.z*more.z;
  float blur = 0.014*max(4.2 - view.z, 0.0); // out of focus close to the eye
  float drawn = min(max((size + blur)*perPixel, 1.4), 40.0);
  vLight = light*min(size*size*perPixel*perPixel*(1.0 + 2.5*blur/size)/(drawn*drawn), 1.0);
  gl_Position = visible ? vec4(uv*2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = drawn*2.0;
}
