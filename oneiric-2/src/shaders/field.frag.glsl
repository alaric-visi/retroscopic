// The block of distances: how far each place is from the sculpture, and which place on the knot it is nearest to.
vec4 valueAt(vec3 place){ return vec4(bareDistance(place), 0.0, 0.0); }
