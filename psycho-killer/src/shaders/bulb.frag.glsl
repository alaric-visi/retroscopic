// Glass with a caged filament inside: the far wall and the core are found by bending the view through the ball.
in vec3 vPosition;
in vec3 vNormal;
flat in vec3 vBulb;
out vec4 fragColor;

void main(){
  vec3 view = normalize(uEye.xyz - vPosition);
  vec3 normal = normalize(vNormal);
  float facing = max(dot(normal, view), 0.0);
  vec3 inward = refract(-view, normal, 0.72);
  vec3 farWall = normal - 2.0*dot(normal, inward)*inward;
  float fromCore = length(cross(normal, inward));

  float spin = uTime*0.6 + vBulb.z*TAU;
  vec3 cage = vec3(farWall.x*cos(spin) - farWall.z*sin(spin), farWall.y, farWall.x*sin(spin) + farWall.z*cos(spin));
  float bars = max(rule(atan(cage.z, cage.x)/TAU*8.0, 1.3), rule(cage.y*2.5 + 0.5, 1.3));

  float power = 0.45 + 0.55*min(abs(vBulb.x), 1.4);
  float core = exp(-fromCore*fromCore*16.0)*(0.85 + 0.15*sin(uTime*7.0 + vBulb.z*40.0));
  float haze = exp(-fromCore*fromCore*3.0);
  float rim = pow(1.0 - facing, 2.5);
  float shine = pow(max(dot(normal, normalize(vec3(-0.4, 0.6, 0.65) + view)), 0.0), 90.0);
  float window = smoothstep(0.10, 0.03, abs(reflect(-view, normal).y - 0.45))*0.25;

  float hot = vBulb.y;
  float light = power*(1.5*core + (0.34 + 0.22*hot)*haze + 0.20*bars) + 0.55*rim + shine + window;
  float heat = hot*power*(1.3*core + 0.40*haze + 0.15*bars + 0.22*rim) + 0.45*core*power + shine*0.8;
  float flash = shock(vPosition.xy);
  float depth = mix(0.35, 1.0, smoothstep(-220.0, 10.0, vPosition.z));
  fragColor = vec4(light*(1.0 + flash)*depth, (heat + flash*0.4)*depth, 0.0, 1.0);
}
