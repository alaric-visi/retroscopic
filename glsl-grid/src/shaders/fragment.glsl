precision highp float;

uniform float time;
uniform vec2  res;
uniform float fov;
uniform int   maxSteps;
uniform float maxDist;
uniform float hitEps;
uniform float cellSize;
uniform float wallThick;
uniform float sphereR;
uniform float pillarR;
uniform float rotX;
uniform float rotY;
uniform float camZ;
uniform float hue1;
uniform float hue2;
uniform float edgePow;

mat3 Rx(float a){ float c=cos(a),s=sin(a); return mat3(1,0,0, 0,c,-s, 0,s,c); }
mat3 Ry(float a){ float c=cos(a),s=sin(a); return mat3(c,0,s, 0,1,0,-s,0,c); }

float smin(float a,float b,float k){
    float h=max(k-abs(a-b),0.)/k;
    return min(a,b)-h*h*k*.25;
}

float sdSphere(vec3 p, float r){ return length(p)-r; }

float sdCapsule(vec3 p, vec3 a, vec3 b, float r){
    vec3 ab=b-a, ap=p-a;
    float t=clamp(dot(ap,ab)/dot(ab,ab),0.,1.);
    return length(ap-t*ab)-r;
}

float sdLattice(vec3 p){
    float C  = cellSize;
    float W  = wallThick * C * 0.5;
    float SR = sphereR   * C * 0.5;
    float PR = pillarR   * C * 0.5;

    vec3 q = mod(p, C) - C*0.5;

    float wx = abs(q.x) - W;
    float wy = abs(q.y) - W;
    float wz = abs(q.z) - W;

    float pillarX = length(q.yz) - PR;
    float pillarY = length(q.xz) - PR;
    float pillarZ = length(q.xy) - PR;

    vec3 corner = sign(q) * C * 0.5;
    float sphere = length(q - corner) - SR;

    float d = min(sphere, min(min(pillarX, pillarY), pillarZ));

    float faceXY = max(wz, max(-abs(q.x)+C*0.5, -abs(q.y)+C*0.5));
    float faceYZ = max(wx, max(-abs(q.y)+C*0.5, -abs(q.z)+C*0.5));
    float faceXZ = max(wy, max(-abs(q.x)+C*0.5, -abs(q.z)+C*0.5));

    d = min(d, min(min(faceXY, faceYZ), faceXZ));

    return d;
}

vec3 normal(vec3 p){
    float e = 0.001;
    return normalize(vec3(
        sdLattice(p+vec3(e,0,0)) - sdLattice(p-vec3(e,0,0)),
        sdLattice(p+vec3(0,e,0)) - sdLattice(p-vec3(0,e,0)),
        sdLattice(p+vec3(0,0,e)) - sdLattice(p-vec3(0,0,e))
    ));
}

vec3 hsv(float h,float s,float v){
    vec4 K=vec4(1.,2./3.,1./3.,3.);
    vec3 p=abs(fract(vec3(h)+K.xyz)*6.-K.www);
    return v*mix(K.xxx,clamp(p-K.xxx,0.,1.),s);
}

void main(){
    vec2 uv = (gl_FragCoord.xy*2.-res) / res.y;

    vec3 ro = vec3(0., 0., -8.0 + camZ);
    vec3 rd = normalize(vec3(uv * fov, 1.0));

    mat3 R = Ry(rotY) * Rx(rotX);
    ro = R * ro;
    rd = R * rd;

    float t   = 0.0;
    float dist = 0.0;
    bool  hit  = false;
    for(int i=0; i<256; i++){
        if(i >= maxSteps) break;
        dist = sdLattice(ro + rd*t);
        if(dist < hitEps){ hit=true; break; }
        if(t > maxDist) break;
        t += dist * 0.7;
    }

    if(!hit){
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    vec3 pos  = ro + rd*t;
    vec3 nor  = normal(pos);

    vec3 lDir  = normalize(vec3(sin(time*0.3), 0.6, cos(time*0.3)));
    float diff = max(dot(nor, lDir), 0.0);

    float rim  = pow(1.0 - abs(dot(nor, -rd)), edgePow);

    float fres = pow(1.0 - abs(dot(nor, -rd)), 2.0);

    vec3 faceCol = hsv(hue1, 0.9, 0.15 + diff * 0.55);

    vec3 rimCol  = hsv(hue2, 0.6, 1.0);

    vec3 refl    = reflect(rd, nor);
    float spec   = pow(max(dot(refl, lDir), 0.0), 32.0);
    vec3 specCol = vec3(0.8, 0.95, 1.0) * spec * 0.8;

    vec3 col = faceCol + rimCol * rim * 0.9 + specCol;

    float fog = exp(-max(t - 4.0, 0.0) * 0.18);
    col *= fog;

    col = pow(max(col, vec3(0.0)), vec3(0.45));

    gl_FragColor = vec4(col, 1.0);
}
