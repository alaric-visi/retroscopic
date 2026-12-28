// A flat graduated band just inside each ring.
out vec2 vBand;                          // turns around the ring, and 0 (outer) to 1 (inner) across
flat out float vRing;
void main(){
  float ring = float(gl_InstanceID);
  float along = float(gl_VertexID >> 1) / DIAL_STEPS;
  float across = float(gl_VertexID & 1);
  vec3 p = cablePoint(ring, along);
  p.xy *= 1.0 - across*0.055;
  vBand = vec2(along, across);
  vRing = ring;
  gl_Position = uViewProj * vec4(p, 1.0);
}
