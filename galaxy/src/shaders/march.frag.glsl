// Works out the gas for a quarter of the pixels, at a slightly different spot each frame.
in vec2 vUv;
out vec4 fragColor;

// Noise whose errors cancel between neighbours, and between frames.
float dither(){
  float still = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  return fract(still + uFrame*0.61803399);
}

void main(){
  vec3 eye = uView*vec3(0.0, 0.0, -CAMERA_DISTANCE);
  vec3 dir = uView*normalize(viewRay(vUv + uJitter));
  fragColor = march(eye, dir, dither());
}
