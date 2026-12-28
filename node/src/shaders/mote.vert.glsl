in vec4 aMote;                     // place and seed
out float vLight;

void main(){
  vec3 p = aMote.xyz + sin(uTime*vec3(0.13, 0.17, 0.11) + aMote.w*vec3(70.0, 90.0, 50.0))*9.0;
  float away = distance(p, uEye), size = mix(0.25, 0.9, aMote.w*aMote.w)*uPixelsPerUnit/away;
  float twinkle = 0.6 + 0.4*sin(uTime*(0.6 + aMote.w*1.7) + aMote.w*400.0);
  gl_PointSize = clamp(size*2.0, 1.6, 26.0);
  vLight = min(1.0, size*size*1.5)*twinkle*distanceFade(p)*smoothstep(4.0, 60.0, away)*mix(0.75, 0.16, smoothstep(3.0, 13.0, size));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
