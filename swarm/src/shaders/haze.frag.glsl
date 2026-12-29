// The air behind everything, at a sixth of the size: it has no sharp edges to lose.
in vec2 vUv;
out vec4 fragColor;
void main(){
  vec2 at = vUv*2.0 - 1.0;
  vec3 ray = normalize(uForward.xyz + uRight.xyz*at.x + uUp.xyz*at.y);
  float nearest = -dot(uEye.xyz, ray);
  float half_ = sqrt(max(sq(GRID_HALF) - (dot(uEye.xyz, uEye.xyz) - sq(nearest)), 0.0));
  vec3 air = airBetween(uEye.xyz, ray, max(nearest - half_, 0.0), max(nearest + half_, 0.0), 40);
  fragColor = vec4(air.x + air.y, air.y, 0.0, 0.0);
}
