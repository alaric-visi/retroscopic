// Turned metal, lit by one lamp, a studio of soft lights that it reflects, and the glowing hubs.
in vec3 vPosition;
in vec3 vNormal;
in vec2 vRibs;
in vec2 vLight;
out vec4 fragColor;

const vec3 LAMP = normalize(vec3(-0.45, 0.65, 0.62));

// 1 on the ribs, less in the grooves between them. Fades to its average before it gets too fine to draw.
float engraved(float count){
  if (count == 0.0) return 1.0;
  float groove = smoothstep(0.18, 0.40, abs(fract(count) - 0.5));
  return 1.0 - 0.55*mix(groove, 0.42, smoothstep(0.35, 0.8, fwidth(count)));
}

float studio(vec3 way){
  float window = smoothstep(0.09, 0.03, abs(way.y - 0.42)) + 0.7*smoothstep(0.07, 0.02, abs(way.x + 0.55));
  return 0.10 + 0.30*smoothstep(-0.2, 0.9, way.y) + window;
}

float hubLight(vec3 normal){
  float sum = 0.0;
  for (int i = 0; i < WORDS; i++){
    vec3 to = uWordPlace[i].xyz + vec3(0.0, 0.0, 22.0) - vPosition;
    float away = length(to)/(uWordPlace[i].w*60.0);
    sum += uWordUp[i].w*max(dot(normal, normalize(to)), 0.0)/(1.0 + away*away);
  }
  return sum;
}

void main(){
  vec3 view = normalize(uEye.xyz - vPosition);
  vec3 normal = normalize(vNormal);
  if (dot(normal, view) < 0.0) normal = -normal;

  float facing = dot(normal, view);
  float lamp = max(dot(normal, LAMP), 0.0);
  float shine = pow(max(dot(normal, normalize(LAMP + view)), 0.0), 60.0);
  float mirror = studio(reflect(-view, normal))*mix(0.35, 1.0, pow(1.0 - facing, 3.0));
  float metal = (0.05 + 0.42*lamp + 0.75*mirror + 0.85*hubLight(normal))*engraved(vRibs.x)*engraved(vRibs.y) + 0.7*shine;

  float depth = mix(0.25, 1.0, smoothstep(-220.0, 30.0, vPosition.z));
  float flash = shock(vPosition.xy);
  float glow = vLight.y + 0.5*flash;
  fragColor = vec4((metal*vLight.x*(1.0 + flash) + glow)*depth, glow*0.55*depth, 0.0, 1.0);
}
