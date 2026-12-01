import*as r from"three";const mt=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]],lt=`
precision highp float; precision highp int; precision highp sampler2D;
// the depth pre-pass (colour writes off) and the colour pass (EQUAL test) run this shader in two GPU
// pipelines; without 'invariant' Metal (ANGLE, Chrome and Safari) may compile them with different
// floating-point contractions, the two depths then differ in the last bit and the EQUAL test drops
// whole runs of pixels (the plate's fallback grey-blue showed through as specks)
invariant gl_Position;
uniform sampler2D uDepth;     // the film's depth atlas (RGB8: R*256+G = s / sMax * 65535, B = edge bits)
uniform ivec2 uTile;          // this frame's tile origin in the atlas (texels)
uniform ivec2 uGrid;          // samples per frame (gw, gh)
uniform float uSMax;
uniform mat4 uM;              // homogeneous source view -> target clip
uniform vec4 uSrc;            // source lens: (tan of half the horizontal fov, of the vertical, ndc x offset, ndc y offset)
uniform vec2 uTgtPx;          // target: film pixels per NDC unit (x, y), so stretch is measured in film pixels
uniform float uNear;          // the plate's own near plane (for its depth test only; not the players' camera)
uniform float uSkirt;         // weight floor of the skirt
uniform vec2 uFilm;           // film frame size in pixels (1280, 720)
uniform float uFlat;          // tests: 1 = treat everything as infinitely far (rotation only)
uniform float uHalo;          // the weight of a grown (halo) sample: the other frame's own view wins there
uniform float uSScale;        // the parallax cap (track.json look.parallaxCap): inverse depths scaled by this; 1 = true depth
out vec2 vUv;
out float vTrust;
flat out float vValid;

int dirIndex(ivec2 d) {
  if (d.y == 0) return d.x > 0 ? 0 : 4;
  if (d.x == 0) return d.y > 0 ? 2 : 6;
  if (d.y > 0) return d.x > 0 ? 1 : 3;
  return d.x > 0 ? 7 : 5;
}
// grid coordinate -1 and g are the skirt: far outside the frame (two frame sizes), edge colour and depth
float filmCoord(int i, int g) { return i < 0 ? -2.0 : i >= g ? 3.0 : (float(i) + 0.5) / float(g); }
// x: s = 1 / depth, y: depth-edge bits, z: 1 if the sample was grown from a nearer neighbour (a halo)
vec4 sampleAt(ivec2 c) {
  ivec2 k = clamp(c, ivec2(0), uGrid - 1);
  vec4 t = texelFetch(uDepth, uTile + k, 0);
  float g = floor(t.g * 255.0 + 0.5);
  float grown = mod(g, 2.0);
  float s = (floor(t.r * 255.0 + 0.5) * 256.0 + g - grown) / 65535.0 * uSMax;
  return vec4(s * uSScale * (1.0 - uFlat), floor(t.b * 255.0 + 0.5) * (1.0 - uFlat), grown * (1.0 - uFlat), 0.0);
}
vec4 lift(ivec2 c, float s, out vec2 uv) {
  uv = vec2(filmCoord(c.x, uGrid.x), filmCoord(c.y, uGrid.y));
  vec2 ndc = vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  return vec4((ndc.x + uSrc.z) * uSrc.x, (ndc.y + uSrc.w) * uSrc.y, -1.0, s);
}
void main() {
  int id = gl_VertexID;
  int cell = id / 6, corner = id - cell * 6;
  int cw = uGrid.x + 1;                       // cells across, including the skirt columns
  ivec2 c0 = ivec2(cell - (cell / cw) * cw, cell / cw) - 1;   // the cell's top-left vertex (-1 .. g-1)
  // two triangles per cell, split along the diagonal whose ends are closer in depth (so a depth edge
  // runs along triangle edges, not across them: no staircase on a diagonal silhouette)
  float sTL = sampleAt(c0).x, sBR = sampleAt(c0 + ivec2(1, 1)).x, sTR = sampleAt(c0 + ivec2(1, 0)).x, sBL = sampleAt(c0 + ivec2(0, 1)).x;
  bool other = abs(sTR - sBL) < abs(sTL - sBR) * 0.999;
  ivec2 T[6] = ivec2[6](ivec2(0, 0), ivec2(1, 1), ivec2(1, 0), ivec2(0, 0), ivec2(0, 1), ivec2(1, 1));
  if (other) T = ivec2[6](ivec2(0, 0), ivec2(0, 1), ivec2(1, 0), ivec2(1, 0), ivec2(0, 1), ivec2(1, 1));
  int t0 = corner < 3 ? 0 : 3;
  ivec2 P[3] = ivec2[3](c0 + T[t0], c0 + T[t0 + 1], c0 + T[t0 + 2]);
  int me = corner - t0;
  vec4 clip[3]; vec2 src[3]; vec2 uv[3]; float bits[3]; bool skirt = false; bool behind = false; bool sky = true;
  for (int k = 0; k < 3; k++) {
    vec4 d = sampleAt(P[k]);
    bits[k] = d.y;
    if (d.x > 0.0) sky = false;
    if (k == corner - (corner < 3 ? 0 : 3)) vTrust = d.z > 0.5 ? mix(1.0, uHalo, uSScale) : 1.0;   // (a capped pair: its flattened warp has no halo to distrust)
    vec4 h = lift(P[k], d.x, uv[k]);
    clip[k] = uM * h;
    clip[k].z = 0.99999 * (clip[k].w - 2.0 * uNear * h.w);
    src[k] = uv[k] * uFilm;
    if (P[k].x < 0 || P[k].y < 0 || P[k].x >= uGrid.x || P[k].y >= uGrid.y) skirt = true;
    if (clip[k].w <= 1e-6) behind = true;
  }
  float valid = 1.0;
  // a skirt triangle (it reaches outside the frame) on SKY (s = 0 at its edge samples: sky, haze, cloud,
  // whose look changes from frame to frame by tone, not by shape) carries the frame's edge outward: the
  // fragment shader fades it out with the distance outside the frame (uFeather), so where the other
  // frame does not reach, the in-between keeps a soft share of this one instead of a hard seam. Over a
  // surface (brick, grass) the skirt stays a floor: the other frame's real pixels fill there.
  if (behind || (skirt && !sky)) valid = 0.0;
  else {
    vec2 tg[3];
    for (int k = 0; k < 3; k++) tg[k] = clip[k].xy / clip[k].w * uTgtPx;
    // folded: the triangle turned over
    float aS = (src[1].x - src[0].x) * (src[2].y - src[0].y) - (src[2].x - src[0].x) * (src[1].y - src[0].y);
    float aT = (tg[1].x - tg[0].x) * -(tg[2].y - tg[0].y) - (tg[2].x - tg[0].x) * -(tg[1].y - tg[0].y);
    if (aS * aT <= 0.0) valid = 0.0;
    else {
      // edge lengths in film pixels, before and after; a step across a depth edge that stretches
      // or shrinks beyond the triangle's own scale is a tear
      float ls[3], lt[3]; bool disc[3]; float rmin = 1e9, rsum = 0.0, nsum = 0.0;
      for (int k = 0; k < 3; k++) {
        int a = k, b = k == 2 ? 0 : k + 1;
        ls[k] = length(src[b] - src[a]); lt[k] = length(tg[b] - tg[a]);
        int bit = dirIndex(P[b] - P[a]);
        disc[k] = mod(floor(bits[a] / exp2(float(bit))), 2.0) > 0.5;
        float r = lt[k] / max(ls[k], 1e-4);
        if (!disc[k]) { rsum += r; nsum += 1.0; }
        rmin = min(rmin, r);
      }
      float rref = nsum > 0.0 ? rsum / nsum : rmin;
      // a step across a depth edge that STRETCHES is a rubber sheet over what this frame never saw:
      // drop it (the other frame fills). One that shrinks is a surface turning away or going behind a
      // nearer one: keep it (the depth test sorts it out), unless it nearly vanished.
      float tear = 0.0, squeeze = 0.0;
      for (int k = 0; k < 3; k++) if (disc[k]) {
        tear = max(tear, lt[k] - rref * ls[k]);
        squeeze = max(squeeze, 1.0 - lt[k] / max(rref * ls[k], 1e-4));
      }
      valid = (1.0 - smoothstep(1.5, 5.0, tear)) * (1.0 - smoothstep(0.75, 0.95, squeeze));
    }
  }
  vValid = max(valid, uSkirt);
  vUv = uv[me];
  gl_Position = clip[me];
}`,ut=`
precision highp float;
uniform sampler2D uFrame;
uniform float uWeight;
uniform float uSharp;         // 1: Catmull-Rom (the film is magnified or 1:1), 0: trilinear (minified)
uniform float uJref;          // film texels per drawn pixel, squared, of an unwarped picture
uniform vec2 uFilm;           // film frame size in pixels
uniform float uSkirt;         // weight floor of the skirt
uniform float uFeather;       // film pixels outside the frame over which its carried edge fades out
uniform float uEdge;          // film pixels inside the frame over which its weight eases in from the edge
in vec2 vUv;
in float vTrust;
flat in float vValid;
out vec4 outColor;
// Catmull-Rom in 9 bilinear taps: a fractional shift keeps the film as sharp as the frame itself
// (bilinear would soften every in-between and the picture would pulse sharp-soft 12 times a second);
// at a texel centre it returns the texel exactly
vec3 catmullRom(vec2 uv) {
  vec2 size = vec2(textureSize(uFrame, 0));
  vec2 sp = uv * size;
  vec2 t1 = floor(sp - 0.5) + 0.5;
  vec2 f = sp - t1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 p0 = (t1 - 1.0) / size, p3 = (t1 + 2.0) / size, p12 = (t1 + w2 / w12) / size;
  vec3 r = textureLod(uFrame, vec2(p0.x, p0.y), 0.0).rgb * w0.x * w0.y
         + textureLod(uFrame, vec2(p12.x, p0.y), 0.0).rgb * w12.x * w0.y
         + textureLod(uFrame, vec2(p3.x, p0.y), 0.0).rgb * w3.x * w0.y
         + textureLod(uFrame, vec2(p0.x, p12.y), 0.0).rgb * w0.x * w12.y
         + textureLod(uFrame, vec2(p12.x, p12.y), 0.0).rgb * w12.x * w12.y
         + textureLod(uFrame, vec2(p3.x, p12.y), 0.0).rgb * w3.x * w12.y
         + textureLod(uFrame, vec2(p0.x, p3.y), 0.0).rgb * w0.x * w3.y
         + textureLod(uFrame, vec2(p12.x, p3.y), 0.0).rgb * w12.x * w3.y
         + textureLod(uFrame, vec2(p3.x, p3.y), 0.0).rgb * w3.x * w3.y;
  return clamp(r, 0.0, 1.0);
}
void main() {
  vec2 uv = clamp(vUv, vec2(0.0), vec2(1.0));
  // outside the frame (the skirt): how far, in film pixels; the edge is carried out blurred (a wider
  // mip the farther out, so it is a tone, never streaks) and fades to the floor over uFeather
  vec2 o = max(max(-vUv, vUv - 1.0), 0.0) * uFilm;
  float dOut = max(o.x, o.y);
  vec3 c = uSharp > 0.5 ? catmullRom(uv) : texture(uFrame, uv).rgb;
  float cover = 1.0;
  if (dOut > 0.0 && vValid > 0.01) {   // a carried (sky) skirt; any other skirt keeps its plain edge colour at the floor weight
    c = textureLod(uFrame, uv, min(6.0, log2(1.0 + dOut * 0.25))).rgb;
    cover = 1.0 - smoothstep(0.0, uFeather, dOut);
  }
  // where one frame sees a surface in more detail than the other (it was closer, or less slanted),
  // it leads: the in-between keeps the detail instead of averaging it with a magnified copy
  vec2 st = vUv * vec2(textureSize(uFrame, 0));
  vec2 dx = dFdx(st), dy = dFdy(st);
  float detail = clamp(abs(dx.x * dy.y - dx.y * dy.x) / uJref, 0.35, 2.5);
  // inside the frame, near its own edge: the weight eases out over uEdge film pixels, so where the view reaches
  // past one frame's edge (a fast move) the other frame takes over softly instead of at a hard seam (with one
  // frame alone the division by the summed weight gives the same colour: whole frames are unchanged)
  vec2 dIn2 = min(vUv, 1.0 - vUv) * uFilm;
  // (outside the frame a carried sky skirt goes on from the edge's own low share: never a jump back up at the border)
  float edge = uEdge <= 0.0 ? 1.0 : dOut > 0.0 ? 0.02 : max(0.02, smoothstep(0.0, uEdge, min(dIn2.x, dIn2.y)));
  float w = uWeight * max(vValid * cover * edge, uSkirt) * vTrust * detail;
  outColor = vec4(c * w, w);
}`,ct=`
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uDepth;
uniform ivec2 uTile;
uniform ivec2 uGrid;
uniform float uSMax;
uniform mat4 uM;
uniform vec4 uSrc;
uniform vec2 uTgtPx;
uniform vec2 uFilm;
uniform float uA;             // (far + near) / (far - near) of the players' projection
uniform vec2 uBias;           // push the depth back by (relative, metres)
out vec2 vUv;
out float vKeep;
int dirIndex(ivec2 d) {
  if (d.y == 0) return d.x > 0 ? 0 : 4;
  if (d.x == 0) return d.y > 0 ? 2 : 6;
  if (d.y > 0) return d.x > 0 ? 1 : 3;
  return d.x > 0 ? 7 : 5;
}
float filmCoord(int i, int g) { return i < 0 ? -2.0 : i >= g ? 3.0 : (float(i) + 0.5) / float(g); }
vec4 sampleAt(ivec2 c) {
  ivec2 k = clamp(c, ivec2(0), uGrid - 1);
  vec4 t = texelFetch(uDepth, uTile + k, 0);
  float g = floor(t.g * 255.0 + 0.5);
  float grown = mod(g, 2.0);
  float s = (floor(t.r * 255.0 + 0.5) * 256.0 + g - grown) / 65535.0 * uSMax;
  return vec4(s, floor(t.b * 255.0 + 0.5), grown, 0.0);
}
vec4 lift(ivec2 c, float s, out vec2 uv) {
  uv = vec2(filmCoord(c.x, uGrid.x), filmCoord(c.y, uGrid.y));
  vec2 ndc = vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  return vec4((ndc.x + uSrc.z) * uSrc.x, (ndc.y + uSrc.w) * uSrc.y, -1.0, s);
}
void main() {
  int id = gl_VertexID;
  int cell = id / 6, corner = id - cell * 6;
  int cw = uGrid.x + 1;
  ivec2 c0 = ivec2(cell - (cell / cw) * cw, cell / cw) - 1;
  float sTL = sampleAt(c0).x, sBR = sampleAt(c0 + ivec2(1, 1)).x, sTR = sampleAt(c0 + ivec2(1, 0)).x, sBL = sampleAt(c0 + ivec2(0, 1)).x;
  bool other = abs(sTR - sBL) < abs(sTL - sBR) * 0.999;
  ivec2 T[6] = ivec2[6](ivec2(0, 0), ivec2(1, 1), ivec2(1, 0), ivec2(0, 0), ivec2(0, 1), ivec2(1, 1));
  if (other) T = ivec2[6](ivec2(0, 0), ivec2(0, 1), ivec2(1, 0), ivec2(1, 0), ivec2(0, 1), ivec2(1, 1));
  int t0 = corner < 3 ? 0 : 3;
  ivec2 P[3] = ivec2[3](c0 + T[t0], c0 + T[t0 + 1], c0 + T[t0 + 2]);
  int me = corner - t0;
  vec4 d[3]; float sNear = 0.0; bool skirt = false, step = false;
  for (int k = 0; k < 3; k++) {
    d[k] = sampleAt(P[k]);
    sNear = max(sNear, d[k].x);
    if (P[k].x < 0 || P[k].y < 0 || P[k].x >= uGrid.x || P[k].y >= uGrid.y) skirt = true;
  }
  for (int k = 0; k < 3; k++) {
    int b = k == 2 ? 0 : k + 1;
    if (mod(floor(d[k].y / exp2(float(dirIndex(P[b] - P[k])))), 2.0) > 0.5) step = true;
  }
  // a step: every corner at the nearest surface; keep the near corners (and never a grown one)
  vec4 clip[3]; vec2 uv[3]; float keep[3]; bool behind = false;
  for (int k = 0; k < 3; k++) {
    bool near = !step || d[k].x >= 0.6 * sNear;
    keep[k] = near && d[k].z < 0.5 ? 1.0 : 0.0;
    vec4 h = lift(P[k], step ? sNear : d[k].x, uv[k]);
    clip[k] = uM * h;
    clip[k].z = uA * clip[k].w + (clip[k].z - uA * clip[k].w) / ((1.0 + uBias.x) + uBias.y * h.w / max(clip[k].w, 1e-6));
    if (clip[k].w <= 1e-6) behind = true;
  }
  // folded (turned over between the film's camera and this one): drop it
  vec2 tg[3];
  for (int k = 0; k < 3; k++) tg[k] = clip[k].xy / max(clip[k].w, 1e-6) * uTgtPx;
  vec2 s0 = uv[0] * uFilm, s1 = uv[1] * uFilm, s2 = uv[2] * uFilm;
  float aS = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
  float aT = (tg[1].x - tg[0].x) * -(tg[2].y - tg[0].y) - (tg[2].x - tg[0].x) * -(tg[1].y - tg[0].y);
  bool drop = behind || skirt || sNear <= 0.0 || aS * aT <= 0.0;
  vKeep = drop ? -1.0 : keep[me];
  vUv = uv[me];
  gl_Position = clip[me];
}`,ft=`
precision highp float;
in vec2 vUv;
in float vKeep;
out vec4 outColor;
void main() {
  if (vKeep < 0.5 || vUv.x < 0.0 || vUv.y < 0.0 || vUv.x > 1.0 || vUv.y > 1.0) discard;
  outColor = vec4(0.0);
}`,dt=`
precision highp float;
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,ht=`
precision highp float;
uniform sampler2D uAcc;
uniform vec2 uRes;
uniform vec3 uFallback;
uniform float uDebug;
out vec4 outColor;
void main() {
  vec4 a = texture(uAcc, gl_FragCoord.xy / uRes);
  outColor = vec4(a.a > 1e-7 ? a.rgb / a.a : uFallback, 1.0);
  if (uDebug > 0.5) outColor = vec3(a.a <= 1e-7 ? vec3(1.0, 0.0, 1.0) : vec3(clamp(1.0 + log2(a.a) / 10.0, 0.0, 1.0))).xyzz;
}`;function vt(d,P,_={}){const{track:B,depth:w}=_,Oe=Math.max(4,_.ring||6),Qe=_.ahead??2,ve=_.ease??120,re=_.reach??2.5,J=_.onDirty||(()=>{}),He=128,Fe=_.edge??48,x=B.frames||B.camera.length,b=B.width||1280,C=B.height||720,q=B.camera,V=w.grid[0],I=w.grid[1],je=Math.min(.05,.5*(w.near>0?w.near:.1)),S=new r.Texture(w.image);S.flipY=!1,S.colorSpace=r.NoColorSpace,S.premultiplyAlpha=!1,S.generateMipmaps=!1,S.minFilter=S.magFilter=r.NearestFilter,S.unpackAlignment=1,S.needsUpdate=!0;const U=(_.parallaxCap??(B.look&&B.look.parallaxCap))||null,Ke=Array.isArray(U)?+U[0]:+U||0,Y=Array.isArray(U)?+U[1]:+U||0,O=new Float32Array(x);if(Y>0)try{const e=w.image,t=document.createElement("canvas");t.width=e.width,t.height=e.height;const o=t.getContext("2d",{willReadFrequently:!0});o.drawImage(e,0,0);const s=o.getImageData(0,0,e.width,e.height).data,c=w.static?1:x,a=new Float32Array(V*I);for(let l=0;l<c;l++){const n=l%w.cols*V,u=Math.floor(l/w.cols)*I;let i=0;for(let p=0;p<I;p++)for(let y=0;y<V;y++){const te=((u+p)*e.width+n+y)*4,me=s[te]*256+s[te+1];me&1||(a[i++]=(me&-2)/65535*w.sMax)}const g=a.subarray(0,i).sort();O[l]=i?g[Math.min(i-1,Math.floor(i*.985))]:0}w.static&&O.fill(O[0])}catch{O.fill(0)}const Te=new r.Quaternion,ae=new r.Vector3;function Ae(e){if(e<0||e+1>=x)return 0;const t=q[e],o=q[e+1];Te.fromArray(t.q).invert(),ae.set(o.p[0]-t.p[0],o.p[1]-t.p[1],o.p[2]-t.p[2]).applyQuaternion(Te);const s=Math.tan(t.fov*Math.PI/360),c=s*(b/C),a=b/2/c;return Math.max(O[e],O[e+1])*a*(Math.hypot(ae.x,ae.y)+Math.abs(ae.z)*Math.hypot(c,s))}const Pe=new Float32Array(x);for(let e=0;e<x;e++){const t=Y>0?Ae(e):0;Pe[e]=Y>0&&t>Ke?Math.min(1,Y/t):1}const Je=Y>0?Array.from({length:x-1},(e,t)=>+Ae(t).toFixed(1)):null,Ce=e=>{const t=w.static?0:e;return[t%w.cols*V,Math.floor(t/w.cols)*I]},Ye=(V+1)*(I+1)*6,ie=new r.BufferGeometry;ie.setAttribute("position",new r.BufferAttribute(new Uint8Array(Ye),1)),ie.boundingSphere=new r.Sphere(new r.Vector3,1e9);const v={uDepth:{value:S},uTile:{value:[0,0]},uGrid:{value:[V,I]},uSMax:{value:w.sMax},uM:{value:new r.Matrix4},uSrc:{value:new r.Vector4},uTgtPx:{value:new r.Vector2(b/2,C/2)},uNear:{value:.05},uSkirt:{value:.002},uFilm:{value:new r.Vector2(b,C)},uFrame:{value:null},uWeight:{value:1},uFlat:{value:0},uHalo:{value:.05},uSharp:{value:1},uJref:{value:1},uFeather:{value:He},uEdge:{value:Fe},uSScale:{value:1}},Re=e=>new r.RawShaderMaterial({glslVersion:r.GLSL3,vertexShader:lt,fragmentShader:ut,uniforms:v,side:r.DoubleSide,...e}),oe=Re({colorWrite:!1,depthWrite:!0,depthTest:!0,depthFunc:r.LessDepth,blending:r.NoBlending}),Ee=Re({depthWrite:!1,depthTest:!0,depthFunc:r.EqualDepth,transparent:!0,blending:r.CustomBlending,blendEquation:r.AddEquation,blendSrc:r.OneFactor,blendDst:r.OneFactor,blendSrcAlpha:r.OneFactor,blendDstAlpha:r.OneFactor}),Q=new r.Mesh(ie,oe);Q.frustumCulled=!1;const ne=new r.Scene;ne.add(Q);const se=new r.Camera,ge=new r.BufferGeometry;ge.setAttribute("position",new r.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const X=new r.RawShaderMaterial({glslVersion:r.GLSL3,vertexShader:dt,fragmentShader:ht,uniforms:{uAcc:{value:null},uRes:{value:new r.Vector2},uFallback:{value:new r.Vector3(.6,.65,.7)},uDebug:{value:0}},depthTest:!1,depthWrite:!1,blending:r.NoBlending}),Le=new r.Mesh(ge,X);Le.frustumCulled=!1;const ze=new r.Scene;ze.add(Le);let T=null,R=null;function Xe(e,t){T&&T.width===e&&T.height===t||(T&&(T.dispose(),R.dispose()),T=new r.WebGLRenderTarget(e,t,{type:r.HalfFloatType,depthBuffer:!0,stencilBuffer:!1,generateMipmaps:!1,minFilter:r.NearestFilter,magFilter:r.NearestFilter}),R=new r.WebGLRenderTarget(e,t,{type:r.UnsignedByteType,depthBuffer:!1,stencilBuffer:!1,generateMipmaps:!0,minFilter:r.LinearMipmapLinearFilter,magFilter:r.LinearFilter}),R.texture.colorSpace=r.NoColorSpace)}const F=[];for(let e=0;e<Oe;e++){const t=new r.Texture;t.flipY=!1,t.colorSpace=r.NoColorSpace,t.generateMipmaps=!0,t.minFilter=r.LinearMipmapLinearFilter,t.magFilter=r.LinearFilter,t.wrapS=t.wrapT=r.ClampToEdgeWrapping,F.push({k:-1,tex:t,landed:-1e9,poster:!1,presence:0,ptarget:0,pt:0,frozen:null,role:"bracket"})}const W=e=>F.find(t=>t.k===e&&!t.dead),$=e=>!!W(e);let A=!1,h=0,le=1,k=0,H=!1,ue=!1,_e=-1,Z=!1;const f={draws:0,views:0,uploads:0,holds:0,jumps:0,lastKey:"",gpuMs:[],cpuMs:[]};f.parallax=Je,f.parallaxCap=U;const De=new r.Quaternion,Ge=new r.Quaternion;function $e(e,t){const o=Math.max(0,Math.min(x-1,e)),s=Math.floor(o),c=Math.min(x-1,s+1),a=o-s,l=q[s],n=q[c];t.position.set(l.p[0]+(n.p[0]-l.p[0])*a,l.p[1]+(n.p[1]-l.p[1])*a,l.p[2]+(n.p[2]-l.p[2])*a),De.fromArray(l.q),Ge.fromArray(n.q),t.quaternion.copy(De).slerp(Ge,a);const u=l.fov+(n.fov-l.fov)*a,i=l.shift||[0,0];return{fov:u,shift:i}}function Be(){const e=Math.floor(h+1e-6),t=h-e,o=[Math.max(0,Math.min(x-1,e))];t>1e-4&&e+1<x&&o.push(e+1),t>.5&&o.length===2&&o.reverse();const s=Math.min(...o),c=Math.max(...o);for(let a=1;a<=Qe;a++)le>=0?c+a<x&&o.push(c+a):s-a>=0&&o.push(s-a);return le===0&&s-1>=0&&o.push(s-1),o}function ce(){if(A||ue)return;const e=Be().find(t=>!$(t)||W(t).poster);if(e!==void 0){if(P.drawn===e){ke(e,P.canvas,!1,!0)&&(Z=!0,J(),ce());return}(e!==_e||P.target!==e)&&(_e=e,P.setFrame(e))}}function E(e,t){const o=(t-e.pt)/ve;return e.ptarget>e.presence?Math.min(e.ptarget,e.presence+o):Math.max(e.ptarget,e.presence-o)}function Ue(e,t,o){e.ptarget!==t&&(e.presence=E(e,o),e.pt=o,e.ptarget=t)}const Ze=(e,t)=>e.poster?1:Math.min(1,Math.max(0,(t-e.landed)/ve));function et(e=performance.now()){const t=Math.max(0,Math.min(x-1,Math.floor(h+1e-6))),s=Math.max(0,h-t)>1e-4&&t+1<x?t+1:-1,c=F.filter(i=>i.k>=0&&!i.frozen),a=c.filter(i=>Math.abs(i.k-h)<=re).sort((i,g)=>Math.abs(i.k-h)-Math.abs(g.k-h)),l=a.filter(i=>i.k===t||i.k===s);let n,u;if(l.length)n=h,u=l;else if(a.length)n=h,u=[a[0]];else if(H){f.holds++;return}else{const i=c.slice().sort((g,p)=>Math.abs(g.k-h)-Math.abs(p.k-h))[0];if(!i)return;n=i.k,u=[i]}if(H&&n!==k){let i=!1;const g={};for(const p of We(e))p.f===null&&(g[p.s.k]=p.w);for(const p of c)u.includes(p)||E(p,e)<=.001||Math.abs(p.k-n)<=re||(p.frozen={f:k,w:Math.max(.001,g[p.k]||0)/Math.max(1e-6,xe(E(p,e)))},Ue(p,0,e),i=!0);i&&f.jumps++}k=n,H=!0;for(const i of c){if(i.frozen)continue;const g=u.includes(i);g&&(i.role=i.k===t||i.k===s?"bracket":"fallback"),Ue(i,g?1:0,e)}for(const i of F)i.frozen&&E(i,e)<=0&&(i.frozen=null,i.presence=0,i.ptarget=0)}let ee=null;function We(e){if(ee)return ee.sources.map(([n,u])=>({s:W(n),w:u,f:null})).filter(n=>n.s);const t=Math.floor(k+1e-6),o=k-t,s=[];let c=0,a=0;for(const n of F){if(n.k<0||n.frozen)continue;const u=o>1e-4?o*o/((1-o)*(1-o)+o*o):0,i=n.role==="fallback"?1:n.k===t?1-u:n.k===t+1?u:0;n.ptarget>0&&(a+=i);const g=E(n,e)*Ze(n,e);if(g<=0||i<=0)continue;const p=i*xe(g);s.push({s:n,w:p,f:null}),c+=p}const l=c<=0?0:Math.min(1,c/Math.max(1e-6,a));if(c>0)for(const n of s)n.w=n.w/c*l;for(const n of F){if(n.k<0||!n.frozen)continue;const u=E(n,e);if(u<=0){n.frozen=null,n.presence=0,n.ptarget=0;continue}s.push({s:n,w:Math.min(1,n.frozen.w)*xe(u)*(1-l)+1e-4,f:n.frozen.f})}return s}const xe=e=>e*e*(3-2*e);function we(e){for(const t of F){if(t.k<0)continue;const o=E(t,e);if(Math.abs(o-t.ptarget)>1e-6||t.frozen||(o>0||t.ptarget>0)&&!t.poster&&e-t.landed<ve)return!0}return!1}function tt(e=performance.now()){if(ue)return!0;const t=Math.floor(h+1e-6),o=h-t;return!$(t)||W(t).poster||o>1e-4&&t+1<x&&(!$(t+1)||W(t+1).poster)||Math.abs(k-h)>1e-9?!1:!we(e)}function ke(e,t,o,s){const c=performance.now();let a=W(e);if(!a){const l=new Set(Be()),n=F.filter(u=>u.k<0);if(n.length)a=n[0];else if(a=F.filter(i=>!i.frozen&&i.ptarget===0&&E(i,c)<=0&&!l.has(i.k)).sort((i,g)=>Math.abs(g.k-h)-Math.abs(i.k-h))[0],!a)return!1;a.k=e,a.presence=0,a.ptarget=0,a.pt=c,a.frozen=null}return a.tex.image=t,a.tex.needsUpdate=!0,d.initTexture(a.tex),a.landed=o||a.poster||s?-1e9:c,a.poster=!!o,f.uploads++,!0}const rt=P.onFrame(e=>{if(A)return;const t=Math.abs(e-h)<=re+1||!H||Math.abs(k-h)>1e-9;if(!ke(e,P.canvas,!1)){ce();return}ce(),t&&(Z=!0,J())}),D=P.poster;function ye(){A||!D||!D.naturalWidth||$(0)||ke(0,D,!0)&&(Z=!0,J())}D&&(D.complete?ye():D.addEventListener("load",ye,{once:!0})),P.ready.then(()=>{!A&&P.drawn<0&&(ue=!0,J())});const Ne=new r.PerspectiveCamera,G=new r.Object3D,fe=new r.Matrix4,qe=new r.Matrix4,Ve=new r.Matrix4;let pt=null;const de=(()=>{try{return d.getContext().getExtension("EXT_disjoint_timer_query_webgl2")}catch{return null}})(),j=[];let he=null;f.bench=(e=60)=>{if(!he||A)return null;const t=new Uint8Array(4);be(...he),d.readRenderTargetPixels(R,0,0,1,1,t);const o=performance.now();for(let s=0;s<e;s++)be(...he);return d.readRenderTargetPixels(R,0,0,1,1,t),(performance.now()-o)/e};function be(e,t,o,s){if(A)return null;he=[e,t,o,s];const c=performance.now(),a=We(c);if(!a.length)return null;{const m=e.view&&e.view.enabled?e.view:null,M=b*(m?m.width/m.fullWidth:1),L=Math.min(1,2*M/t);t=Math.max(1,Math.round(t*L)),o=Math.max(1,Math.round(o*L))}Xe(t,o);const l=d.getContext(),n=globalThis.__kitPlateTiming;let u=null;n&&de&&(u=l.createQuery(),l.beginQuery(de.TIME_ELAPSED_EXT,u));const i=n?performance.now():0,g=d.getRenderTarget(),p=d.autoClear;d.autoClear=!1,d.setRenderTarget(T),d.setClearColor(0,0),d.clear(!0,!0,!1);const y=e.view&&e.view.enabled?e.view:null,te=y?y.width/y.fullWidth:1,me=y?y.height/y.fullHeight:1;let Me=k.toFixed(4);v.uFlat.value=ee&&ee.flat?1:0,v.uEdge.value=a.length>1?Fe:0;{const m=a.filter(K=>K.f===null).map(K=>K.s.k),M=Math.min(...m),L=Math.max(...m);v.uSScale.value=m.length>1&&L===M+1?Pe[M]:1}for(const m of a){let M=e;m.f!==null&&(s(Ne,m.f),M=Ne),M.updateMatrixWorld(!0),fe.copy(M.matrixWorld).invert();const L=q[m.s.k];G.position.fromArray(L.p),G.quaternion.fromArray(L.q),G.updateMatrixWorld(!0),Ve.multiplyMatrices(M.projectionMatrix,fe).multiply(qe.copy(G.matrixWorld)),v.uM.value.copy(Ve);const K=Math.tan(L.fov*Math.PI/360),nt=K*(b/C),Ie=L.shift||[0,0];v.uSrc.value.set(nt,K,2*Ie[0],2*Ie[1]*b/C);const st=Ce(m.s.k);v.uTile.value=st;const z=M.view&&M.view.enabled?M.view:null;v.uTgtPx.value.set(b/2*(z?z.width/z.fullWidth:te),C/2*(z?z.height/z.fullHeight:me)),v.uNear.value=je;const Se=b*(z?z.width/z.fullWidth:te)/t;v.uSharp.value=Se<=1.1?1:0,v.uJref.value=Se*Se,v.uFrame.value=m.s.tex,v.uWeight.value=m.w,d.clear(!1,!0,!1),Q.material=oe,d.render(ne,se),Q.material=Ee,d.render(ne,se),Me+=`|${m.s.k}${m.f!==null?"@"+m.f.toFixed(2):""}:${m.w.toFixed(3)}`}return X.uniforms.uAcc.value=T.texture,X.uniforms.uRes.value.set(t,o),d.setRenderTarget(R),d.render(ze,se),d.setRenderTarget(g),d.autoClear=p,v.uFlat.value=0,v.uSScale.value=1,u&&(l.endQuery(de.TIME_ELAPSED_EXT),j.push(u)),n==="finish"&&(l.finish(),f.cpuMs.push(performance.now()-i)),it(l),f.draws++,Me!==f.lastKey&&(f.views++,f.lastKey=Me),f.sources=a.length,f.textures=d.info.memory.textures,f.geometries=d.info.memory.geometries,f.reach=re,f.frames=x,f.shown=k,f.target=h,f.list=a.map(m=>[m.s.k,+m.w.toFixed(3),m.f]),pe=a,we(c)&&J(),R.texture}let pe=null,N=null;function at(e,t=[.004,.02]){if(A||!pe)return!1;const o=pe.filter(u=>u.f===null&&u.w>.02);if(!o.length)return!1;N||(N=new r.RawShaderMaterial({glslVersion:r.GLSL3,vertexShader:ct,fragmentShader:ft,uniforms:{...v,uA:{value:1},uBias:{value:new r.Vector2}},side:r.DoubleSide,colorWrite:!1,depthWrite:!0,depthTest:!0,depthFunc:r.LessDepth,blending:r.NoBlending}));const s=d.autoClear;d.autoClear=!1,e.updateMatrixWorld(!0),fe.copy(e.matrixWorld).invert();const c=e.projectionMatrix.elements;N.uniforms.uA.value=-c[10],N.uniforms.uBias.value.set(t[0],t[1]);const a=e.view&&e.view.enabled?e.view:null,l=a?a.width/a.fullWidth:1,n=a?a.height/a.fullHeight:1;v.uTgtPx.value.set(b/2*l,C/2*n),v.uFlat.value=0;for(const u of o){const i=q[u.s.k];G.position.fromArray(i.p),G.quaternion.fromArray(i.q),G.updateMatrixWorld(!0),v.uM.value.multiplyMatrices(e.projectionMatrix,fe).multiply(qe.copy(G.matrixWorld));const g=Math.tan(i.fov*Math.PI/360),p=g*(b/C),y=i.shift||[0,0];v.uSrc.value.set(p,g,2*y[0],2*y[1]*b/C),v.uTile.value=Ce(u.s.k),Q.material=N,d.render(ne,se)}return Q.material=oe,d.autoClear=s,!0}function it(e){for(;j.length;){const t=j[0];if(!e.getQueryParameter(t,e.QUERY_RESULT_AVAILABLE))break;e.getParameter(de.GPU_DISJOINT_EXT)||f.gpuMs.push(e.getQueryParameter(t,e.QUERY_RESULT)/1e6),e.deleteQuery(t),j.shift()}f.gpuMs.length>600&&f.gpuMs.splice(0,300),f.cpuMs.length>600&&f.cpuMs.splice(0,300)}const ot={frames:x,stats:f,get target(){return h},get shown(){return k},get failed(){return ue},view(e){return A?k:(e=Math.max(0,Math.min(x-1,Number(e)||0)),e>h+1e-6?le=1:e<h-1e-6&&(le=-1),h=e,Z=!1,ce(),et(),H?k:h)},shownFrame(){return H?k:h},poseAt:$e,draw:be,drawDepth:at,settled:tt,busy:()=>we(performance.now()),needsView:()=>Z,force(e){ee=e},debugView(e){X.uniforms.uDebug.value=e?1:0},has:e=>$(e)&&!W(e).poster,get depthTexture_(){return S},get target_(){return R},debug(){const e=performance.now();return F.map(t=>({k:t.k,poster:t.poster,presence:+E(t,e).toFixed(3),target:t.ptarget,frozen:t.frozen?t.frozen.f:null}))},dispose(){if(A)return;A=!0,rt(),D&&D.removeEventListener("load",ye);for(const t of F)t.tex.image=null,t.tex.dispose();S.dispose(),ie.dispose(),oe.dispose(),Ee.dispose(),ge.dispose(),X.dispose(),N&&N.dispose(),pe=null,T&&(T.dispose(),R.dispose());const e=d.getContext();for(const t of j)try{e.deleteQuery(t)}catch{}j.length=0}};return globalThis.__kitPlateStats=f,ot}export{vt as createPlate};
