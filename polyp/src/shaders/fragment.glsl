precision highp float;

uniform vec2  u_res;
uniform float u_time;
uniform vec2  u_lightDir;   // mouse-driven azimuth/elevation offsets
uniform vec2  u_mousePoke;  // eased cursor position, deforms the blob surface
uniform vec2  u_camRot;     // drag-driven camera yaw/pitch
uniform vec3  u_slimeColor;
uniform vec3  u_bubbleColor;
uniform vec3  u_rimColor;
uniform float u_oozeSpeed;
uniform float u_noiseAmt;
uniform float u_fresnelPow;
uniform float u_translucency;
uniform float u_bubbleCount;

// ---------- hash / noise ----------
float hash1(float n){ return fract(sin(n)*43758.5453123); }
vec3 hash3(float n){
  return fract(sin(vec3(n,n+1.0,n+2.0))*vec3(43758.5453123,22578.1459123,19642.3490423));
}
float noise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p);
  f = f*f*(3.0-2.0*f);
  float n = i.x + i.y*157.0 + 113.0*i.z;
  return mix(
    mix(mix(hash1(n+0.0),hash1(n+1.0),f.x), mix(hash1(n+157.0),hash1(n+158.0),f.x), f.y),
    mix(mix(hash1(n+113.0),hash1(n+114.0),f.x), mix(hash1(n+270.0),hash1(n+271.0),f.x), f.y),
    f.z);
}
float fbm(vec3 p){
  float s = 0.0, a = 0.5;
  for(int i=0;i<2;i++){ s += a*noise(p); p *= 2.02; a *= 0.5; }
  return s;
}

// ---------- sdf ----------
float sdSphere(vec3 p, float r){ return length(p) - r; }
float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0-h);
}

vec3 bubblePos(float idx){
  vec3 h = hash3(idx*17.13);
  float t = u_time*u_oozeSpeed*0.6 + h.x*40.0;
  float r = 0.55 + h.y*0.55;
  float ang = h.x*6.2831 + t*0.5;
  float y = -0.7 + 1.1*fract(h.z + t*0.07);
  float yFold = abs(fract(h.z + t*0.07)*2.0 - 1.0); // bounce 0..1..0
  return vec3(cos(ang)*r*(1.0-0.3*yFold), -0.9 + yFold*1.5, sin(ang)*r*(1.0-0.3*yFold));
}

float blobSDF(vec3 p){
  vec3 q = p;
  float n = fbm(q*1.7 + vec3(0.0, u_time*u_oozeSpeed*0.8, u_time*u_oozeSpeed*0.3));
  float d = sdSphere(p, 1.25) + (n-0.5)*u_noiseAmt;

  // subtle cursor interaction: a soft dimple that follows the eased
  // mouse position across the front of the blob, like a fingertip
  // pressing into it
  vec3 pokePos = vec3(u_mousePoke.x*1.05, 0.15 + u_mousePoke.y*0.55, 0.95);
  float pokeDist = length(p - pokePos);
  float dimple = smoothstep(0.85, 0.0, pokeDist) * 0.10;
  d += dimple;

  return d;
}

float map(vec3 p){
  float blob = blobSDF(p);
  float floorPlane = p.y + 1.45;
  return smin(blob, floorPlane, 0.55);
}

vec3 calcNormal(vec3 p){
  const vec2 e = vec2(1.0,-1.0)*0.0015;
  return normalize(
    e.xyy*map(p+e.xyy)+
    e.yyx*map(p+e.yyx)+
    e.yxy*map(p+e.yxy)+
    e.xxx*map(p+e.xxx));
}

float softShadow(vec3 ro, vec3 rd, float mint, float maxt, float k){
  float res = 1.0; float t = mint;
  for(int i=0;i<12;i++){
    if(t>=maxt) break;
    float h = map(ro+rd*t);
    if(h<0.001) return 0.0;
    res = min(res, k*h/t);
    t += clamp(h, 0.05, 0.5);
  }
  return clamp(res,0.0,1.0);
}

float calcAO(vec3 p, vec3 n){
  float occ = 0.0, sca = 1.0;
  for(int i=0;i<3;i++){
    float h = 0.02 + 0.16*float(i);
    float d = map(p + n*h);
    occ += (h-d)*sca;
    sca *= 0.7;
  }
  return clamp(1.0 - 1.6*occ, 0.0, 1.0);
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*u_res) / u_res.y;

  // camera, orbit-controlled
  float yaw = u_camRot.x;
  float pitch = clamp(u_camRot.y, -1.3, 1.1);
  float dist = 4.3;
  vec3 camPos = vec3(sin(yaw)*cos(pitch), sin(pitch), cos(yaw)*cos(pitch)) * dist;
  camPos.y += 0.3;
  vec3 camTarget = vec3(0.0, -0.3, 0.0);

  vec3 fwd = normalize(camTarget - camPos);
  vec3 right = normalize(cross(fwd, vec3(0.0,1.0,0.0)));
  vec3 up = cross(right, fwd);
  vec3 rd = normalize(fwd*1.6 + uv.x*right + uv.y*up);
  vec3 ro = camPos;

  // light position driven by mouse
  vec3 lightPos = vec3(u_lightDir.x*4.0, 1.4 + u_lightDir.y*2.2, 2.6);

  // raymarch
  float t = 0.0; bool hit = false; vec3 p;
  for(int i=0;i<64;i++){
    p = ro + rd*t;
    float d = map(p);
    if(d < 0.0015){ hit = true; break; }
    t += d * 0.9;
    if(t > 16.0) break;
  }

  vec3 col;
  vec3 bg1 = vec3(0.02,0.035,0.045);
  vec3 bg2 = vec3(0.06,0.10,0.10);
  col = mix(bg1, bg2, smoothstep(-1.0,1.0,uv.y)) * (1.0 - 0.35*length(uv));

  if(hit){
    vec3 n = calcNormal(p);
    vec3 V = normalize(ro - p);
    vec3 L = normalize(lightPos - p);
    vec3 H = normalize(L + V);

    float diff = max(dot(n,L), 0.0);
    float spec = pow(max(dot(n,H),0.0), 70.0);
    float fres = pow(1.0 - max(dot(n,V),0.0), u_fresnelPow);
    float ao = calcAO(p, n);
    float shadow = softShadow(p + n*0.02, L, 0.02, 6.0, 12.0);

    // fake subsurface: cheap noise-based thinness estimate instead of
    // extra map() samples
    float thin = clamp(0.5 + 0.6*(fbm(p*2.0)-0.5), 0.0, 1.0);
    float wrap = max(0.0, dot(-n, L)*0.5 + 0.5);
    float sss = wrap * (0.4 + 0.6*thin) * u_translucency;

    vec3 base = u_slimeColor;
    vec3 ambient = base * 0.16 * ao;
    vec3 diffuse = base * diff * shadow * 0.9;
    vec3 sssCol = mix(base, vec3(1.0), 0.4) * sss * 0.8;
    vec3 specCol = vec3(1.0) * spec * shadow;
    vec3 rim = u_rimColor * fres * (0.5 + 0.5*diff) ;

    // emissive internal bubbles glowing through the slime
    vec3 bubbleGlow = vec3(0.0);
    int maxB = int(u_bubbleCount);
    for(int i=0;i<8;i++){
      if(i >= maxB) break;
      vec3 bc = bubblePos(float(i));
      float d = length(p - bc);
      float pulse = 0.6 + 0.4*sin(u_time*1.7 + float(i)*2.1);
      float g = exp(-d*d*9.0) * pulse;
      bubbleGlow += u_bubbleColor * g;
    }
    bubbleGlow *= (0.5 + 0.5*thin);

    // faint glint where the cursor is pressing into the surface
    vec3 pokePos = vec3(u_mousePoke.x*1.05, 0.15 + u_mousePoke.y*0.55, 0.95);
    float glintD = length(p - pokePos);
    float glint = exp(-glintD*glintD*9.0) * 0.35;
    vec3 glintCol = vec3(1.0) * glint;

    col = ambient + diffuse + sssCol + specCol + rim + bubbleGlow + glintCol;

    // floor checker fade where blob meets ground
    if(p.y < -1.4 + 0.02){
      float chk = mod(floor(p.x*1.5)+floor(p.z*1.5), 2.0);
      col = mix(col, vec3(0.05,0.07,0.08)*(0.7+0.3*chk), 0.0);
    }

    // distance fog
    col = mix(col, bg2*0.6, smoothstep(6.0, 16.0, t));
  }

  // tonemap + gamma
  col = col / (1.0 + col);
  col = pow(col, vec3(0.4545));

  gl_FragColor = vec4(col, 1.0);
}
