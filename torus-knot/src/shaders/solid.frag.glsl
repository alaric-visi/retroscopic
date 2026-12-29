// Metal, plates and lamps.
in vec3 vPlace;
in vec3 vOwn;
in vec4 vNormal;
in vec3 vAxis;
in vec2 vPattern;
in vec4 vKnotLight;
flat in int vPart;
in float vLift;
uniform float uSize;
uniform mat4 uPlace;
out vec4 fragColor;

// How a part is finished.
struct Finish {
  float shine;    // how much light it reflects, face on
  float rough;
  float warmth;
  vec2 slope;     // relief, along and across
  float glow;     // light of its own
  float open;     // how much relief lets light in
};
Finish finish(float shine, float rough, float warmth){ return Finish(shine, rough, warmth, vec2(0.0), 0.0, 1.0); }

// A line of the given width about 0, that fades instead of flickering when it is finer than a pixel.
float line(float x, float width){
  float pixel = fwidth(x);
  return fall(width - pixel, width + pixel, abs(x))*min(1.0, width*2.5/pixel);
}
// How well a pattern that repeats every 1 can be seen.
float seen(float x){ return fall(0.25, 0.6, fwidth(x)); }

Finish strand(){
  float along = vPattern.x, across = vPattern.y/RIBBON_HALF_WIDTH;
  Finish f = finish(0.50, 0.34, 0.16);
  // Five wires laid side by side, each twisted.
  float wires = across*2.8;
  float wire = fract(wires + 0.5) - 0.5;
  float inside = fall(0.86, 0.90, abs(across));
  f.slope.y = -wire*1.5*inside*seen(wires);
  f.open = 1.0 - 0.75*inside*seen(wires)*smoothstep(0.30, 0.5, abs(wire));
  float twist = along*95.0 + wire*1.6;
  f.slope.x = sin(twist*TAU)*0.30*inside*seen(twist);
  f.open *= 1.0 - 0.25*inside*seen(twist)*(0.5 + 0.5*cos(twist*TAU));
  return f;
}

Finish steel(){
  Finish f = finish(0.55, 0.26, 0.10);
  float turning = vPattern.y*150.0;     // marks left by the lathe
  f.slope.y = sin(turning*TAU)*0.05*seen(turning);
  return f;
}

// The fractal, etched into the plate and lit from behind.
Finish plate(){
  vec3 axis = normalize(vAxis)*mat3(uPlace);   // as modelled
  vec3 from = vOwn/uSize - axis;
  float out_ = length(from);
  Finish f = finish(0.42, 0.30, 0.20);
  float face = smoothstep(0.80, 0.97, dot(normalize(vNormal.xyz), vAxis))*step(-0.02, dot(from, axis));
  float etched = line(crease(vOwn/uSize*2.4), 0.007)*face*fall(0.095, 0.105, out_);
  float rim = line(out_ - 0.118, 0.004)*face;
  f.open = 1.0 - 0.8*max(etched, rim);
  f.glow = etched*(0.32 + 0.84*vLift);
  f.warmth += 0.45*etched;
  f.rough += 0.12*etched;
  return f;
}

// 1 close to every nth whole number.
float everyNth(float x, float n){ return step(abs(fract(x/n + 0.5) - 0.5)*n, 0.6); }

// The rails of the ball race: marked off in degrees at the sides, and etched with the fractal round the inside.
Finish rail(){
  Finish f = steel();
  float up = length(vOwn.xy) - RACE_RADIUS, degrees_ = vPattern.x*360.0;
  float aside = smoothstep(0.9, 0.99, abs(dot(normalize(vNormal.xyz), vec3(uPlace[2]))));
  float every5 = everyNth(degrees_, 5.0), every10 = everyNth(degrees_, 10.0);
  float reach = 0.028 + 0.016*every5 + 0.024*every10;
  float brushed = up*70.0;                // round and round, which breaks up the glare
  f.slope.y += sin(brushed*TAU)*0.10*seen(brushed)*aside;
  f.rough = mix(f.rough, 0.42, aside);
  float mark = line(fract(degrees_ + 0.5) - 0.5, 0.10)*seen(degrees_)*fall(reach, reach + 0.004, up + 0.142)*step(-0.142, up);
  f.open -= 0.85*mark*aside;
  f.shine = mix(f.shine, 0.30, aside);
  f.glow = mark*aside*(0.20 + 0.25*every10);
  float inside = step(up, -0.145)*(1.0 - aside);
  float repeat = abs(fract(vPattern.x*18.0) - 0.5)*2.0;
  float etched = line(crease(vec3(vOwn.z*9.0, 1.3, repeat*4.0 - 1.0)), 0.02)*inside;
  f.open -= 0.8*etched;
  f.glow += etched*0.35;
  f.warmth += 0.5*(etched + mark*aside);
  return f;
}

Finish finishOf(int part){
  if (part == STRAND) return strand();
  if (part == PLATE) return plate();
  if (part == RAIL) return rail();
  if (part == BALL) return finish(0.80, 0.12, 0.08);
  if (part == CABLE) return finish(0.45, 0.38, 0.14);
  return steel();
}

void main(){
  vec3 n = normalize(vNormal.xyz), toEye = uEye.xyz - vPlace;
  float depth = length(toEye);
  vec3 v = toEye/depth;
  if (vPart == LAMP){
    float bright = glowAt(vPattern.x)*(0.55 + 0.9*sq(max(dot(n, v), 0.0)));
    fragColor = vec4(light(bright*0.95*faded(depth), 0.8), 0.0, 0.0);
    return;
  }

  Finish f = finishOf(vPart);
  vec3 run = normalize(vAxis);
  n = normalize(n + run*f.slope.x + cross(n, run)*f.slope.y);
  float open = vNormal.w*f.open;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  float shine = mix(f.shine, 1.0, rim);

  // The lamp, with shadows.
  float key = max(dot(n, uKey.xyz), 0.0);
  float lit = key > 0.0 ? softlyLitAt(vPlace + vNormal.xyz*0.012, dither(gl_FragCoord.xy)) : 0.0;
  vec2 sum = light(lit*(key*0.16 + min(highlight(n, v, uKey.xyz, f.rough), 3.5)*shine*0.8)*f.open, f.warmth*0.5);

  // The studio.
  sum += studio(reflect(-v, n), f.rough)*shine*open*0.85;

  // The knot's own light.
  vec3 toKnot = normalize(vKnotLight.xyz + n*1e-3);
  float bounce = 0.5 + 0.5*dot(n, toKnot);
  float glint = min(highlight(n, v, toKnot, max(f.rough, 0.3)), 4.0);
  sum += light(vKnotLight.w*f.open*mix(1.0, vNormal.w, 0.5)*(bounce*0.060 + glint*shine*0.17), 0.72);

  // The balls are mirrors, and run over a strip of light on the side nearest the middle.
  if (vPart == BALL){
    vec3 back = reflect(-v, n);
    float strip = smoothstep(0.55, 0.95, -dot(back, normalize(vPlace)));
    sum += light((knotSeen(vPlace, back, 5.0)*0.25 + strip*0.8)*shine, 0.72) + studio(back, 0.3)*0.6;
  }

  sum += light(f.glow, 0.75);
  fragColor = vec4(sum*faded(depth), 0.0, 0.0);
}
