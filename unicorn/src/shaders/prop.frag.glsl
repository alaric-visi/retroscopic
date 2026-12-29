in vec3 vAt;
in vec3 vNormal;
in vec3 vLocal;
in vec2 vFinish;              // tone, how much light shines through
out vec4 fragColor;
void main(){
  vec3 toEye = cameraPosition - vAt, eye = normalize(toEye), n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  float solid = step(vFinish.y, 0.01), wear = texture(uNoise, vLocal.xz*0.45 + vLocal.y*0.31).r, pits = texture(uNoise, vLocal.xy*1.3 + vLocal.z).r;
  n = normalize(n + solid*(vec3(wear, pits, texture(uNoise, vLocal.zy*1.1).r) - 0.5)*0.9);
  float tone = vFinish.x*(0.70 + 0.6*mix(0.5, wear*0.6 + pits*0.4, solid));
  float low = smoothstep(0.35, 0.0, vAt.y - duneHeight(vAt.x, vAt.z + uScroll))*solid;      // damp and shaded near the sand
  float shadow = sunlight(vAt + n*0.02, 0.002);
  float light = tone*(1.0 - 0.45*low)*(max(dot(n, uSun), 0.0)*shadow*SUNLIGHT*1.6 + ambient(n)*(1.0 - 0.4*low));
  light += vFinish.y*tone*max(dot(-n, uSun), 0.0)*1.9 + vFinish.y*0.10*pow(max(dot(-eye, uSun), 0.0), 4.0);
  light += solid*fresnel(dot(n, eye), 0.02)*skyLight(reflect(-eye, n), 5.0)*0.25*(1.0 + 1.5*low);
  fragColor = vec4(haze(light, -toEye, 0.0095), 0.0, 0.0, 1.0);
}
