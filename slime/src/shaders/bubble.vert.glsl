// A square facing the eye around each bubble of the froth.
uniform sampler2D uBubbles;
uniform sampler2D uRelief;
out vec3 vWorld;
flat out vec4 vBall;       // middle and radius
flat out vec2 vNature;     // how far it has popped, and its chance
void main(){
  vec4 bubble = texelFetch(uBubbles, ivec2(gl_InstanceID, 0), 0);
  float popping = bubblePopping(bubble), radius = bubbleRadius(bubble)*(1.0 + 0.35*popping);
  float height = textureLod(uRelief, mapUv(bubble.xy), 2.0).r;
  vBall = vec4(bubble.xy, height + radius*0.12, radius);
  vNature = vec2(popping, bubble.w);
  vWorld = vBall.xyz + (normalize(uRight.xyz)*CORNER.x + normalize(uUp.xyz)*CORNER.y)*radius*1.12;
  vec3 fromEye = vWorld - uEye.xyz;
  float depth = dot(fromEye, uForward.xyz);
  vec2 at = vec2(dot(fromEye, uRight.xyz)/dot(uRight.xyz, uRight.xyz), dot(fromEye, uUp.xyz)/dot(uUp.xyz, uUp.xyz));
  gl_Position = vec4(at/depth, 0.0, 1.0);
}
