in vec3 vPos;
in vec3 vLocal;
in vec3 vNormal;
in vec3 vPart;
flat in vec2 vChargeSeed;
out vec4 fragColor;

float corner(vec3 cell){ return hash21(cell.xy + cell.z*37.0); }

// Smooth noise: its slope in xyz and its height, 0 to 1, in w.
vec4 grain(vec3 p){
  vec3 i = floor(p), f = fract(p), u = f*f*(3.0 - 2.0*f), du = 6.0*f*(1.0 - f);
  vec2 o = vec2(1.0, 0.0);
  float a = corner(i), b = corner(i + o.xyy), c = corner(i + o.yxy), d = corner(i + o.xxy);
  float e = corner(i + o.yyx), g = corner(i + o.xyx), h = corner(i + o.yxx), k = corner(i + o.xxx);
  float kx = b - a, ky = c - a, kz = e - a, xy = a - b - c + d, yz = a - c - e + h, zx = a - b - e + g, xyz = -a + b + c - d + e - g - h + k;
  return vec4(du*vec3(kx + xy*u.y + zx*u.z + xyz*u.y*u.z, ky + yz*u.z + xy*u.x + xyz*u.z*u.x, kz + zx*u.x + yz*u.y + xyz*u.x*u.y),
    a + kx*u.x + ky*u.y + kz*u.z + xy*u.x*u.y + yz*u.y*u.z + zx*u.z*u.x + xyz*u.x*u.y*u.z);
}

void main(){
  float along = vPart.x, body = vPart.y, charge = vChargeSeed.x;
  vec3 toEye = normalize(uEye - vPos), normal = normalize(vNormal);

  // Folds and pores in the membrane, each only where it is big enough to see.
  float mottle = 0.5, pixels = uPixelsPerUnit/distance(uEye, vPos);
  if (body > 0.5 && pixels > 1.5){
    vec4 folds = (grain(vLocal*0.9) - vec4(0, 0, 0, 0.5))*smoothstep(1.5, 4.0, pixels);
    vec4 pores = (grain(vLocal*2.7) - vec4(0, 0, 0, 0.5))*smoothstep(5.0, 12.0, pixels);
    mottle += folds.w*0.7 + pores.w*0.45;
    normal = normalize(normal - folds.xyz*0.55 - pores.xyz*0.35);
  }
  float facing = max(dot(normal, toEye), 0.0);

  float signal = 0.03 + (0.16*facing + 0.62*lightOn(normal, vPos))*(0.55 + 0.9*mottle) + 0.42*rimLight(facing) + 0.35*shine(normal, toEye);
  float nucleus = body*pow(facing, 5.0)*(0.7 + 0.6*mottle);
  float glow = nucleus*(0.30 + 1.0*charge*charge) + body*(0.08 + 0.35*mottle)*charge*charge;
  glow += (1.0 - body)*firing(along, charge)*(0.45 + 0.6*facing);
  float fade = distanceFade(vPos)*vPart.z;
  fragColor = vec4((signal*mix(1.0, 0.8, along*(1.0 - body)) + glow)*fade, glow*fade, 0.0, 1.0);
}
