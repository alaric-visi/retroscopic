// The noise that steers the swarm: psrdnoise3, version 2021-12-02, as used by threejs-toys.
// Cut down to the parts this piece needs: no tiling, and only the gradient is returned.
//
// Copyright (c) 2021 Stefan Gustavson and Ian McEwan.
//
// Permission is hereby granted, free of charge, to any person obtaining a
// copy of this software and associated documentation files (the "Software"),
// to deal in the Software without restriction, including without limitation
// the rights to use, copy, modify, merge, publish, distribute, sublicense,
// and/or sell copies of the Software, and to permit persons to whom the
// Software is furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included
// in all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL
// THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
// FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
// DEALINGS IN THE SOFTWARE.
vec4 permute(vec4 x){
  vec4 xm = mod(x, 289.0);
  return mod((xm*34.0 + 10.0)*xm, 289.0);
}

// `swirl` turns the pattern's gradients, which makes it churn in place.
vec3 noiseGradient(vec3 x, float swirl){
  const mat3 M = mat3(0.0, 1.0, 1.0, 1.0, 0.0, 1.0, 1.0, 1.0, 0.0);
  const mat3 Mi = mat3(-0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, -0.5);

  // The four corners of the tetrahedron that x is in.
  vec3 uvw = M*x;
  vec3 i0 = floor(uvw), f0 = fract(uvw);
  vec3 g_ = step(f0.xyx, f0.yzz), l_ = 1.0 - g_;
  vec3 g = vec3(l_.z, g_.xy), l = vec3(l_.xy, g_.z);
  vec3 i1 = i0 + min(g, l), i2 = i0 + max(g, l), i3 = i0 + 1.0;
  vec3 x0 = x - Mi*i0, x1 = x - Mi*i1, x2 = x - Mi*i2, x3 = x - Mi*i3;

  vec4 hash = permute(permute(permute(
      vec4(i0.z, i1.z, i2.z, i3.z)) + vec4(i0.y, i1.y, i2.y, i3.y)) + vec4(i0.x, i1.x, i2.x, i3.x));

  // A direction for each corner, turned about an axis of its own.
  vec4 theta = hash*3.883222077, sz = hash*-0.006920415 + 0.996539792, psi = hash*0.108705628;
  vec4 Ct = cos(theta), St = sin(theta), Cp = cos(psi), Sp = sin(psi);
  vec4 across = sqrt(1.0 - sz*sz);
  vec4 px = Ct*across, py = St*across;
  vec4 Ctp = St*Sp - Ct*Cp;
  vec4 qx = mix(Ctp*St, Sp, sz), qy = mix(-Ctp*Ct, Cp, sz), qz = -(py*Cp + px*Sp);
  float Ca = cos(swirl), Sa = sin(swirl);
  vec4 gx = Ca*px + Sa*qx, gy = Ca*py + Sa*qy, gz = Ca*sz + Sa*qz;
  vec3 g0 = vec3(gx.x, gy.x, gz.x), g1 = vec3(gx.y, gy.y, gz.y);
  vec3 g2 = vec3(gx.z, gy.z, gz.z), g3 = vec3(gx.w, gy.w, gz.w);

  vec4 w = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  vec4 w2 = w*w, w3 = w2*w;
  vec4 dw = -6.0*w2*vec4(dot(g0, x0), dot(g1, x1), dot(g2, x2), dot(g3, x3));
  return 39.5*(w3.x*g0 + dw.x*x0 + w3.y*g1 + dw.y*x1 + w3.z*g2 + dw.z*x2 + w3.w*g3 + dw.w*x3);
}
