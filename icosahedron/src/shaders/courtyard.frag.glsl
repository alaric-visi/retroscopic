// A palace courtyard at night: three storeys of arched windows, a moonlit sky and wet paving.
// Stored at a quarter of its real brightness, so the moon can outshine white.
in vec3 vDirection;
out vec4 fragColor;

const float COLUMNS = 44.0;

float facade(float around, float height){               // height 0 at the ground, 1 at the roof
  float bay = around*COLUMNS, storey = height*3.0;
  vec2 cell = vec2(fract(bay) - 0.5, fract(storey));
  float arch = cell.y < 0.62 ? abs(cell.x) : length(vec2(cell.x, (cell.y - 0.62)*0.8));
  float pane = smoothstep(0.27, 0.23, arch) * smoothstep(0.14, 0.18, cell.y);
  float bars = max(smoothstep(0.03, 0.015, abs(cell.x)), smoothstep(0.03, 0.015, abs(cell.y - 0.45)));
  float awake = hash21(vec2(floor(bay), floor(storey) + 7.0));
  float lamp = awake > 0.62 ? 0.8 + 1.8*awake : 0.03;
  float stone = 0.04 + 0.05*step(0.92, cell.y) + 0.03*hash21(floor(vec2(bay*6.0, storey*9.0)));
  return mix(stone, lamp*(1.0 - 0.8*bars), pane);
}

void main(){
  vec3 d = normalize(vDirection);
  float around = atan(d.z, d.x)/TAU + 0.5, up = d.y / length(d.xz);
  float roof = 0.40 + 0.10*step(0.80, fract(around*4.0)) + 0.012*step(0.5, fract(around*COLUMNS*4.0));
  float light;
  if (up > roof){
    float cloud = noise(d*3.0)*0.6 + noise(d*7.0)*0.4;
    float moon = dot(d, normalize(vec3(0.42, 0.81, 0.41)));
    light = 0.02 + 0.45*cloud*cloud*cloud + 0.4*pow(max(moon, 0.0), 40.0) + (1.2 + 2.6*smoothstep(0.25, 0.75, noise(d*30.0)*0.7 + noise(d*80.0)*0.3))*smoothstep(0.9968, 0.9974, moon);
  } else if (up > -0.10){
    light = facade(around, (up + 0.10) / (roof + 0.10));
  } else {
    vec2 ground = d.xz / -d.y;
    vec2 slab = abs(fract(ground*1.6) - 0.5);
    float joint = smoothstep(0.46, 0.49, max(slab.x, slab.y));
    float wet = facade(around, clamp((-up - 0.10)*0.9, 0.0, 0.99)) * smoothstep(1.3, 0.2, -up);
    light = (0.05 + 0.05*hash21(floor(ground*1.6)))*(1.0 - 0.7*joint) + 0.35*wet;
  }
  fragColor = vec4(vec3(light*0.25), 1.0);
}
