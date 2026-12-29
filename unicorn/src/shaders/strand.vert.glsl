// Grows one strand of hair between two guide hairs.
in vec4 aFollow;              // two guides, share of the second, random number
in vec4 aShape;               // place in the lock, length
uniform highp sampler2D uGuides;
uniform mat4 uSunView;

out vec3 vAt;
out vec3 vAlong;
out float vAcross;
out float vShare;             // 0 at the root, 1 at the tip
out float vSeed;
out float vSolid;             // how much of its pixel a very thin strand fills
out float vSun;

// A smooth curve through the guide's points. Also gives the direction of the curve.
vec3 onGuide(int guide, float share, out vec3 along){
  float place = share*float(GUIDE_POINTS - 1);
  int i = min(int(place), GUIDE_POINTS - 2);
  float t = place - float(i);
  vec3 b = texelFetch(uGuides, ivec2(i, guide), 0).xyz, c = texelFetch(uGuides, ivec2(i + 1, guide), 0).xyz;
  vec3 a = texelFetch(uGuides, ivec2(max(i - 1, 0), guide), 0).xyz, d = texelFetch(uGuides, ivec2(min(i + 2, GUIDE_POINTS - 1), guide), 0).xyz;
  vec3 k1 = c - a, k2 = 2.0*a - 5.0*b + 4.0*c - d, k3 = 3.0*(b - c) + d - a;
  along = 0.5*(k1 + t*(2.0*k2 + 3.0*t*k3));
  return b + 0.5*t*(k1 + t*(k2 + t*k3));
}
void main(){
  float share = position.x*aShape.w, seed = aFollow.w;
  vec3 alongA, alongB;
  vec3 at = mix(onGuide(int(aFollow.x), share, alongA), onGuide(int(aFollow.y), share, alongB), aFollow.z);
  vec3 along = normalize(mix(alongA, alongB, aFollow.z) + 1e-5);
  // Locks swell in the middle and gather at the tips. Single strands stray.
  float size = length(aShape.xyz);
  at += aShape.xyz*(0.45 + 1.5*share - 1.1*share*share);
  float curl = share*share*(0.012 + 0.03*seed*seed)*min(1.0, size*60.0);
  at += curl*vec3(sin(share*17.0 + seed*50.0), cos(share*13.0 + seed*31.0), sin(share*15.0 + seed*77.0));

  vShare = position.x; vSeed = seed; vAcross = position.y; vAlong = along;
  float taper = (0.55 + 0.45*smoothstep(0.0, 0.15, position.x))*(1.0 - 0.85*position.x*position.x);
  float width = 0.00125*(0.7 + 0.7*fract(seed*7.0))*taper*THICKER;
#ifdef SHADOW
  at += normalize(cross(along, uSun))*position.y*width;
  gl_Position = uSunView*vec4(at, 1.0);
#else
  vSun = sunlight(at, 0.0035);
  #ifdef MIRROR
    if (at.y < 0.0) at.y = 0.0;
    vAt = at;
    at.y = -at.y;
    along.y = -along.y;
  #else
    vAt = at;
  #endif
  // Never thinner than a pixel; fade instead, or it would sparkle.
  vec4 centre = projectionMatrix*viewMatrix*vec4(at, 1.0);
  float pixel = centre.w/(projectionMatrix[1][1]*uSceneSize.y);
  float drawn = max(width, 0.75*pixel);
  vSolid = width/drawn;
  at += normalize(cross(along, cameraPosition - at))*position.y*drawn;
  gl_Position = projectionMatrix*viewMatrix*vec4(at, 1.0);
#endif
}
