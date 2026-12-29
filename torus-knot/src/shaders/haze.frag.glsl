// The air. Follows each line of sight, adding up lamplight that is not in shadow and the glow around the knot.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uDepth;

const int STEPS = 20;
const float ROOM = 7.2;   // how far from the middle the haze reaches

void main(){
  vec2 screen = vUv*2.0 - 1.0;
  vec3 ray = uForward.xyz + uRight.xyz*screen.x + uUp.xyz*screen.y;
  float squareness = length(ray);
  ray /= squareness;

  // Undoes screenMatrix() in view.ts, which squashes depth.
  float solid = 2.0*NEAR*FAR/(FAR + NEAR - (texture(uDepth, vUv).r*2.0 - 1.0)*(FAR - NEAR))*squareness;
  float middle = -dot(uEye.xyz, ray), reach = sq(ROOM) - dot(uEye.xyz, uEye.xyz) + sq(middle);
  float from = max(middle - sqrt(max(reach, 0.0)), 0.5), to = min(middle + sqrt(max(reach, 0.0)), solid);
  if (reach <= 0.0 || to <= from){ fragColor = vec4(0.0); return; }

  float pace = (to - from)/float(STEPS), key = 0.0, knot = 0.0;
  vec3 p = uEye.xyz + ray*(from + pace*dither(gl_FragCoord.xy));
  for (int i = 0; i < STEPS; i++){
    float thick = 1.0 - sq(length(p)/ROOM);
    thick *= 0.75 + 0.5*sin(p.x*0.9 + uTime*0.11)*sin(p.y*1.1 - uTime*0.07)*sin(p.z*0.8 + 1.0);
    key += litAt(p)*thick;
    // Every other point along the knot is near enough.
    float near = 0.0;
    for (int k = 0; k < KNOT_LIGHTS; k += 2){ vec3 to_ = uLamps[k].xyz - p; near += uLamps[k].w/(dot(to_, to_) + 0.25); }
    knot += near*thick;
    p += ray*pace;
  }
  float ahead = max(dot(ray, uKey.xyz), 0.0);   // haze is brightest looking towards the lamp
  key *= pace*(0.014 + 0.09*sq(sq(ahead)));
  knot *= pace*0.0030;
  fragColor = vec4(light(key, 0.05) + light(knot, 0.65), 0.0, 0.0);
}
