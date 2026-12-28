centroid in vec3 vWorld;
centroid in vec3 vNormal;
in vec3 vPart;
in float vSpill;
in float vRipple;
flat in int vFinish;
flat in float vSeed;
out vec4 fragColor;

const int METAL = 0, DARK = 1, LAMP = 2, WIRE = 3, TURNED = 4;   // must match FINISH in parts.ts

// Packets of light running along a wire, each wire with its own rhythm.
float wireGlow(){
  float direction = vSeed > 0.5 ? 1.0 : -1.0;
  float head = fract(vPart.z*0.42*direction - uTime*(0.14 + 0.2*fract(vSeed*7.31)) + vSeed*11.0);
  return 0.34 + 1.5*pow(head, 16.0) + 1.3*vRipple;
}

Surface beam(vec3 normal){
  float grain = noise(vPart * vec3(420.0, 420.0, 30.0)), wear = noise(vPart*26.0 + vSeed*40.0);
  float seams = line(vPart.z*7.2, 0.018), scale = line(vPart.z*57.6, 0.16) * step(abs(vPart.y), 0.012);
  float worn = smoothstep(0.52, 0.80, noise(vPart*vec3(90.0, 90.0, 34.0) + vSeed*17.0));
  float cavity = 1.0 - 0.7*seams - 0.35*scale;
  return Surface(normal, 0.50 - 0.14*grain + 0.22*worn, 0.60 + 0.28*wear, 0.9, cavity, 0.0);
}

// Metal turned on a lathe: the fine grooves run in circles, so highlights spread into wedges.
Surface turned(vec3 normal){
  float radius = length(vPart.xy), angle = atan(vPart.y, vPart.x);
  float grooves = noise(vec3(radius*600.0, 0.0, vSeed*30.0)) - 0.5;
  grooves *= smoothstep(1.0, 0.4, fwidth(radius)*600.0);
  vec3 outward = normalize(dFdx(radius)*dFdx(vWorld) + dFdy(radius)*dFdy(vWorld) + 1e-9);
  float marks = line(angle*60.0/TAU, 0.14) * smoothstep(0.1415, 0.1425, radius) * step(radius, 0.153);
  float majors = line(angle*12.0/TAU, 0.035) * step(0.122, radius) * step(radius, 0.153);
  return Surface(normalize(normal + 0.22*grooves*outward), 0.42, 0.74, 0.95, 1.0 - 0.65*max(marks, majors), 0.0);
}

void main(){
  vec3 normal = normalize(vNormal);
  float facing = clamp(dot(normal, normalize(cameraPosition - vWorld)), 0.0, 1.0);
  Surface s = Surface(normal, 0.2, 0.3, 0.0, 1.0, 0.0);
  if (vFinish == METAL) s = beam(normal);
  else if (vFinish == TURNED) s = turned(normal);
  else if (vFinish == DARK) s = Surface(normal, 0.16, 0.45, 0.4, 1.0, 0.0);
  else if (vFinish == LAMP){                             // brightest face on, like a ribbed lens
    float ribs = 0.75 + 0.25*sin(length(vPart.xy)*900.0);
    s.glow = (0.46 + 0.15*sin(uTime*(0.7 + vSeed) + vSeed*TAU) + 1.2*vRipple) * ribs * (0.25 + 0.75*facing*facing);
  } else {                                               // far wires are thinner than a pixel, so make up for it
    s.glow = wireGlow() * (0.2 + 0.8*facing) * (1.0 + 0.16*max(distance(cameraPosition, vWorld) - 4.0, 0.0));
  }
  vec2 light = shade(s, vWorld);
  if (vFinish == METAL) light.x += vSpill * wireGlow() * s.albedo * s.cavity * 0.9;
  fragColor = vec4(light, 0.0, 1.0);
}
