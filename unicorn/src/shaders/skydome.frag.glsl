in vec3 vDirection;
out vec4 fragColor;
void main(){
  vec3 d = normalize(vDirection);
  float light = skyLight(d, 0.0);
  float near = dot(d, uSun);
  light += 9.0*smoothstep(0.99950, 0.99962, near);                       // the sun
  if (d.y > 0.12){
    vec2 p = d.xz/(d.y + 0.35)*170.0, cell = floor(p);
    vec2 star = hash22(cell);
    float size = hash21(cell + 7.0);
    if (size > 0.93){
      float point = smoothstep(0.16, 0.02, length(fract(p) - 0.2 - star*0.6));
      light += point*(size - 0.93)*14.0*(0.6 + 0.4*sin(uTime*(2.0 + 3.0*star.x) + star.y*40.0))
             * smoothstep(0.12, 0.5, d.y)*smoothstep(0.20, 0.05, light);
    }
  }
  fragColor = vec4(light, 0.0, 0.0, 1.0);
}
