// Turns a curve into a ribbon that faces the eye and is never thinner than a pixel. What is lost in
// width is returned as faintness.
out vec2 vLight;
out float vAcross;

float ribbon(vec3 place, vec3 along, float width, float side){
  vec3 toEye = uEye.xyz - place;
  float pixel = length(toEye)/uStage.z;
  float drawn = max(width, pixel*1.3);
  vec3 out_ = normalize(cross(along, toEye));
  vAcross = side;
  gl_Position = uViewProj*vec4(place + out_*drawn*0.5*side, 1.0);
  return min(1.0, width/drawn);
}

// Light on a hair lies in a cone round it.
float hairLight(vec3 along, vec3 view, vec3 light){
  float t = dot(along, normalize(view + light));
  return pow(max(1.0 - t*t, 0.0), 24.0);
}
