in vec3 vRest;            // where this point is on the animal standing still
in vec3 vAt;              // and where it is now
in vec3 vNormal;
in vec3 vRestNormal;
in vec3 vFlow;            // which way the fur lies
in vec3 vRestFlow;
in vec2 vCoord;
in vec4 vPaint;           // part, openness, skin tone
out vec4 fragColor;       // light, heat

const int COAT = 0, HOOF = 1, HORN = 2, EYE = 3;  // 4 is the inside of an ear

// The strand image, turned to follow `flow`. Only eight turns are used, blended, so strands stay straight and even.
float strandsAlong(vec2 at, vec2 flow){
  float turn = atan(flow.x, flow.y)/(TAU*0.5)*8.0, first = floor(turn);
  float shade[2];
  for (int i = 0; i < 2; i++){
    float angle = (first + float(i))*TAU/16.0, c = cos(angle), s = sin(angle);
    shade[i] = texture(uNoise, vec2(at.x*c - at.y*s, at.x*s + at.y*c)).a;
  }
  return mix(shade[0], shade[1], smoothstep(0.35, 0.65, turn - first));
}
float fur(float scale){
  vec3 side = pow(abs(normalize(vRestNormal)), vec3(4.0));
  side /= side.x + side.y + side.z;
  vec3 p = vRest*scale, f = vRestFlow;
  float sum = 0.0;
  if (side.x > 0.04) sum += side.x*strandsAlong(p.zy, f.zy);
  if (side.y > 0.04) sum += side.y*strandsAlong(p.xz, f.xz);
  if (side.z > 0.04) sum += side.z*strandsAlong(p.xy, f.xy);
  return sum;
}
// Tilts a normal by a height known only at each pixel.
vec3 bump(vec3 n, float height){
  vec3 dx = dFdx(vAt), dy = dFdy(vAt), across = cross(dy, n), up = cross(n, dx);
  float area = dot(dx, across);
  if (area == 0.0) return n;                          // seen exactly edge-on
  vec3 slope = sign(area)*(dFdx(height)*across + dFdy(height)*up);
  return normalize(abs(area)*n - slope);
}

void main(){
#ifdef MIRROR
  if (vAt.y < 0.0) discard;
#endif
  int part = int(vPaint.x + 0.5);
  float open = vPaint.y, tone = vPaint.z;
  vec3 eye = normalize(cameraPosition - vAt);
  vec3 smoothN = normalize(vNormal), n = smoothN;
  // Where the sun only skims the skin, look further out, or single triangles would shade themselves.
  float shadow = sunlight(vAt + smoothN*mix(0.05, 0.012, smoothstep(0.0, 0.5, dot(smoothN, uSun))), 0.0012);
  float light, heat = 0.42;
  float behind = max(dot(-eye, uSun), 0.0);          // looking towards the sun
  float edge = 1.0 - clamp(dot(smoothN, eye), 0.0, 1.0);

  if (part == COAT || part == 4){
    float wet = (1.0 - smoothstep(0.30, 0.62, vRest.y + 0.12*texture(uNoise, vRest.zy*1.5).r))*float(part == COAT);
    float detail = smoothstep(14.0, 5.0, length(cameraPosition - vAt));
    float hairs = fur(3.1), tufts = texture(uNoise, vRest.zy*2.0 + vRest.x).r;
#ifndef MIRROR
    n = bump(n, (hairs*0.0013 + tufts*0.005)*mix(0.35, 1.0, detail)*(1.0 - wet*0.5));
#endif
    float dapple = smoothstep(0.42, 0.62, texture(uNoise, vRest.zy*1.6 + 0.31).r);
    float dappled = smoothstep(1.2, 1.7, vRest.y)*(1.0 - smoothstep(0.1, 0.5, vRest.z));
    float white = tone*(0.50 + 0.26*hairs)*(0.88 + 0.24*tufts)*(1.0 - 0.20*dappled*dapple);
    white *= 1.0 - 0.45*wet;
    float bright = max(dot(n, uSun), 0.0)*shadow*SUNLIGHT + ambient(n)*open + hornLight(vAt, n);
    light = white*bright;

    // Each hair is a tiny cylinder, so highlights stretch across the fur.
    vec3 along = normalize(vFlow - n*dot(vFlow, n) + n*(hairs - 0.5)*0.35);
    float sunTilt = dot(along, normalize(uSun + eye)), skyTilt = dot(along, normalize(vec3(-0.45, 0.8, 0.4) + eye));
    float sheen = pow(max(1.0 - sunTilt*sunTilt, 0.0), 24.0)*shadow*max(dot(smoothN, uSun) + 0.25, 0.0)*0.5
                + pow(max(1.0 - skyTilt*skyTilt, 0.0), 14.0)*0.085*open;
    light += sheen*(0.35 + 0.65*hairs)*tone;
    // Low sun catches the fuzz at the edges.
    float fuzz = pow(edge, 3.0)*(0.10 + 1.15*behind*behind)*mix(0.35, 1.0, sunlight(vAt + smoothN*0.05, 0.004));
    light += fuzz*(0.5 + 0.7*hairs)*open;
    light += wet*fresnel(1.0 - edge, 0.04)*skyLight(reflect(-eye, n), 4.0)*1.1*open;
    if (part == 4) light = light*0.7 + 0.35*max(dot(-smoothN, uSun), 0.0) + 0.05*texture(uNoise, vCoord*vec2(1.0, 0.4)).g;
    heat = 0.34 + 0.30*(1.0 - open) + 0.35*(1.0 - tone) - 0.2*wet;
  } else if (part == HOOF){
    float rings = sin(vCoord.x*46.0 + 5.0*texture(uNoise, vec2(vCoord.y*2.0, vCoord.x*0.3)).r);
    float streaks = texture(uNoise, vec2(vCoord.y*3.0, vCoord.x*0.12)).a;
    n = bump(n, rings*0.0007 + streaks*0.0006);
    float horny = tone*(0.20 + 0.16*streaks + 0.05*rings)*mix(1.5, 0.8, vCoord.x);
    light = horny*(max(dot(n, uSun), 0.0)*shadow*SUNLIGHT + ambient(n)*open);
    light += fresnel(dot(n, eye), 0.07)*skyLight(reflect(-eye, n), 3.0)*open + gloss(n, eye, uSun, 60.0)*shadow*0.12;
    heat = 0.15;
  } else if (part == HORN){
    float ridge = vCoord.y, up = vCoord.x;
    n = bump(n, texture(uNoise, vec2(up*9.0, ridge*0.4)).a*0.0008);
    float pearl = 0.72 + 0.28*sin(dot(n, eye)*9.0 + up*14.0);
    light = 0.62*pearl*(max(dot(n, uSun), 0.0)*shadow*SUNLIGHT + ambient(n)*open + 0.12);
    light += fresnel(dot(n, eye), 0.06)*skyLight(reflect(-eye, n), 2.0) + gloss(n, eye, uSun, 90.0)*0.10*shadow;
    // Light wells up through the groove and climbs to the tip.
    float pulse = 0.65 + 0.35*sin(up*11.0 - uTime*3.2);
    light += (0.10 + 1.0*pow(1.0 - ridge, 3.0))*pulse*(0.45 + 1.3*up*up) + pow(edge, 2.0)*0.18;
    heat = 0.75 + 0.45*up;
  } else {
    float out_ = length(vCoord), pupil = 1.0 - smoothstep(0.85, 1.0, length(vCoord*vec2(2.0, 3.6)));
    float iris = 0.10 + 0.16*texture(uNoise, vec2(atan(vCoord.y, vCoord.x)/TAU*2.0, out_*0.1)).a;
    float ball = mix(iris, 0.03, max(pupil, smoothstep(0.55, 0.8, out_)*0.8));
    light = ball*(ambient(n)*2.2 + max(dot(n, uSun), 0.0)*shadow);
    vec3 glint = normalize(eye + vec3(0.0, 0.9, 0.35));                            // always one bright point, wherever it is seen from
    light += fresnel(dot(n, eye), 0.05)*skyLight(reflect(-eye, n), 1.0)*0.9 + 0.9*smoothstep(0.985, 0.992, dot(n, normalize(glint + eye)));
    light *= mix(0.25, 1.0, smoothstep(0.6, 0.2, vCoord.y));                    // the upper lid shades it
    heat = 0.8;
  }
#ifdef MIRROR
  fragColor = vec4(light, 1.0, 0.0, 1.0);
#else
  fragColor = vec4(light, heat, 0.0, 1.0);
#endif
}
