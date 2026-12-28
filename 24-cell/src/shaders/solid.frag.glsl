// Struts, hubs and filaments. Writes R = phosphor signal, G = glow.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vAxis;
in vec4 vCoord;
in float vFlash;
flat in ivec2 vPart;
out vec4 fragColor;

const int CORE = 0, STRAND = 1, SLIT = 2, COLLAR = 3, FILAMENT = 4;

// Packets of energy running along a link, each link with its own rhythm.
float pulse(float t, float seed){
  float speed = 0.10 + 0.12*fract(seed*7.31);
  float head = fract(t*(seed > 0.5 ? 1.0 : -1.0) - uTime*speed + seed*11.0);
  return pow(head, 18.0) + 0.35*pow(fract(head*3.0), 26.0);
}

// Circuit-like etching: cells of the surface randomly carry a trace along or across.
float etching(vec2 uv, float seed){
  vec2 cell = floor(uv);
  float pick = hash21(cell + seed*91.0);
  float width = 0.14;
  float along = gridLine(uv.y + 0.5, width);
  float across = gridLine(uv.x + 0.5, width*0.7);
  float trace = pick < 0.55 ? along : (pick < 0.75 ? max(along, across) : 0.0);
  return mix(trace, 0.12, smoothstep(0.35, 0.9, max(fwidth(uv.x), fwidth(uv.y))));
}

// A small studio: soft overhead panel, thin strip light and dark floor, for metal to reflect.
float studio(vec3 r){
  float panel = smoothstep(0.55, 0.95, r.y);
  float strip = smoothstep(0.10, 0.0, abs(r.y - 0.18)) * smoothstep(-0.2, 0.7, sin(atan(r.z, r.x)*2.0 + uTime*0.05));
  return 0.10 + 0.12*r.y + panel*0.75 + strip*0.55;
}

void main(){
  int material = vPart.x;
  float seed = fract(float(vPart.y)*0.61803 + 0.137);
  float dist = length(uEye.xyz - vWorld);
  vec3 v = (uEye.xyz - vWorld) / dist;
  vec3 n = normalize(vNormal);
  vec3 axis = normalize(vAxis);
  vec3 around = cross(axis, n);

  float albedo = 0.42, gloss = 48.0, metal = 0.55, glow = 0.0, cavity = 1.0;
  float energy = pulse(vCoord.w, seed) * (0.35 + 0.9*uWake);

  if (material == CORE){
    float trace = etching(vec2(vCoord.x*0.55, vCoord.y*8.0), seed);
    albedo = 0.34;
    cavity = 0.60;                        // sits in the shade of the strands
    glow = trace * (0.16 + 0.30*uWake + 1.6*energy);
  } else if (material == STRAND){
    float weave = gridLine(vCoord.x*2.2 + vCoord.y*2.0, 0.28);
    albedo = 0.88 - 0.34*weave;
    metal = 0.45;
    glow = energy*0.35;
  } else if (material == SLIT){
    albedo = 0.2;
    float cells = vCoord.y*20.0;            // a ring of separate lamps
    float lamp = mix(1.0 - gridLine(cells, 0.30), 0.7, smoothstep(0.3, 0.8, fwidth(cells)));
    glow = lamp * (0.42 + 0.6*uWake + 1.2*energy);
  } else if (material == COLLAR){
    // Machined in bands: some fluted for grip, some smooth with panel seams.
    float band = floor(vCoord.x*0.9);
    float fluted = step(0.5, hash21(vec2(band, 3.0)));
    float flute = vCoord.y*24.0;
    float filtered = 1.0 - smoothstep(0.25, 0.7, fwidth(flute));
    n = normalize(n + around*sin(flute*TAU)*0.40*filtered*fluted);
    float seam = max(gridLine(vCoord.x*0.9, 0.07), gridLine(vCoord.y*6.0 + band*0.5, 0.025)*(1.0 - fluted));
    float brushed = hash21(floor(vec2(vCoord.x*40.0, 1.0))) * (1.0 - smoothstep(0.3, 0.9, fwidth(vCoord.x*40.0)));
    albedo = 0.86 - 0.60*seam - 0.12*brushed;
    gloss = 90.0;
    metal = 0.8;
  } else {
    albedo = 0.10;
    metal = 0.0;
    glow = 0.07 + 0.16*uWake + 1.3*energy;
  }

  vec3 l = normalize(uLight.xyz - vWorld);
  float diffuse = max(dot(n, l), 0.0);
  float nv = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = pow(1.0 - nv, 4.0);
  float specular = pow(max(dot(n, normalize(l + v)), 0.0), gloss) * (0.4 + gloss*0.012);
  float reflected = studio(reflect(-v, n));

  // Key light, a weak light at the eye so nothing facing us goes black, and sky.
  float lit = albedo * (0.06 + 0.07*n.y + 0.30*nv*nv + diffuse*1.05) * cavity;
  lit += reflected * mix(0.05, 0.42, metal) * (0.55 + 0.9*fresnel) * cavity;
  lit += specular * 0.80 * cavity;
  lit += fresnel * (material == FILAMENT ? 0.0 : 0.35 + 0.25*uWake);

  // Nearer in the fourth dimension reads brighter, so the 4D turn stays legible.
  lit *= 0.62 + 0.62*vCoord.z;
  // Lights the surface as well as glowing, so detail survives inside the flash.
  float flash = vFlash / (1.0 + vFlash);
  lit *= 1.0 + 2.2*flash;
  glow += flash * (0.25 + 0.55*albedo);

  float fog = fogAt(dist);
  fragColor = vec4(min(lit + glow*0.8, 4.0)*fog, min(glow, 4.0)*fog, 0.0, 1.0);
}
