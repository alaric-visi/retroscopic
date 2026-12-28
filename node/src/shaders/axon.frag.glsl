in vec3 vPos;
in vec3 vNormal;
in vec4 vRun;
flat in vec3 vLink;
out vec4 fragColor;

void main(){
  float run = vRun.x, pulse = vLink.x, span = vLink.y, tip = vLink.z;
  vec3 toEye = normalize(uEye - vPos), normal = normalize(vNormal);
  float facing = max(dot(normal, toEye), 0.0);

  // Dark gaps between lengths of sheath, blurred away before they can shimmer.
  float place = abs(fract(run/SHEATH) - 0.5)*2.0;
  float gap = smoothstep(0.78, 0.95, place)*vRun.w;
  gap = mix(0.16*vRun.w, gap, smoothstep(0.35, 0.12, fwidth(run/SHEATH)));

  float signal = (0.10 + 0.75*lightOn(normal, vPos) + 0.38*rimLight(facing) + 0.45*shine(normal, toEye))*(1.0 - 0.75*gap);

  float ahead = run - pulse*span;
  float comet = ahead > 0.0 ? bump(ahead, 2.2) : 0.72*bump(ahead, 3.0) + 0.28*exp(ahead/16.0);
  float glow = step(0.0, pulse)*comet*(1.5 + 0.8*gap);
  glow += step(tip, 0.999)*bump((tip - vRun.y)*span, 3.0)*0.9;       // the growing tip
  glow += 0.10*gap;

  float fade = distanceFade(vPos)*vRun.z;
  fragColor = vec4((signal + glow)*fade, glow*fade, 0.0, 1.0);
}
