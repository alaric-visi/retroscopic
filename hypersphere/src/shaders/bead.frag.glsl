in vec2 vCorner;
flat in vec3 vCentre;
flat in vec3 vAxis;
flat in vec4 vTraits;
out vec4 fragColor;

void main(){
  float r = length(vCorner);
  float cover = 1.0 - smoothstep(1.0 - 0.7/vTraits.z, 1.0 + 0.7/vTraits.z, r);
  if (cover <= 0.0) discard;
  // The softened rim reaches past the ball, where the direction must be kept to a length of one.
  vec2 onBall = vCorner/max(r, 1.0);
  vec3 normal = vec3(onBall.x, -onBall.y, sqrt(max(1.0 - r*r, 0.0)));

  // Turned like a lathe-cut part, with its axis along the way it is flying.
  float latitude = dot(normal, vAxis);
  vec3 across = normalize(cross(vAxis, vec3(0.31, 0.95, 0.05)));
  float longitude = atan(dot(normal, cross(vAxis, across)), dot(normal, across))/TAU + uTime*0.6;
  float fine = smoothstep(3.0, 8.0, vTraits.z);
  float band = 1.0 - smoothstep(0.10, 0.10 + 1.5/vTraits.z, abs(latitude));
  float groove = lines(latitude*7.0 + 0.5, 0.16) + lines(longitude*12.0, 0.08)*step(abs(latitude), 0.78);
  float window = band*step(0.35, fract(longitude*12.0));

  float shell = lit(vCentre, normal)*0.8*(1.0 - 0.7*min(groove, 1.0)*fine);
  float hot = mix(1.0, window, fine);
  vec2 signal = vec2(shell + vTraits.x*mix(0.6, 1.4, vTraits.y)*hot, vTraits.y*1.2*hot);
  fragColor = vec4(signal*air(vCentre), 0.0, 1.0)*cover*vTraits.w;
}
