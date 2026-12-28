// 1 on evenly spaced lines (at whole numbers of x), 0 between. Fades to the average
// before the lines get too fine to draw, so they never shimmer.
float line(float x, float width){
  float w = fwidth(x), d = abs(fract(x - 0.5) - 0.5);
  return mix(1.0 - smoothstep(width*0.5, width*0.5 + w, d), width, smoothstep(0.3, 0.8, w));
}
