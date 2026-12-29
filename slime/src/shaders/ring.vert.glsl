// A square of the map around each bubble.
uniform sampler2D uBubbles;
out vec2 vAt;           // in bubble radii
flat out vec2 vBubble;  // radius, and 1 at the moment it pops
void main(){
  vec4 bubble = texelFetch(uBubbles, ivec2(gl_InstanceID, 0), 0);
  float radius = bubbleRadius(bubble);
  vAt = CORNER*2.2;
  vBubble = vec2(radius, step(0.5, bubblePopping(bubble)));
  gl_Position = vec4(mapUv(bubble.xy + vAt*radius)*2.0 - 1.0, 0.0, 1.0);
}
