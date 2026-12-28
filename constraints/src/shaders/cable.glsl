// The twelve breathing rings and, after them, the two golden spirals.
bool isRing(float cable){ return cable < RINGS; }

float ringRadius(float ring){
  return (RING_RADIUS + RING_BREATH*sin(uMotion.w + ring)) * pow(PHI, mod(ring, 3.0) - 1.0);
}

vec3 cablePoint(float cable, float along){
  if (isRing(cable)){
    float lift = 0.12*sin(uMotion.w + cable) - 0.05*mod(cable, 3.0);   // a widening ring rises
    return vec3(ringRadius(cable)*direction(along*TAU), lift);
  }
  float handed = cable > RINGS + 0.5 ? -1.0 : 1.0;
  float turns = along*SPIRAL_TURNS;
  float radius = SPIRAL_RADIUS * pow(PHI, turns - SPIRAL_TURNS);
  return vec3(radius*vec2(1.0, handed)*direction(turns*TAU), -0.22 - 0.05*handed);
}

// Thickness follows size, so a spiral looks the same at every scale.
float cableThickness(float cable, float along){
  return isRing(cable) ? 0.0052*pow(PHI, 0.5*(mod(cable, 3.0) - 1.0))
                       : 0.0085*pow(PHI, 0.6*(along - 1.0)*SPIRAL_TURNS);
}
