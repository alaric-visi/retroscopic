// One step for every bubble in the froth: slide into the creases, and make room for each other.
out vec4 fragColor;
uniform sampler2D uBubbles;
uniform sampler2D uRelief;
uniform float uTick;    // 0 on the first step

void main(){
  int id = int(gl_FragCoord.x);
  vec4 bubble = texelFetch(uBubbles, ivec2(id, 0), 0);
  if (uTick < 0.5 || bubble.z > bubbleLife(bubble)){
    vec3 chance = hash32(vec2(float(id), mod(uTick, 9973.0) + 0.5));
    fragColor = vec4(worldAt(chance.xy), 0.0, chance.z);
    if (uTick < 0.5) fragColor.z = chance.x*bubbleLife(fragColor);
    return;
  }

  vec2 downhill = -textureLod(uRelief, mapUv(bubble.xy), 2.0).yz;
  vec2 push = downhill*0.0011/(1.0 + length(downhill));
  float radius = bubbleRadius(bubble);
  for (int i = 0; i < BUBBLES; i++){
    vec4 other = texelFetch(uBubbles, ivec2(i, 0), 0);
    vec2 apart = bubble.xy - other.xy;
    float distance = length(apart) + 1e-5, overlap = (radius + bubbleRadius(other))*0.93 - distance;
    if (i != id && overlap > 0.0) push += apart/distance*overlap*0.12;
  }
  fragColor = vec4(bubble.xy + push, bubble.z + 1.0/60.0, bubble.w);
}
