// The space behind everything: a soft gradient with a barely-there graticule.
in vec2 vUv;
out vec4 fragColor;
void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec3 rd = normalize(uRayZ.xyz + uRayX.xyz*ndc.x + uRayY.xyz*ndc.y);
  float latitude = asin(clamp(rd.y, -1.0, 1.0)) / TAU * 36.0;
  // Longitude is taken from two offset angles so its derivative has no visible seam.
  float lonA = atan(rd.z, rd.x) / TAU, lonB = fract(lonA) ;
  float longitude = (fwidth(lonA) < fwidth(lonB) ? lonA : lonB) * 36.0;
  float poles = smoothstep(0.95, 0.6, abs(rd.y));
  float major = max(gridLine(latitude, 0.025), gridLine(longitude, 0.025)*poles);
  float ticks = gridLine(longitude*10.0, 0.12) * gridLine(latitude, 0.10) * poles;
  float haze = 0.004 + 0.012*exp(-6.0*rd.y*rd.y);
  fragColor = vec4(haze + major*0.010 + ticks*0.012, 0.0, 0.0, 1.0);
}
