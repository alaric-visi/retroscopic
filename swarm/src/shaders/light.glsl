// How a firefly looks: everything here is one number, brightness, since the scope is one colour.
struct Skin {
  float shade;     // how much light it scatters
  float shine;     // how much it mirrors
  float rough;
};

// One lamp: soft light, then the highlight (GGX).
float lit(Skin skin, vec3 n, vec3 v, vec3 l){
  float nl = max(dot(n, l), 0.0);
  if (nl <= 0.0) return 0.0;
  vec3 h = normalize(l + v);
  float a2 = sq(sq(skin.rough));
  float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 0.05), vh = max(dot(v, h), 0.0);
  float spread = a2/(3.14159*sq(sq(nh)*(a2 - 1.0) + 1.0));
  float mirror = skin.shine + (1.0 - skin.shine)*pow(max(1.0 - vh, 0.0), 5.0);
  float shadowing = 0.25/mix(nl*nv, 1.0, sq(skin.rough + 1.0)*0.125);
  return nl*(skin.shade + min(spread*mirror*shadowing, 1.2));   // or grazing edges glitter
}

// The same without the costly highlight, for lamps that only fill in shadows.
float softlyLit(Skin skin, vec3 n, vec3 v, vec3 l){
  return max(dot(n, l), 0.0)*skin.shade + skin.shine*0.5*pow(max(dot(n, normalize(l + v)), 0.0), 20.0);
}

// The scope turns itself down for what is right in front of it, which would otherwise burn out to white.
float turnedDown(vec3 at){ return mix(0.15, 1.0, smoothstep(0.0, sq(26.0), dot(at, at))); }

// The original's four lamps: one in the middle, one below, one above, and a little from all round.
float lamps(Skin skin, vec3 p, vec3 n, vec3 v, float reach){
  return lit(skin, n, v, normalize(-p))*reach*9.0
       + softlyLit(skin, n, v, normalize(vec3(0.0, -100.0, -100.0) - p))*0.30
       + softlyLit(skin, n, v, normalize(vec3(0.0, 100.0, 100.0) - p))*0.45
       + skin.shade*0.02*(1.2 + n.y);
}

// A night scope carries a faint lamp of its own, just above the eye. It only reaches what is close.
float scopeLamp(Skin skin, vec3 at, vec3 n, vec3 v){
  float reach = 2.2/(1.0 + dot(at, at)/sq(24.0))*turnedDown(at);
  if (reach < 0.04) return 0.0;
  vec3 to = uUp.xyz/length(uUp.xyz)*4.0 + uRight.xyz/length(uRight.xyz)*3.0 - at;
  return lit(skin, n, v, normalize(to))*reach;
}

// Light from every lantern nearby, which mostly comes from one side.
float neighbours(Skin skin, vec3 n, vec3 v, vec4 light){
  float focus = length(light.xyz);
  vec3 from = light.xyz/max(focus, 1e-3);
  float soft = mix(1.0, max(dot(n, from)*0.75 + 0.25, 0.0)*2.0, focus);
  float glint = pow(max(dot(reflect(-v, n), from), 0.0), 12.0)*focus*skin.shine*2.5;
  return light.w*(soft*skin.shade + glint)*1.6;
}
