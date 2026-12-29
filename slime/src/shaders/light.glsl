// The room: a window-shaped lamp above and behind the slime, a strip light to one side, and dim walls.

const vec3 LAMP_X = normalize(cross(vec3(0.12, 1.0, 0.0), LAMP)), LAMP_Y = cross(LAMP, LAMP_X);
const vec3 STRIP = normalize(vec3(0.86, 0.22, 0.46));

float bar(float x, float halfWidth, float blur){ return smoothstep(halfWidth + blur, halfWidth - blur, abs(x)); }

// What a mirror facing `d` would show. `blur` softens the edges.
vec3 room(vec3 d, float blur){
  vec3 light = mix(vec3(0.010, 0.030, 0.018), vec3(0.085, 0.13, 0.115), smoothstep(-0.2, 1.0, d.z));
  float facing = dot(d, LAMP);
  if (facing > 0.2){
    vec2 at = vec2(dot(d, LAMP_X), dot(d, LAMP_Y))/facing;
    float pane = bar(at.x, 0.20, blur)*bar(at.y, 0.15, blur);
    float frame = max(bar(at.x, 0.009, blur), bar(at.y, 0.009, blur))*smoothstep(0.10, 0.01, blur);
    light += vec3(44.0, 47.0, 42.0)*pane*(1.0 - 0.85*frame)*exp(-dot(at - vec2(-0.05, 0.05), at - vec2(-0.05, 0.05))*30.0);
    light += vec3(2.4, 2.9, 2.4)*exp(-dot(at, at)*7.0);
  }
  float side = dot(d, STRIP);
  if (side > 0.2){
    vec2 at = vec2(d.y - STRIP.y, d.z - STRIP.z)/side;
    light += vec3(3.4, 6.2, 5.0)*bar(at.x, 0.55, blur + 0.05)*bar(at.y, 0.045, blur + 0.01);
  }
  return light;
}

float fresnel(float facing, float straight){ return straight + (1.0 - straight)*pow(1.0 - clamp(facing, 0.0, 1.0), 5.0); }
