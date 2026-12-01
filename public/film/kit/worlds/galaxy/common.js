import*as c from"three";const v="../../kit/worlds/galaxy/assets/",u=new Map;function x(t,r){if(!globalThis.__cgsSharedGL||globalThis.__cgsNoTexShare)return r();let n=u.get(t);if(!n){n={refs:0,pr:null};const e=n;n.pr=r().then(o=>{const a=o.dispose.bind(o);return o.__cgsKeep=!0,o.dispose=()=>{--e.refs>0||(u.get(t)===e&&u.delete(t),a())},o},o=>{throw u.get(t)===e&&u.delete(t),o}),u.set(t,n)}return n.refs++,n.pr}async function w(t,r,{mips:n=!0}={}){const e=await t.asset(v+r);return x("galaxy:"+e+":"+n,()=>h(e,n))}async function h(t,r){const n=new Image;n.decoding="async",n.src=t,await n.decode();const e=new c.Texture(n);return e.colorSpace=c.NoColorSpace,e.wrapS=c.RepeatWrapping,e.wrapT=c.ClampToEdgeWrapping,e.generateMipmaps=r,e.minFilter=r?c.LinearMipmapLinearFilter:c.LinearFilter,e.magFilter=c.LinearFilter,e.anisotropy=8,e.needsUpdate=!0,e}const d=`
vec3 acesFit(vec3 c) {
  const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c = IN * c;
  vec3 a = c * (c + 0.0245786) - 0.000090537;
  vec3 b = c * (0.983729 * c + 0.4329510) + 0.238081;
  return clamp(OUT * (a / b), 0.0, 1.0);
}
vec3 toSRGB(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
vec3 fromSRGB(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
uint pcgH(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
vec3 dither(vec2 fc) {
  uvec2 c = uvec2(fc);
  uint h = pcgH(c.x + pcgH(c.y + 913u));
  float a = float(h & 65535u) / 65535.0, b = float(h >> 16u) / 65535.0;
  return vec3((a + b - 1.0) / 255.0);
}
vec3 finish(vec3 hdr, float exposure, vec2 fc) {
  vec3 c = acesFit(hdr * exposure / 0.6);
  return toSRGB(c) + dither(fc);
}
`,M=`
in vec3 position;
out vec2 vNdc;
void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;function T(){const t=new c.BufferGeometry;return t.setAttribute("position",new c.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),t}function g(t,r=0,n=new c.Vector3(0,1,0)){const e=t.clone().normalize(),o=new c.Matrix4().lookAt(new c.Vector3,e,n),a=new c.Quaternion().setFromRotationMatrix(o);return r&&a.multiply(new c.Quaternion().setFromAxisAngle(new c.Vector3(0,0,-1),r)),a}function S(t,r,n=0){return g(r.clone().sub(t),n)}function b(t){const r=Math.max(-.4,Math.min(2,t??.6)),e=4600*(1/(.92*r+1.7)+1/(.92*r+.62))/100;let o,a,p;e<=66?o=1:o=Math.min(1,1.2929*Math.pow(e-60,-.1332)),e<=66?a=Math.max(0,Math.min(1,.3901*Math.log(e)-.6318)):a=Math.min(1,1.1299*Math.pow(e-60,-.0755)),e>=66?p=1:e<=19?p=0:p=Math.max(0,Math.min(1,.5432*Math.log(e-10)-1.1963));const l=s=>s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4);let i=[l(o),l(a),l(p)];const m=Math.max(...i);i=i.map(s=>s/m);const f=.2126*i[0]+.7152*i[1]+.0722*i[2];return i.map(s=>(.5*s+.5*f)/Math.max(.2,f)*.85)}export{v as BASE,M as FULL_VERT,d as GLSL_FINISH,b as bvToRGB,T as fullScreenTriangle,w as loadTexture,S as lookQuat,g as noseQuat,x as sharedTexture};
