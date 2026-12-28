// Runs once. Each pixel becomes one star: at a chosen distance it tries many places, keeps
// the one with the most matter, then climbs to the middle of the thread it found.
out vec4 fragColor;

void main(){
  uvec2 pixel = uvec2(gl_FragCoord.xy);
  float distance = mix(1.0, 13.0, pow(random4(uvec4(pixel, 0u, 3u)).x, 0.8));
  vec3 best = vec3(1.0);
  float most = -1.0;
  for (uint i = 0u; i < 40u; i++){
    vec4 random = random4(uvec4(pixel, i, 7u));
    vec3 place = i < 20u
      ? onSphere(random.xy)*distance
      : best + (random.xyz - 0.5)*0.4*exp2(-float(i - 20u)*0.25);
    float matter = swirls(place);
    if (matter > most){ most = matter; best = place; }
  }
  fragColor = vec4(best, most);
}
