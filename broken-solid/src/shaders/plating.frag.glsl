// Draws one repeating tile of armour plating. Runs once at start-up, into textures.
// The tile is cut into ever smaller rectangles; each one becomes a different kind of panel.
in vec2 vUv;
out vec4 fragColor;
uniform float uTexel;

const float RELIEF_SLOPE = 0.012;   // must match RELIEF_DEPTH in shard.frag.glsl

struct Panel { vec2 low; vec2 high; float id; };

Panel panelAt(vec2 p){
  vec2 low = floor(p*3.0)/3.0, high = low + 1.0/3.0;
  float id = hash21(low*91.0 + 3.7);
  for (int i = 0; i < 6; i++){
    vec2 size = high - low;
    if (max(size.x, size.y) < 0.035 || (i > 1 && hash21(vec2(id*713.0, 5.0)) < 0.24)) break;
    float cut = mix(0.28, 0.72, hash21(vec2(id*377.0, 9.0)));
    bool vertical = size.x > size.y*mix(0.7, 1.4, hash21(vec2(id*191.0, 2.0)));
    float at = vertical ? low.x + size.x*cut : low.y + size.y*cut;
    bool upper = (vertical ? p.x : p.y) > at;
    if (vertical){ if (upper) low.x = at; else high.x = at; }
    else { if (upper) low.y = at; else high.y = at; }
    id = hash21(vec2(id*523.0, upper ? 17.0 : 29.0));
  }
  return Panel(low, high, id);
}

float ramp(float edge, float softness, float x){ return smoothstep(edge - softness, edge + softness, x); }

struct Plating { float height; float glow; float albedo; float gloss; };

Plating platingAt(vec2 p){
  p = fract(p);
  Panel panel = panelAt(p);
  vec2 size = panel.high - panel.low, q = p - panel.low, fromSide = min(q, size - q);
  float border = min(fromSide.x, fromSide.y);
  float kind = hash21(vec2(panel.id*947.0, 13.0)), level = hash21(vec2(panel.id*101.0, 41.0));
  bool wide = size.x > size.y;
  vec2 along = wide ? q : q.yx, extent = wide ? size : size.yx;

  float top = 0.62 + 0.38*level;
  float inner = ramp(0.0085, 0.0010, border);            // the area inside the panel's frame
  Plating s = Plating(top, 0.0, 0.42 + 0.42*hash21(vec2(panel.id*61.0, 8.0)), 0.35 + 0.35*level);

  if (kind < 0.26){                                      // plain, with an engraved line and rivets
    float engraved = 1.0 - ramp(0.0011, 0.0006, abs(border - 0.0105));
    s.height -= 0.16*engraved;
    float rivet = 1.0 - ramp(0.0026, 0.0007, length(fromSide - 0.0058));
    s.height += 0.16*rivet;
    s.gloss += 0.25*rivet;
  } else if (kind < 0.42){                               // louvres
    float slat = fract(along.x*105.0);
    s.height -= inner*0.55*slat*step(0.02, extent.y);
    s.albedo *= 1.0 - 0.45*inner*slat;
  } else if (kind < 0.55){                               // perforated sheet, staggered holes
    vec2 cell = q*95.0;
    cell.x += 0.5*mod(floor(cell.y), 2.0);
    float hole = inner*(1.0 - ramp(0.30, 0.05, length(fract(cell) - 0.5)));
    s.height -= 0.55*hole;
    s.albedo *= 1.0 - 0.65*hole;
  } else if (kind < 0.71){                               // circuit board
    vec2 cell = q*130.0, id = floor(cell);
    vec2 f = abs(fract(cell) - 0.5);
    float pick = hash21(id + panel.id*77.0), run = hash21(vec2(wide ? id.y : id.x, panel.id*50.0));
    float trace = 1.0 - ramp(0.13, 0.05, wide ? f.y : f.x);
    trace *= step(0.45, run);
    float pad = (1.0 - ramp(0.30, 0.05, max(f.x, f.y))) * step(0.90, pick);
    s.height -= 0.34*inner - 0.12*inner*max(trace, pad);
    s.albedo *= 1.0 - 0.45*inner*(1.0 - max(trace, pad));
    s.glow = inner*(0.38*trace*step(0.78, run) + 0.9*pad*step(0.96, pick));
  } else if (kind < 0.86){                               // stacked blocks
    vec2 cell = q*vec2(62.0, 48.0), id = floor(cell), f = min(fract(cell), 1.0 - fract(cell));
    float block = hash21(id + panel.id*31.0);
    float shape = ramp(0.10, 0.05, min(f.x, f.y));
    s.height -= inner*(0.42 - 0.40*block*shape);
    s.albedo *= mix(1.0, 0.6 + 0.6*block, inner*shape);
  } else if (kind < 0.94){                               // rounded ribs
    float rib = abs(sin(along.y*55.0*TAU*0.5));
    s.height -= inner*0.34*(1.0 - sqrt(rib));
    s.gloss += 0.15*inner;
  } else {                                               // recess with a row of lamps
    vec2 cell = vec2(along.x*70.0, (along.y - extent.y*0.5)*70.0);
    float bulb = 1.0 - ramp(0.26, 0.05, length(vec2(fract(cell.x) - 0.5, cell.y)));
    s.height -= inner*(0.40 - 0.18*bulb);
    s.albedo *= 1.0 - 0.6*inner;
    s.glow = inner*bulb;
  }

  s.height = mix(0.0, s.height, ramp(0.0020, 0.0011, border));   // gap between panels
  s.albedo *= 0.45 + 0.55*ramp(0.0026, 0.0014, border);
  float worn = noise(p*24.0)*0.6 + noise(p*96.0)*0.4;            // smears and wear
  s.gloss = clamp(s.gloss + 0.35*(worn - 0.5), 0.05, 0.95);
  s.albedo *= 0.84 + 0.32*worn;
  return s;
}

void main(){
  Plating s = platingAt(vUv);
#ifdef BAKE_FINISH
  fragColor = vec4(s.albedo, s.gloss, 0.0, 1.0);
#else
  vec2 e = vec2(uTexel, 0.0);
  vec2 slope = vec2(platingAt(vUv + e.xy).height - platingAt(vUv - e.xy).height,
                    platingAt(vUv + e.yx).height - platingAt(vUv - e.yx).height) * RELIEF_SLOPE / (2.0*uTexel);
  vec3 n = normalize(vec3(-slope, 1.0));
  fragColor = vec4(n.xy*0.5 + 0.5, s.height, s.glow);
#endif
}
