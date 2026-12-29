uniform sampler2DShadow uShadow;

// 1 in full light, 0 in shadow.
float lampLight(vec3 place, vec3 normal){
  vec3 at = (uLampView*vec4(place + normal*5.0, 1.0)).xyz;
  float px = 1.4/float(textureSize(uShadow, 0).x);
  float turn = hash21(gl_FragCoord.xy)*TAU;
  vec2 a = vec2(cos(turn), sin(turn))*px;
  vec2 b = vec2(-a.y, a.x);
  at.z -= 0.003;
  return 0.25*(texture(uShadow, at + vec3(a, 0)) + texture(uShadow, at - vec3(a, 0))
    + texture(uShadow, at + vec3(b, 0)*1.8) + texture(uShadow, at - vec3(b, 0)*1.8));
}

// Soft boxes and a dark room, for polished things to reflect.
float studio(vec3 way){
  float window = smoothstep(0.30, 0.10, length(way.xy - vec2(-0.45, 0.55)))*step(0.0, way.z);
  float strip = smoothstep(0.10, 0.03, abs(way.x - 0.72))*smoothstep(0.75, 0.45, abs(way.y));
  return 0.06 + 0.22*smoothstep(-0.3, 0.9, way.y) + 1.6*window + 0.8*strip;
}
