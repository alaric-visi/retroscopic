// A popping bubble flicks the skin upwards.
in vec2 vAt;
flat in vec2 vBubble;
out vec4 fragColor;
void main(){
  fragColor = vec4(0.0, vBubble.y*vBubble.x*0.11*exp(-dot(vAt, vAt)*1.6), 0.0, 0.0);
}
