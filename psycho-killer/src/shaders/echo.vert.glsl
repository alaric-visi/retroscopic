// Rings left behind by each word, sinking back as they age: the original's smear, made crisp.
out vec2 vLight;

void main(){
  int word = gl_InstanceID/ECHOES;
  float age = float(gl_InstanceID % ECHOES) + uEchoAge.x;
  float fade = 1.0 - age/float(ECHOES);
  vec4 echo = uEcho[gl_InstanceID];
  float angle = float(gl_VertexID >> 1)/float(ECHO_SEGMENTS)*TAU;
  float width = (gl_VertexID & 1) == 0 ? -0.9 : 0.9;
  mat3 frame = wordFrame(word);
  vec3 p = echo.xyz + frame*vec3(direction(angle)*(echo.w + width), -15.0) - vec3(0.0, 0.0, age*7.0);
  float shimmer = 0.6 + 0.4*sin(angle*3.0 + age*0.5 - uTime*2.0);
  float light = 0.30*fade*fade*shimmer*(0.4 + 0.6*uWordUp[word].w)*smoothstep(0.5, 2.0, age);
  vLight = vec2(light, light*0.15);
  gl_Position = uViewProj*vec4(p, 1.0);
}
