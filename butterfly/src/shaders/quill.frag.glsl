// The long blades. They were flat glowing shapes, so they stay the brightest thing on screen.
in vec3 vWorld;
in vec3 vNormal;
in vec4 vFeather;
flat in float vBrightness;
out vec4 fragColor;
void main(){
  float across = abs(vFeather.x), along = vFeather.y, seed = vFeather.w;
  bool shaft = vFeather.z == 0.0;
  vec3 v = eyeDirection(vWorld), n = normalize(vNormal);
  if (dot(n, v) < 0.0) n = -n;

  float barb = hash21(vec2(floor(vFeather.z*211.0), seed*37.0));
  float bars = 0.5 + 0.5*sin(abs(along)*(26.0 + 9.0*seed) - 5.0*across + seed*TAU);   // cross-banding, as on a flight feather
  float light = pulse(abs(along)*0.5, uTime*0.11 + seed, 0.055);

  Surface s;
  s.normal = n;
  s.albedo = vBrightness * (shaft ? 0.9 : mix(0.50, 0.95, barb) * mix(0.62, 1.0, smoothstep(0.25, 0.75, bars)));
  s.gloss = shaft ? 0.85 : 0.45;
  s.through = 0.8;
  s.cavity = shaft ? 1.0 : mix(0.70, 1.0, smoothstep(0.05, 0.40, across));
  s.glow = vBrightness * ((shaft ? 0.40 : 0.16 + 0.10*barb) + 0.75*light);
  fragColor = vec4(shade(s, vWorld), 0.0, 1.0);
}
