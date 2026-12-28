uniform vec4 uLamp;                // a light wandering near the middle: place and brightness

const vec3 KEY = vec3(0.37, 0.74, 0.56);

float lightOn(vec3 normal, vec3 p){
  vec3 to = uLamp.xyz - p;
  float d2 = dot(to, to);
  float lamp = uLamp.w * max(dot(normal, to)/sqrt(d2 + 1.0)*0.7 + 0.3, 0.0) * 26000.0/(d2 + 26000.0);
  return 0.34*max(dot(normal, KEY), 0.0) + 0.62*lamp;
}

// Soft, wet tissue: brightest where it is seen edge-on.
float rimLight(float facing){ return pow(1.0 - clamp(facing, 0.0, 1.0), 2.6); }

float shine(vec3 normal, vec3 toEye){ return pow(max(dot(normal, normalize(toEye + KEY)), 0.0), 48.0); }
