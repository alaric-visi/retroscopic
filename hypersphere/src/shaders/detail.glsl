// Fine marks for solid things and membranes. They fade to their average before they get too thin to draw.

/** Repeating lines, one per unit of `x`, each `width` wide. 1 on a line, 0 between. */
float lines(float x, float width){
  float blur = max(fwidth(x), 1e-5);
  float away = abs(fract(x - 0.5) - 0.5);
  float line = 1.0 - smoothstep(width*0.5 - blur*0.5, width*0.5 + blur, away);
  return mix(line, width, smoothstep(0.25, 0.6, blur));
}

/** The light of the white-hot core, and of a lamp beside the eye, falling on a surface. */
float lit(vec3 p, vec3 normal){
  vec3 toCore = -p/max(length(p), 1e-3);
  vec3 toEye = normalize(vec3(0.0, 0.0, EYE_Z) - p);
  float core = max(dot(normal, toCore), 0.0)*1.5/(0.5 + dot(p, p));
  float lamp = max(dot(normal, normalize(toEye + vec3(-0.5, -0.7, 0.0))), 0.0);
  float glint = pow(max(dot(normal, normalize(toCore + toEye)), 0.0), 40.0)/(0.4 + 0.3*dot(p, p));
  float rim = pow(1.0 - abs(dot(normal, toEye)), 3.0);
  return 0.02 + core*0.55 + lamp*0.16 + glint*0.9 + pow(lamp, 24.0)*0.35 + rim*0.14;
}
