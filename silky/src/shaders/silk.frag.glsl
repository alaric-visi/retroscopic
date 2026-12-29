// Damask silk: one weave whose figure shows only because its threads lie the other way, with raised
// embroidery and a pearl at each point of the original grid.
in vec3 vPlace;
in vec3 vAcross;
in vec3 vUp;
in vec2 vUv;
in float vHollow;
out vec4 fragColor;

const float THREADS = 420.0;       // across the whole cloth

float band(float distance_, float halfWidth, float px){ return smoothstep(halfWidth + px, halfWidth - px, abs(distance_)); }

// The woven figure: 1 inside a petal, leaf or stripe. `cell` counts pearls, `px` is a pixel in the same units.
float figure(vec2 cell, float px){
  vec2 q = fract(cell) - 0.5;                 // from the middle of four pearls
  float r = length(q), a = atan(q.y, q.x);
  float petals = r - 0.40*(0.55 + 0.45*abs(cos(a*4.0)));
  float eye = 0.09 - r;
  float flower = max(petals, eye);
  vec2 p = abs(fract(cell + 0.5) - 0.5);      // from the nearest pearl
  float leaf = length(vec2(min(p.x, p.y)*3.2, max(p.x, p.y) - 0.34)) - 0.13;
  float shape = min(flower, leaf);
  float outline = band(r - 0.46, 0.012, px);
  return max(smoothstep(px, -px, shape), outline);
}

// Raised cord: a ring round every pearl, and strands that weave between the rings. x = height, y = along it.
vec2 cord(vec2 cell){
  vec2 p = fract(cell + 0.5) - 0.5;
  float ring = length(p) - 0.27;
  float along = atan(p.y, p.x)*0.27;
  vec2 diagonal = vec2(cell.x + cell.y, cell.x - cell.y);
  vec2 wave = 0.10*sin(diagonal.yx*TAU*0.5 + vec2(0.0, 1.57));
  vec2 vine = abs(fract(diagonal + wave + 0.5) - 0.5)*0.7071;
  float best = abs(ring);
  if (length(p) > 0.27){
    if (vine.x < best){ best = vine.x; along = diagonal.y*0.7071; }
    if (vine.y < best){ best = vine.y; along = diagonal.x*0.7071; }
  }
  return vec2(sqrt(max(0.0, 1.0 - sq(best/0.027))), along);
}

// Tilts a normal by the slope of `height` across the screen.
vec3 raised(vec3 normal, float height){
  vec3 dx = dFdx(vPlace), dy = dFdy(vPlace);
  vec3 a = cross(dy, normal), b = cross(normal, dx);
  float area = dot(dx, a);
  return normalize(abs(area)*normal - sign(area)*(dFdx(height)*a + dFdy(height)*b));
}

// Light glancing off threads: tight across them, long and soft along them.
float sheen(vec3 normal, vec3 along, vec3 view, vec3 light, float tight, float loose){
  float facing = dot(normal, light);
  vec3 halfway = normalize(view + light);
  vec3 side = cross(normal, along);
  float n = max(dot(normal, halfway), 0.05);
  float spread = sq(dot(halfway, along)/tight) + sq(dot(halfway, side)/loose);
  return exp(-spread/(n*n))*smoothstep(-0.15, 0.5, facing);
}

void main(){
  vec3 view = normalize(uEye.xyz - vPlace);
  vec3 normal = normalize(cross(vAcross, vUp));
  float side = dot(normal, view) < 0.0 ? -1.0 : 1.0;
  normal *= side;

  float d = fromMiddle(vUv);
  float pulse = pulseAt(d);
  vec2 cell = pearlCell(vUv);
  float px = length(fwidth(cell))*0.6;
  bool border = any(lessThan(cell, vec2(-0.42))) || any(greaterThan(cell, vec2(float(PEARLS) - 0.58)));

  // Relief: creases where the cloth is squeezed, then cord, then hem.
  float squeeze = clamp(1.06 - length(vAcross)/REST, 0.0, 0.5) + clamp(1.06 - length(vUp)/REST, 0.0, 0.5);
  float crease = (noise(vUv*vec2(46.0, 40.0) + 3.0*noise(vUv*14.0)) - 0.5)*(0.8 + 7.0*squeeze);
  vec2 stitched = border ? vec2(0.0) : cord(cell);
  vec2 hem = min(vUv, 1.0 - vUv);
  float fold = min(hem.x, hem.y);
  float hemStitch = band(fold - 0.024, 0.0022, 0.0008)*step(0.35, fract((hem.x < hem.y ? vUv.y : vUv.x)*110.0));
  float relief = crease + 1.8*stitched.x + 2.0*smoothstep(0.0, 0.012, fold)*smoothstep(0.022, 0.014, fold) + 1.2*hemStitch;
  normal = raised(normal, relief*side);

  // Weave. In the figure the threads on top run across, in the ground they run up. The back is the reverse.
  float woven = border ? band(fract(fold*60.0) - 0.5, 0.22, 0.1) : figure(cell, px);
  if (side < 0.0) woven = 1.0 - woven;
  vec3 across = normalize(vAcross - normal*dot(vAcross, normal));
  vec3 up = normalize(vUp - normal*dot(vUp, normal));
  vec2 thread = vUv*THREADS;
  float fine = 1.0 - smoothstep(0.25, 0.6, max(fwidth(thread.x), fwidth(thread.y)));
  float strand = woven > 0.5 ? thread.y + 0.25*floor(thread.x/5.0) : thread.x + 0.25*floor(thread.y/5.0);
  float ply = 1.0 - 0.42*fine*sq(2.0*fract(strand) - 1.0);
  float slub = 0.90 + 0.20*hash11(floor(strand)*1.7 + woven*91.0);     // no two threads are quite alike

  vec3 along = normalize(mix(up, across, woven));
  float lit = lampLight(vPlace, normal);
  float open = clamp(0.80 - 1.6*vHollow*side, 0.25, 1.15);              // folds hold less light at the bottom
  vec3 fill = normalize(vec3(0.35, -0.45, 0.8));
  float gloss = sheen(normal, along, view, LAMP, 0.62, 0.17)*mix(0.12, 1.0, lit)
    + 0.80*sheen(normal, along, view, RIM, 0.65, 0.22)
    + 0.34*sheen(normal, along, view, fill, 0.75, 0.26);
  float edgeOn = pow(1.0 - abs(dot(normal, view)), 3.0);
  float soft = 0.06 + 0.26*max(dot(normal, LAMP), 0.0)*lit + 0.16*edgeOn;
  float silk = (soft*mix(0.7, 1.25, woven) + 1.15*gloss*slub)*ply*open;

  // Light from the pearls soaks into the cloth round them.
  float glow = exp(-sq(d/0.42));
  float near = exp(-sq(length(fract(cell + 0.5) - 0.5)/0.30))*(border ? 0.0 : 1.0);
  float soak = (0.05 + near*0.55)*(0.10 + 1.15*glow + 0.6*pulse);

  // Embroidery: twisted metal thread, which carries each pulse outward.
  float twist = 0.65 + 0.35*sin(stitched.y*170.0 + stitched.x*2.0);
  float metal = stitched.x*twist*(0.18 + 1.5*sheen(normal, across, view, LAMP, 0.5, 0.45)*lit + 0.35*edgeOn);
  float carried = stitched.x*twist*(0.22*glow + 1.0*pulse);
  metal += hemStitch*0.35;

  float light = silk*(1.0 - 0.6*stitched.x) + metal + carried + soak*(0.55 + 0.45*ply)*open;
  float heat = 0.75*carried + soak*(0.85*glow + 0.35*pulse) + 0.16*sq(gloss)*lit*glow;
  fragColor = vec4(light, heat, 0.0, 1.0);
}
