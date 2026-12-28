// Every solid part: lit by the glowing core and one lamp, darker the deeper it sits.
in vec3 vPosition;
in vec3 vNormal;
in vec2 vSurface;      // these three are described in solid.glsl
in vec2 vLight;
in float vPulse;
out vec4 fragColor;

const vec3 LAMP = normalize(vec3(-0.45, -0.65, 0.75));

// 1 in the grooves between ribs. Fades to its average before it gets too fine to draw.
float groove(float x){
  float width = fwidth(x);
  float line = smoothstep(0.22, 0.42, abs(fract(x) - 0.5));
  return mix(line, 0.4, smoothstep(0.35, 0.8, width));
}

void main(){
  vec3 view = normalize(uEye.xyz - vPosition);
  vec3 normal = normalize(vNormal);
  if (dot(normal, view) < 0.0) normal = -normal;

  float fromCore = length(vPosition);
  float core = max(dot(normal, -vPosition/max(fromCore, 1e-3)), 0.0) * 1.5 / (1.0 + 0.45*fromCore*fromCore);
  float lamp = max(dot(normal, LAMP), 0.0);
  float shine = pow(max(dot(normal, normalize(LAMP + view)), 0.0), 48.0);
  float edge = pow(1.0 - max(dot(normal, view), 0.0), 3.0);
  float depth = mix(0.16, 1.0, smoothstep(-0.55, 0.38, vPosition.z));

  float ribbed = vSurface.x == 0.0 ? 1.0 : 1.0 - 0.45*groove(vSurface.x + abs(vSurface.y)*0.9);
  float fromPulse = (fract(vPulse) - 0.5) * 13.0;
  float glow = vLight.y + (vPulse == 0.0 ? 0.0 : 0.85*exp(-fromPulse*fromPulse));

  float signal = vLight.x*(0.06 + 0.42*lamp + 0.42*core + 0.22*edge)*ribbed + 0.55*shine;
  fragColor = vec4((signal + glow*0.8)*depth, glow*depth, 0.0, 1.0);
}
