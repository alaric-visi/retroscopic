// The pane: etched, reflective, and lit from its corners.
in vec3 vEdges;
flat in vec3 vUp;
out vec4 fragColor;

// 1 on a thin line at each whole number of x. Fades out once the lines are finer than a pixel.
float etched(float x, float width){
  float px = fwidth(x);
  float line = 1.0 - smoothstep(width, width + px*1.2, abs(fract(x - 0.5) - 0.5));
  return line * smoothstep(0.55, 0.2, px);
}

void main(){
  vec3 view = normalize(uEye - vPos);
  vec3 n = dot(vUp, view) < 0.0 ? -vUp : vUp;
  float facing = dot(n, view);
  float seed = vUnitSeed.y;
  float inset = min(vEdges.x, min(vEdges.y, vEdges.z));

  // Etching: rings that follow the frame, short ticks round the rim, and a fan of hatching.
  float rings = etched(inset*(5.0 + floor(seed*4.0)), 0.05);
  float nearest = inset == vEdges.x ? vEdges.y - vEdges.z : inset == vEdges.y ? vEdges.z - vEdges.x : vEdges.x - vEdges.y;
  float ticks = etched(nearest*7.0, 0.09) * smoothstep(0.42, 0.40, inset);
  float hatch = etched((vEdges.x + vEdges.y*0.37)*14.0, 0.08) * step(0.5, fract(inset*2.5 + seed));
  float etching = max(rings, max(ticks*0.8, hatch*0.35));

  // Light creeps in from the lamps and catches on the etching.
  float lamps = lampsOn(n);
  float wave = railWave(vPos);
  float film = 0.5 + 0.5*sin(inset*9.0 + facing*14.0 + seed*TAU + uTime*0.6);   // thin-film bands
  float mirror = surroundings(reflect(-view, n)) * fresnel(facing, 0.10);
  float signal = lamps*(0.09 + 0.50*etching) + wave*wave*(0.04 + 0.09*film + 0.30*etching) + 0.05*etching + mirror*(0.7 + 0.3*film);

  float fade = distanceFade(vPos);
  fragColor = vec4(signal*fade, etching*lamps*0.05*fade, 0.0, 0.30);
}
