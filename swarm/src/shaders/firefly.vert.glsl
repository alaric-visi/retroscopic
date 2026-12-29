// SPECK is set for those furthest off, which are lit here rather than pixel by pixel.
layout(location = 0) in vec3 aAt;      // nose towards +z, from -1 to 1
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aPart;
layout(location = 4) in uint aWho;
out vec2 vUv;
flat out int vPart;
#ifdef SPECK
out vec3 vLook;
#else
out vec3 vAt;                          // from the eye
out vec3 vNormal;
flat out vec3 vSkin;
flat out vec4 vLight;
flat out vec4 vAir;
#endif
uniform sampler2D uPlace;
uniform sampler2D uTurn;
uniform sampler2D uLight;
uniform sampler2D uAir;

const vec2 WING_HINGE = vec2(0.10, 0.13);

vec2 spun(vec2 v, float angle){
  float c = cos(angle), s = sin(angle);
  return vec2(c*v.x - s*v.y, s*v.x + c*v.y);
}

void main(){
  ivec2 at = seat(int(aWho));
  float seed = hash(aWho);
  vec4 place = texelFetch(uPlace, at, 0);
  vec4 turn = texelFetch(uTurn, at, 0);
  vPart = int(aPart + 0.5);
  vec3 p = aAt, n = aNormal;
  float side = p.x < 0.0 ? -1.0 : 1.0;

  float beat = uTime*TAU*(5.0 + 2.5*seed) + seed*50.0;
  if (vPart == WING){
    // The tip and the trailing edge lag behind, so the wing bends like a sheet.
    float angle = 0.25 + 0.95*sin(beat - aUv.y*0.7 - aUv.x*0.8);
    vec2 arm = spun(vec2(p.x*side, p.y) - WING_HINGE, angle) + WING_HINGE;
    p.xy = vec2(arm.x*side, arm.y);
    n.xy = spun(vec2(n.x*side, n.y), angle)*vec2(side, 1.0);
  } else if (vPart == CASE){
    p.y += abs(p.x)*0.05*sin(beat*2.0);
  } else if (vPart == LIMB){
    float reach = max(-p.y - 0.12, 0.0) + max(p.z - 1.0, 0.0);
    p += reach*0.16*sin(uTime*vec3(2.1, 1.7, 2.6) + seed*60.0 + aAt.z*5.0);
  } else {
    // The tail curls a little as it flies.
    p.y += sq(max(-p.z, 0.0))*0.07*sin(uTime*1.9 + seed*80.0);
  }

  p = place.xyz + turned(p*place.w, turn) - uEye.xyz;
  n = turned(n, turn);
  float shade = mix(uShades.x, uShades.y, fract(seed*7.0 + float(aWho)/float(SIDE*SIDE)));
  vec3 skin = vec3(shade, seed, 2.0*place.w*uForward.w/max(length(place.xyz - uEye.xyz), 0.1));
  vec4 light = texelFetch(uLight, at, 0), air = texelFetch(uAir, at, 0);
  vUv = aUv;
#ifdef SPECK
  Look look = Look(vPart, skin, light, air);
  vLook = vPart == WING ? wingLook(look, p, n, aUv, 0.3) : vec3(solidLook(look, p, n, aUv), 0.0);
#else
  vAt = p; vNormal = n; vSkin = skin; vLight = light; vAir = air;
#endif
  gl_Position = uToScreen*vec4(p, 1.0);
}
