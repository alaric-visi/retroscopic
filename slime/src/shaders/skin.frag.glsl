// The surface as a thick, springy sheet: r = how far it is pushed up, g = how fast it is moving.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSkin;
void main(){
  vec2 px = 1.0/vec2(textureSize(uSkin, 0));
  vec2 skin = texture(uSkin, vUv).rg;
  float around = 0.25*(texture(uSkin, vUv + vec2(px.x, 0.0)).r + texture(uSkin, vUv - vec2(px.x, 0.0)).r
    + texture(uSkin, vUv + vec2(0.0, px.y)).r + texture(uSkin, vUv - vec2(0.0, px.y)).r);
  float speed = (skin.g + (around - skin.r)*0.42 - skin.r*0.010)*0.955;
  float height = skin.r + speed;

  // The finger holds the sheet down, and slime wells up around it.
  vec2 toFinger = worldAt(vUv) - uFinger.xy;
  float reach = dot(toFinger, toFinger)/sq(0.20);
  float press = -0.36*uFinger.z*(exp(-reach) - 0.42*exp(-reach*0.40));
  height = mix(height, press, 0.22*uFinger.z*exp(-reach*0.3));
  fragColor = vec4(height, speed, 0.0, 1.0);
}
