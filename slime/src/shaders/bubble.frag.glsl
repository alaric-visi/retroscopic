// A thin film: clear in the middle, bright at the rim, with the lamp mirrored on its near and far sides.
in vec3 vWorld;
flat in vec4 vBall;
flat in vec2 vNature;
out vec4 fragColor;
uniform sampler2D uRelief;

void main(){
  vec3 ray = normalize(vWorld - uEye.xyz), toBall = uEye.xyz - vBall.xyz;
  float along = dot(ray, toBall), miss = sqrt(max(dot(toBall, toBall) - along*along, 0.0))/vBall.w;
  float pixel = length(toBall)*uRight.w/vBall.w;
  float edge = smoothstep(1.0 + pixel, 1.0 - pixel, miss);
  if (edge <= 0.0) discard;

  float halfway = sqrt(max(1.0 - miss*miss, 0.0))*vBall.w;
  vec3 near = uEye.xyz + ray*(-along - halfway), far = uEye.xyz + ray*(-along + halfway);
  vec3 normal = (near - vBall.xyz)/vBall.w, back = (vBall.xyz - far)/vBall.w;
  float above = smoothstep(-0.10, 0.12, (near.z - textureLod(uRelief, mapUv(near.xy), 0.0).r)/vBall.w);

  float facing = max(dot(-ray, normal), 0.0);
  float film = 2.0 + 5.0*vNature.y + 4.0*(1.0 - normal.z) + 0.6*sin(normal.x*4.0 + uTime*0.8);
  vec3 tint = mix(vec3(1.0), 0.5 + 0.5*cos(TAU*(film*facing*vec3(0.80, 1.0, 1.24))), 0.40)*vec3(0.92, 1.05, 0.90);
  float blur = clamp(pixel*1.6, 0.03, 0.4);
  float shine = fresnel(facing, 0.055);
  vec3 light = (room(reflect(ray, normal), blur) + 0.45*room(reflect(ray, back), blur*1.6))*shine*tint;
  float rim = pow(1.0 - facing, 3.0);
  light += vec3(0.20, 0.42, 0.10)*rim*0.55*tint;

  float there = edge*above*(1.0 - vNature.x);
  fragColor = vec4(light, 0.10 + 0.42*rim)*there;
}
