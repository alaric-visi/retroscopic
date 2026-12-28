// Specks in the air: spores rising out of the sculpture, and sparks shed by the bodies in orbit.
uniform sampler2D uPicture;
out vec2 vLight;

const float SPARKS = 0.34; // share of the specks that follow a moon

/** Where a moon was, from 0 (now) to 1 (as long ago as is remembered). */
vec3 trail(int moon, float ago){
  float at = ago*float(TRAIL_POINTS - 1);
  int k = min(int(at), TRAIL_POINTS - 2);
  return mix(uTrail[moon*TRAIL_POINTS + k].xyz, uTrail[moon*TRAIL_POINTS + k + 1].xyz, at - float(k));
}

void main(){
  float id = float(gl_VertexID);
  vec3 seed = hash3(id), more = hash3(id + 7919.0);
  vec3 sway = sin(uTime*(0.3 + 0.5*seed) + more*TAU);
  vec3 p;
  vec2 light;
  if (more.x < SPARKS){
    float ago = seed.x*seed.x;
    p = trail(int(seed.y*float(MOONS)), ago) + (more - 0.5 + sway*0.25)*(0.04 + 0.55*ago);
    light = vec2(0.8, 0.8)*(1.0 - ago)*(0.4 + 0.6*uWake);
  } else {
    float rise = fract(seed.x + uTime*(0.008 + 0.014*seed.y));
    float turn = seed.z*TAU + uTime*0.05 + rise*2.5;
    float reach = 3.9*sqrt(more.y);
    p = vec3(cos(turn)*reach, (rise*2.0 - 1.0)*2.9, sin(turn)*reach) + sway*0.12;
    vec2 air = airLight(p);
    light = (0.05 + 0.20*air.x + 1.8*air.y)*vec2(1.0, 0.25)*smoothstep(0.0, 0.12, rise)*smoothstep(1.0, 0.85, rise);
    light *= smoothstep(0.0, 0.06, roughDistance(p));
  }
  for (int i = 0; i < int(uRippleCount); i++){ // a click lights the air as it passes
    float age = uRipples[i].w, off = (length(p - uRipples[i].xyz) - age*2.2)*3.0;
    light += exp(-off*off)*strength(age)*vec2(0.9, 0.7);
  }

  vec3 view = (p - uEye)*uView;
  float away = length(view);
  vec2 uv = project(view);
  bool visible = view.z > 0.3 && away < textureLod(uPicture, uv, 0.0).z;
  float pixels = (0.006 + 0.012*more.z*more.z)/(max(view.z, 0.3)*pixelAngle());
  float drawn = max(pixels, 1.4);
  vLight = light*min(pixels*pixels/(drawn*drawn), 1.0)*(0.3 + 0.7*more.y);
  gl_Position = visible ? vec4(uv*2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = drawn*2.0;
}
