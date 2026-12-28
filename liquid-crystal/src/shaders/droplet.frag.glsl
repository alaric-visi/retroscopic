// A liquid-crystal droplet: a small lens whose molecules point outwards from its middle, which is
// why crossed polarisers show a dark cross and rings in it.
in vec2 vOn;
flat in float vRadius;
flat in vec2 vCentre;
flat in float vTurn;
out vec4 fragColor;
uniform sampler2D uPicture;

void main(){
  float r = length(vOn);
  float soft = 1.5*uView.z/uSceneSize.y/vRadius;
  float cover = smoothstep(1.0 + soft, 1.0 - soft, r);
  float halo = smoothstep(1.25, 0.9, r)*0.45; // the shadow it casts
  if (halo + cover < 0.004) discard;

  float dome = sqrt(max(1.0 - r*r, 0.0));
  vec3 normal = vec3(vOn, dome);
  vec2 seen = vCentre - vOn*vRadius*(0.9 + 1.6*r*r); // a ball lens shows what is behind it upside down
  vec2 behind = unsqueeze(texture(uPicture, screenAt(seen, uView)).rg);

  float angle = atan(vOn.y, vOn.x) + vTurn*(1.0 - r)*0.35;
  float maltese = brush(vec2(cos(2.0*angle), sin(2.0*angle)));
  float rings = 0.5 + 0.5*cos(TAU*dome*vRadius*110.0);
  float rim = pow(1.0 - dome, 3.0);
  vec3 toLamp = lamp();
  float glint = pow(max(dot(normal, normalize(toLamp + vec3(0, 0, 1))), 0.0), 180.0);
  float bounce = pow(max(dot(normal, normalize(vec3(-toLamp.xy, 0.5))), 0.0), 6.0)*0.35;

  float light = behind.r*0.45 + maltese*(0.12 + 0.55*rings)*smoothstep(0.0, 0.25, r) + bounce*0.6;
  light = light*(1.0 - 0.75*smoothstep(0.80, 0.97, r)) + rim*0.35;
  float heat = glint*1.6 + behind.g*0.4;
  fragColor = vec4(vec2(light + heat*0.5, heat)*cover, 0.0, max(cover, halo));
}
