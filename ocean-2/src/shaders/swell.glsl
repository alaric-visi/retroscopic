// What the sea and its spray share. Joined to the front of their shaders in renderer.ts.

// The eight long waves of the original piece: closeness in x and z, speed, and place in the cycle.
const int SWELLS = 8;
const vec4 SWELL[SWELLS] = vec4[](
  vec4( 0.08, 0.00,  0.90, 0.00), vec4(0.00, 0.13,  1.30, 0.50), vec4(0.10, 0.08, 1.70, 1.20), vec4( 0.20, -0.14, 2.30, 2.10),
  vec4( 0.00, 0.40,  3.10, 0.30), vec4(0.30, 0.15, -2.50, 1.80), vec4(0.60, 0.50, 4.00, 0.70), vec4(-0.40,  0.90, 3.50, 2.40));
const float SWELL_HEIGHT[SWELLS] = float[](1.20, 0.70, 0.50, 0.30, 0.15, 0.20, 0.08, 0.05);

/** Bends the long waves a little, so that their crests are not ruler-straight. */
vec2 bend(vec2 place){
  return place + 12.0*noises(place*0.013, 0.35) + 55.0*noises(place*0.003, 0.65);
}

struct Swell {
  float height;
  vec2 slope;
  float lost;   // squared slope of the waves left out
};

/** `across` and `along` are the steps to the next point drawn. Waves too short to be followed at that spacing are left out. */
Swell swellAt(vec2 bent, vec2 across, vec2 along){
  Swell sum = Swell(0.0, vec2(0.0), 0.0);
  for (int i = 0; i < SWELLS; i++){
    vec2 k = SWELL[i].xy;
    float shown = smoothstep(1.4, 0.35, length(vec2(dot(k, across), dot(k, along))));
    float phase = dot(k, bent) + SWELL[i].z*uTime + SWELL[i].w;
    sum.height += shown*SWELL_HEIGHT[i]*sin(phase);
    vec2 steepest = k*SWELL_HEIGHT[i];
    sum.slope += shown*steepest*cos(phase);
    sum.lost += (1.0 - shown*shown)*dot(steepest, steepest)*0.5;
  }
  return sum;
}
