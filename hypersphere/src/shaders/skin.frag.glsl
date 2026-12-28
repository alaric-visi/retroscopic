in vec3 vPosition;
in vec3 vNormal;
in vec2 vPlace;
out vec4 fragColor;

void main(){
  vec3 toEye = normalize(vec3(0.0, 0.0, EYE_Z) - vPosition);
  float edgeOn = 1.0 - abs(dot(normalize(vNormal), toEye));
  float sheen = 0.002 + 0.09*pow(edgeOn, 7.0);
  float etched = lines(vPlace.x*48.0, 0.05) + 0.7*lines(vPlace.y*48.0, 0.05)
    + 0.35*lines(vPlace.x*192.0, 0.07)*(1.0 - smoothstep(0.05, 0.3, fwidth(vPlace.x*192.0)));
  float wave = 0.5 + 0.5*sin(vPlace.y*TAU*3.0 - uTime*1.6);
  float light = sheen + etched*(0.03 + 0.09*wave*wave)*(0.25 + 1.5*edgeOn*edgeOn);
  fragColor = vec4(light*air(vPosition)*smoothstep(0.15, 0.7, distanceTo(vPosition)), 0.0, 0.0, 0.0);
}
