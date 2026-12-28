// A floating droplet.
out vec2 vOn;               // position on the droplet, 1 at its rim
flat out float vRadius;
flat out vec2 vCentre;
flat out float vTurn;

void main(){
  vec3 random = hash3(float(gl_InstanceID) + 500.0), other = hash3(float(gl_InstanceID) + 900.0);
  vRadius = mix(0.010, 0.062, pow(random.z, 3.0));
  vec2 span = windowSize(uView) + 0.16;
  vec2 wander = vec2(sin(uTime*0.05*(0.5 + other.x) + other.y*TAU), cos(uTime*0.04*(0.5 + other.y) + other.z*TAU))*0.10;
  vec2 home = random.xy*span + wander + vec2(0.0, uTime*0.004*(0.5 + other.z));
  vCentre = uView.xy + (fract((home - uView.xy)/span) - 0.5)*span;
  vTurn = other.x*TAU + uTime*0.1*(other.y - 0.5);

  vOn = (vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.0 - 1.0)*1.25;
  gl_Position = vec4(screenAt(vCentre + vOn*vRadius, uView)*2.0 - 1.0, 0.0, 1.0);
}
