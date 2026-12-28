// Sparks: spiralling down into the inward vortices, flung out of the outward ones.
out float vBright;
void main(){
  float id = float(gl_VertexID);
  float site = mod(id, SITES);
  float sense = hash11(id + 0.7) < 0.5 ? -1.0 : 1.0;
  float life = fract(hash11(id + 11.3) + uTime*mix(0.05, 0.13, hash11(id + 5.1)));
  float reach = mix(0.9, 1.9, hash11(id + 23.9));
  float along = reach * (sense < 0.0 ? 1.0 - life : life);

  Vortex v = findVortex(site, sense, 0.0, vec2(0.0));
  float angle = hash11(id + 31.7)*TAU + sense*(uTime*0.25 + along*PHI*2.0);
  float height = funnelHeight(v, min(along, 1.0)) + 0.10*(hash11(id + 41.1) - 0.3);
  vec4 clip = uViewProj * vec4(v.centre + vec3(v.radius*along*direction(angle), height), 1.0);

  float size = mix(0.0035, 0.0085, pow(hash11(id + 53.3), 3.0));
  vBright = sin(life*TAU*0.5) * mix(0.35, 1.0, hash11(id + 61.9));
  gl_Position = clip;
  gl_PointSize = max(2.0*size*uScreen.x/clip.w, 1.5);
}
