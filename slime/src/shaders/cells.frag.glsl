// One step for every slime mould cell: smell ahead, turn towards the strongest trail, and crawl.
// A cell is (x, y on the map from 0 to 1, heading, chance).
out vec4 fragColor;
uniform sampler2D uCells;
uniform sampler2D uTrail;
uniform sampler2D uFolds;
uniform float uTick;    // 0 on the first step, when the cells are scattered

const float REACH = 8.0, SPREAD = 0.42, TURN = 0.36, PACE = 0.85;    // map points and radians

vec2 texel;
float smell(vec2 at, float heading){
  vec2 uv = at + vec2(cos(heading), sin(heading))*REACH*texel;
  if (uv != clamp(uv, 0.0, 1.0)) return -1.0;
  float food = smoothstep(-0.12, 0.45, textureLod(uFolds, uv, 2.0).r);
  vec2 toFinger = worldAt(uv) - uFinger.xy;
  float bait = uFinger.z*exp(-dot(toFinger, toFinger)*14.0);
  return min(textureLod(uTrail, uv, 0.0).r, 3.0)*(0.25 + food) + food*1.1 + bait*1.4;
}

void main(){
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 cell = texelFetch(uCells, id, 0);
  texel = 1.0/vec2(textureSize(uTrail, 0));
  vec3 chance = hash32(vec2(id) + fract(cell.w + uTick*0.6180339)*vec2(917.0, 613.0));

  // A few give up at every step and start again elsewhere, so the network keeps rebuilding.
  bool starting = uTick < 0.5 || chance.z < 0.0012;
  if (starting){
    fragColor = vec4(chance.xy, chance.z*TAU*797.0, chance.x);
    return;
  }

  float heading = cell.z;
  float ahead = smell(cell.xy, heading), left = smell(cell.xy, heading + SPREAD), right = smell(cell.xy, heading - SPREAD);
  if (ahead < left && ahead < right) heading += chance.x < 0.5 ? TURN : -TURN;
  else if (left > right && left > ahead) heading += TURN;
  else if (right > ahead) heading -= TURN;
  heading += (chance.y - 0.5)*0.16;

  vec2 at = cell.xy + vec2(cos(heading), sin(heading))*PACE*texel;
  if (at != clamp(at, 0.0, 1.0)) heading += TAU*0.5;
  fragColor = vec4(clamp(at, 0.0, 1.0), mod(heading, TAU), chance.x);
}
