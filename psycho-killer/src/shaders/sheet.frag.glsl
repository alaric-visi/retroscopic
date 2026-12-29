in vec2 vSheet;
in float vHeight;
out vec4 fragColor;

void main(){
  vec2 major = vSheet/50.0, minor = vSheet/10.0;
  float lines = max(rule(major.x, 1.6), rule(major.y, 1.6));
  float fine = max(rule(minor.x, 1.0), rule(minor.y, 1.0));
  vec2 fromCrossing = abs(fract(major + 0.5) - 0.5)*50.0;
  float crossing = smoothstep(4.2, 2.2, length(fromCrossing));

  float grid = dot(uPhase, vec4(0.10, 0.60, 0.16, 0.42));
  float light = grid*(0.62*lines + 0.13*fine + 0.8*crossing);
  // Lines of equal height, every fifth one heavier.
  float hill = hillAt(vSheet), level = hill/9.0;
  light += uPhase.z*step(4.0, hill)*(0.45*rule(level, 1.2) + 0.40*rule(level/5.0, 1.8));
  // A read-out bar that sweeps the space.
  float sweep = exp(-fract((vSheet.x/uStage.x*0.5 + 0.5) - uTime*0.11)*9.0);
  light *= 0.75 + 0.7*sweep;

  float deep = smoothstep(-30.0, -170.0, vHeight);
  float edge = smoothstep(1.65, 0.7, length(vSheet/uStage.xy));
  float flash = shock(vSheet);
  light = (light*(1.0 + 0.9*deep) + flash*(0.10 + 0.8*lines + 0.4*fine))*edge;
  fragColor = vec4(light, light*(0.45*deep + 0.5*flash), 0.0, 1.0);
}
