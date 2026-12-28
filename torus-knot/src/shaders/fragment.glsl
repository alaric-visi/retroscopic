precision highp float;
uniform float time;
uniform float hueOff;
uniform float hueScale;
uniform float brightness;
uniform float satMult;
uniform float foldStr;
uniform float foldOff;
uniform float foldBX;
uniform float foldBY;
uniform float foldBZ;
uniform float modScale;
uniform float sLogMul;
uniform float sInit;
uniform float minFold;
uniform int   innerIter;
varying vec3  vPos;
varying vec3  vNormal;
varying vec2  vUv;
varying float vDepth;

#define MAX_INNER 40

vec3 hsv(float h, float s, float v){
  vec4 K = vec4(1.,2./3.,1./3.,3.);
  vec3 p = abs(fract(vec3(h)+K.xyz)*6.-K.www);
  return v*mix(K.xxx,clamp(p-K.xxx,0.,1.),s);
}

void main(){
  float g = 0.0;
  vec3 p = vec3(vUv * 2.0 - 1.0, vDepth * 0.05 + time * 0.08);
  p += vNormal * 0.3;
  float s = sInit;
  float e = 0.0;
  for(int ii = 0; ii < MAX_INNER; ii++){
    if(ii >= innerIter) break;
    s *= e = max(minFold, foldStr / dot(p,p));
    p  = vec3(foldBX,foldBY,foldBZ) - abs(abs(p)*e - vec3(foldOff));
  }
  g += mod(length(p.xz), p.y * modScale) / s;
  float ls = log(s * sLogMul);
  vec3 col = hsv(hueOff + g * hueScale, p.z * satMult, ls / brightness);

  float rim = pow(1.0 - abs(dot(vNormal, vec3(0.0,0.0,1.0))), 2.2);
  col += rim * hsv(hueOff + 0.5, 0.8, 0.4);
  col = mix(col, col * 0.3, smoothstep(8.0, 20.0, vDepth));

  gl_FragColor = vec4(col, 1.0);
}
