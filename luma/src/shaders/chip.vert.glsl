// A tumbling splinter that flashes when it turns its face to the light.
in vec4 aChip;                     // where, seed
flat out vec2 vLight;

void main(){
  float seed = aChip.w, turn = uTime*(0.4 + 1.6*hash11(seed)) + seed*50.0;
  vec3 axis = normalize(vec3(hash11(seed + 1.0), hash11(seed + 2.0), hash11(seed + 3.0)) - 0.5);
  vec3 side = normalize(cross(axis, vec3(0.31, 0.59, 0.74)));
  vec3 x = side*cos(turn) + cross(axis, side)*sin(turn);
  vec3 n = cross(x, axis);

  vec3 centre = aChip.xyz + 6.0*sin(uTime*0.15*vec3(1.0, 1.3, 0.8) + seed*TAU*vec3(3.0, 5.0, 7.0));
  vec3 view = uEye - centre;
  float away = length(view), pixel = away/uPixelsPerUnit;
  float wanted = 0.16 + 0.34*pow(hash11(seed + 4.0), 3.0), size = max(wanted, pixel*0.7);
  float spread = position.x*TAU/3.0;
  vec3 at = centre + (x*cos(spread) + axis*sin(spread)*(0.5 + hash11(seed + 5.0)))*size;

  float wave = lampWave(centre);
  float glint = pow(abs(dot(n, normalize(view/away + vec3(0.36, 0.80, 0.48)))), 40.0);
  float strength = min(1.0, wanted/size) * distanceFade(centre);
  vLight = vec2(0.12*wave + glint*(0.25 + 2.4*wave), glint*wave*0.6) * strength;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
}
