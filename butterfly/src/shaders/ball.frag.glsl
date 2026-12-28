// Body segments: ridged plates, bright stripes, and compound eyes.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vBall;
flat in vec2 vLook;
out vec4 fragColor;

// Middle of the nearest six-sided cell, as an offset from p.
vec2 hexOffset(vec2 p){
  const vec2 STEP = vec2(1.0, 1.7320508);
  vec2 a = mod(p, STEP) - 0.5*STEP, b = mod(p - 0.5*STEP, STEP) - 0.5*STEP;
  return dot(a, a) < dot(b, b) ? a : b;
}

void main(){
  Surface s;
  s.normal = normalize(vNormal);
  s.albedo = vLook.x;
  s.gloss = 0.6;
  s.through = 0.0;
  s.cavity = 1.0;
  s.glow = 0.0;
  if (vLook.y > 1.5){                                  // eye: each lens is its own small dome
    vec2 polar = vec2(atan(vBall.y, vBall.z)*7.0, asin(clamp(vBall.x, -1.0, 1.0))*7.0) * 2.0;
    vec2 lens = hexOffset(polar);
    vec3 side = normalize(cross(s.normal, vec3(0.0, 0.0, 1.0) + 0.001)), up = cross(s.normal, side);
    s.normal = normalize(s.normal + (side*lens.x + up*lens.y)*0.75);
    float wall = smoothstep(0.50, 0.36, length(lens));
    s.albedo *= mix(0.25, 1.0, wall);
    s.gloss = 0.9;
    s.glow = 0.20*wall*pow(max(dot(normalize(vNormal), eyeDirection(vWorld)), 0.0), 6.0);
  } else if (vLook.y < 0.5){                           // plate: rings around the body, pitted between them
    float ring = 0.5 + 0.5*cos(vBall.z*TAU*4.0);
    s.cavity = mix(0.45, 1.0, smoothstep(0.0, 0.35, ring));
    s.normal = normalize(s.normal + vec3(0.0, 0.0, 0.25)*sin(vBall.z*TAU*4.0));
    s.albedo *= 0.75 + 0.5*noise(vec2(atan(vBall.y, vBall.x)*9.0, vBall.z*22.0));
  } else {
    s.glow = 0.22;
  }
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}
