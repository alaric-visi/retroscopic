// Fine hairs of light streaming off the rim of the core.
out vec2 vLight;
void main(){
  float hair = float(gl_InstanceID);
  float along = float(gl_VertexID >> 1) / (RIBBON_ROWS - 1.0);
  float side = float(gl_VertexID & 1)*2.0 - 1.0;
  float seed = hash11(hair + 3.0);
  float flare = 0.5 + 0.5*sin(uTime*0.7 + seed*40.0);
  float angle = hair*GOLDEN_ANGLE + uTime*0.06
              + along*(0.35*(mod(hair, 2.0)*2.0 - 1.0) + 0.10*sin(uTime*0.9 + along*5.0 + seed*TAU));
  float radius = CORE_RADIUS*0.9 + along*mix(0.10, 0.34, seed*flare);
  vec2 out2 = direction(angle);
  vec2 p = radius*out2 + vec2(-out2.y, out2.x)*side*0.0018*(1.0 - along);
  float fade = (1.0 - along)*(1.0 - along);
  vLight = vec2(0.55, 0.28) * fade * (0.4 + 0.6*flare);
  gl_Position = uViewProj * vec4(p, 0.05*(seed - 0.5), 1.0);
}
