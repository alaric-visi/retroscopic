// Slime climbs the side of each bubble.
in vec2 vAt;
flat in vec2 vBubble;
out vec4 fragColor;
void main(){
  float d = length(vAt);
  float climb = d < 1.0 ? exp(-sq((d - 1.0)*5.0)) : exp(-(d - 1.0)*4.5);
  fragColor = vec4(0.34*vBubble.x*climb*smoothstep(2.2, 1.7, d), 0.0, 0.0, 0.0);
}
