in vec3 vAt;
in vec3 vAlong;
in float vAcross;
in float vShare;
in float vSeed;
in float vSolid;
in float vSun;
out vec4 fragColor;       // light, heat; the last number is how solid the pixel is

// Highlight on a thin cylinder. `shift` slides it along the hair, as overlapping scales do on real hair.
float streak(vec3 along, vec3 towards, float shift, float sharpness){
  float tilt = dot(along, towards) + shift;
  return pow(max(1.0 - tilt*tilt, 0.0), sharpness);
}
void main(){
  vec3 along = normalize(vAlong), eye = normalize(cameraPosition - vAt);
  vec3 side = normalize(cross(along, eye)), facing = normalize(cross(side, along));
  vec3 n = normalize(facing + side*vAcross*0.8);
  float across = dot(along, uSun), wrap = sqrt(max(1.0 - across*across, 0.0));
  float behind = pow(max(dot(-eye, uSun), 0.0), 3.0);

  float tone = mix(0.42, 1.0, fract(vSeed*13.0))*(0.90 + 0.10*sin(vShare*7.0 - uTime*0.8 + vSeed*4.0));
  float root = mix(0.6, 1.0, smoothstep(0.0, 0.3, vShare));
  float light = tone*root*(0.62*wrap*vSun + 0.95*ambient(n) + hornLight(vAt, n));
  float shift = (fract(vSeed*5.0) - 0.5)*0.22;
  light += streak(along, normalize(uSun + eye), shift - 0.06, 90.0)*vSun*0.75*root;
  light += streak(along, normalize(vec3(-0.45, 0.8, 0.4) + eye), shift + 0.05, 40.0)*0.16*root;
  light += behind*vSun*wrap*1.5*(0.35 + 0.65*vShare);          // low sun shining through
#ifdef MIRROR
  fragColor = vec4(light, 1.0, 0.0, 1.0);
#else
  fragColor = vec4(light, 0.16, 0.0, clamp(vSolid*1.15, 0.0, 1.0));
#endif
}
