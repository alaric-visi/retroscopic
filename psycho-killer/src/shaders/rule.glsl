// A line at every whole number, `pixels` wide. Fades out where lines crowd together.
float rule(float x, float pixels){
  float across = max(fwidth(x), 1e-5);
  float near = abs(fract(x + 0.5) - 0.5)/across;
  return smoothstep(pixels*0.5 + 0.7, pixels*0.5 - 0.3, near)*smoothstep(0.5, 0.2, across);
}
