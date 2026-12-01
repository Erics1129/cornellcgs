import*as e from"three";import{SPECK_GROUND as I,SPECKS as Z}from"../../kit/seams.js";import{GLSL_COMMON as X,GLSL_FRAG as Y}from"../../kit/actors/core.js";const Q="void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",ee=`
uniform sampler2D uTex; uniform vec2 uRes; uniform vec4 uMap; uniform float uK; uniform float uSharp; uniform float uBias;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes * uMap.xy + uMap.zw;
  vec3 sharp = texture2D(uTex, uv).rgb;
  vec3 c = uSharp >= 0.999 ? sharp : mix(texture2D(uTex, uv, uBias).rgb, sharp, uSharp);
  gl_FragColor = vec4(c, uK);
}`,H=1.03;function ie(u,{groundScene:v,poster:a}){const i=u.renderer,s=new e.BufferGeometry;s.setAttribute("position",new e.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const r=new e.OrthographicCamera(-1,1,1,-1,0,1),w={transparent:!1,depthTest:!1,depthWrite:!1,blending:e.CustomBlending,blendSrc:e.SrcAlphaFactor,blendDst:e.OneMinusSrcAlphaFactor,blendSrcAlpha:e.ZeroFactor,blendDstAlpha:e.OneFactor},c=()=>{const t=new e.ShaderMaterial({vertexShader:Q,fragmentShader:ee,uniforms:{uTex:{value:null},uRes:{value:new e.Vector2(1,1)},uMap:{value:new e.Vector4(1,1,0,0)},uK:{value:0},uSharp:{value:1},uBias:{value:5}},...w}),o=new e.Mesh(s,t);o.frustumCulled=!1;const n=new e.Scene;return n.add(o),{m:t,scene:n}},l=c(),g=c(),M=`
uniform sampler2D uTex; uniform vec2 uRes; uniform vec4 uMap; uniform float uK; uniform float uGain;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes * uMap.xy + uMap.zw;
  vec3 deep = texture2D(uTex, uv, 5.5).rgb;
  gl_FragColor = vec4(mix(vec3(1.0), min(vec3(1.0), deep * uGain), uK), 1.0);
}`,B=new e.ShaderMaterial({vertexShader:Q,fragmentShader:M,uniforms:{uTex:{value:null},uRes:{value:new e.Vector2(1,1)},uMap:{value:new e.Vector4(1,1,0,0)},uK:{value:0},uGain:{value:2.4}},transparent:!1,depthTest:!1,depthWrite:!1,blending:e.CustomBlending,blendSrc:e.DstColorFactor,blendDst:e.ZeroFactor,blendSrcAlpha:e.ZeroFactor,blendDstAlpha:e.OneFactor}),D=new e.Mesh(s,B);D.frustumCulled=!1;const x={m:B,scene:new e.Scene};x.scene.add(D);const p=document.createElement("canvas"),A=new e.CanvasTexture(p);A.colorSpace=e.NoColorSpace,A.generateMipmaps=!1,A.minFilter=A.magFilter=e.LinearFilter,l.m.uniforms.uTex.value=A;function F(){if(p.width===4)return;const t=4,o=1024;p.width=t,p.height=o;const n=p.getContext("2d"),h=n.createLinearGradient(0,0,0,o);h.addColorStop(0,I.top),h.addColorStop(1,I.bottom),n.fillStyle=h,n.fillRect(0,0,t,o);const b=n.createLinearGradient(0,o*.62,0,o);b.addColorStop(0,"rgba(232,170,96,0)"),b.addColorStop(1,I.sand),n.fillStyle=b,n.fillRect(0,o*.62,t,o*.38),A.needsUpdate=!0}const f=new e.Texture;f.colorSpace=e.NoColorSpace,f.generateMipmaps=!0,f.minFilter=e.LinearMipmapLinearFilter,f.magFilter=e.LinearFilter,f.wrapS=f.wrapT=e.ClampToEdgeWrapping;let z=!1;const C=new e.Color(0,.05,.15);a&&a.decode().then(()=>{f.image=a,f.needsUpdate=!0,z=!0;try{const t=document.createElement("canvas");t.width=64,t.height=36;const o=t.getContext("2d");o.drawImage(a,0,0,64,36);const n=o.getImageData(0,0,64,36).data,h=32,b=36*(.5+.12/H),G=36*.14;let O=0,W=0,k=0,_=0;for(let E=0;E<36;E++)for(let N=0;N<64;N++){if(Math.hypot(N+.5-h,E+.5-b)>G)continue;const j=(E*64+N)*4;O+=Math.pow(n[j]/255,2.2),W+=Math.pow(n[j+1]/255,2.2),k+=Math.pow(n[j+2]/255,2.2),_++}_&&C.setRGB(O/_,W/_,k/_),t.width=t.height=1}catch{}}).catch(()=>{}),g.m.uniforms.uTex.value=f,x.m.uniforms.uTex.value=f;function S(t,o,n){const h=t/o,b=16/9;let G=1,O=1;return h>b?O=b/h:G=h/b,G/=H,O/=H,n.set(G,O,(1-G)/2,(1-O)/2)}let T=0,m=0,d=0,P=1,R=null;function L(t,o,n){T>=.9999||m>=.9999&&P>=.9999&&z?(t.setRenderTarget(null),t.setClearColor(0,1),t.clear(!0,!0,!0)):(R(t,o,n),t.setRenderTarget(null),t.autoClear=!1,v&&t.render(v,o)),K(t,n),t.setRenderTarget(null),t.autoClear=!1}function K(t,o){const n=o.bw,h=o.bh;T>0&&(F(),l.m.uniforms.uRes.value.set(n,h),l.m.uniforms.uK.value=T,t.render(l.scene,r)),(m>0||d>0)&&z&&(x.m.uniforms.uRes.value.set(n,h),S(o.width,o.height,x.m.uniforms.uMap.value),x.m.uniforms.uK.value=d,d>0&&t.render(x.scene,r),g.m.uniforms.uRes.value.set(n,h),S(o.width,o.height,g.m.uniforms.uMap.value),g.m.uniforms.uK.value=m,g.m.uniforms.uSharp.value=P,m>0&&t.render(g.scene,r))}let y=null;const V=new e.Vector2;function $(t,o){if(y)return;const n=new e.BufferGeometry;n.setAttribute("position",new e.BufferAttribute(new Float32Array(9),3));const h=new e.MeshBasicMaterial({colorWrite:!1,depthWrite:!1,depthTest:!1});y=new e.Mesh(n,h),y.frustumCulled=!1,y.renderOrder=-1e6,y.onBeforeRender=(b,G,O)=>{t&&t(),b.getDrawingBufferSize(V);const W={width:V.x,height:V.y,bw:V.x,bh:V.y},k=b.autoClear;b.autoClear=!1,v&&T<.9999&&!(m>=.9999&&P>=.9999&&z)&&b.render(v,O),K(b,W),o&&o(b,O),b.autoClear=k},u.shadows.object.parent.add(y)}function J(){u.backdrop!==L&&(R=u.backdrop,u.setBackdrop(L))}let U=1;const q=u.shadows.cast;return u.shadows.cast=function(t,o,n,h={}){if(!(U<=.001))return q.call(this,t,o,n,{...h,opacity:(h.opacity??1)*U})},{install:J,outTex:f,plateMean:C,get outReady(){return z},set(t,o,n=1,h=0){T=Math.max(0,Math.min(1,t)),m=Math.max(0,Math.min(1,o)),P=Math.max(0,Math.min(1,n)),d=Math.max(0,Math.min(1,h)),U=(1-T)*(1-m)},plateMap(t,o,n){return S(t,o,n)},installFilm:$,uninstallFilm(){y&&(y.removeFromParent(),y.geometry.dispose(),y.material.dispose(),y=null)},dispose(){y&&(y.removeFromParent(),y.geometry.dispose(),y.material.dispose(),y=null),u.backdrop===L&&R&&u.setBackdrop(R),u.shadows.cast=q,s.dispose(),l.m.dispose(),g.m.dispose(),B.dispose(),A.dispose(),f.dispose(),p.width=p.height=1}}}const te=`
attribute vec4 aSpeck;   // r (fraction of the window height), a, warm, depth at p = 0
attribute vec3 aDrift;   // sink speed (m/s), sway phase, sway amount
uniform float uT, uH, uDpr, uP0, uK, uSettle;
varying float vA; varying float vWarm;
void main() {
  float t = uT;
  float sink = aDrift.x * (1.0 - exp(-t / 1.6)) * 1.6;          // settling: quick at first, then slow
  vec3 p = position + vec3(0.06 * (sin(t * 0.8 + aDrift.y) - sin(aDrift.y)) * aDrift.z, -sink, 0.04 * (sin(t * 0.6 + aDrift.y * 1.7) - sin(aDrift.y * 1.7)) * aDrift.z);   // exactly in place at p = 0
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = max(0.05, -mv.z);
  float R = max(0.7, aSpeck.x * uH);                            // the shared frame's radius, CSS px
  float scale = (projectionMatrix[1][1] / uP0) * (aSpeck.w / d);
  gl_PointSize = max(1.0, 2.0 * 2.4 * R * scale * uDpr);
  gl_Position = projectionMatrix * mv;
  vA = aSpeck.y * uK * mix(1.0, 0.55, uSettle);
  vWarm = aSpeck.z;
}`,re=`
varying float vA; varying float vWarm;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r >= 1.0) discard;
  vec3 c0 = vWarm > 0.5 ? vec3(255.0, 236.0, 200.0) / 255.0 : vec3(236.0, 250.0, 255.0) / 255.0;
  vec3 c1 = vWarm > 0.5 ? vec3(255.0, 220.0, 170.0) / 255.0 : vec3(210.0, 240.0, 255.0) / 255.0;
  vec3 c = r < 0.4 ? mix(c0, c1, r / 0.4) : mix(c1, vec3(1.0), (r - 0.4) / 0.6);
  float a = r < 0.4 ? mix(1.0, 0.5, r / 0.4) : mix(0.5, 0.0, (r - 0.4) / 0.6);
  gl_FragColor = vec4(c * a * vA, 1.0);
}`;function ue(u,{pose:v,fov:a,aspect:i,heightAt:s,own:r=!1}){const w=Z.length,c=new Float32Array(w*3),l=new Float32Array(w*4),g=new Float32Array(w*3),M=new e.Quaternion().fromArray(v.q),B=new e.Vector3().fromArray(v.p),D=Math.tan(a*Math.PI/360),x=new e.Vector3,p=new e.Vector3,A=(m,d)=>{const P=Math.sin(m*127.1+d*311.7)*43758.5453;return P-Math.floor(P)};Z.forEach((m,d)=>{let R=.9+(1-Math.min(1,(m.r-.0016)/.0052))*5.2+A(d,1)*1.4;x.set((2*m.x-1)*D*i,(1-2*m.y)*D,-1).applyQuaternion(M);for(let L=1;L<=40;L++){const K=R*L/40;p.copy(B).addScaledVector(x,K);const y=s(p.x,p.z);if(y!=null&&p.y<y+.08){R=Math.max(.6,K*.85);break}}p.copy(B).addScaledVector(x,R),c.set([p.x,p.y,p.z],d*3),l.set([m.r,m.a,m.warm?1:0,R],d*4),g.set([.05+.12*A(d,2),A(d,3)*6.283,.4+.6*A(d,4)],d*3)});const F=new e.BufferGeometry;F.setAttribute("position",new e.BufferAttribute(c,3)),F.setAttribute("aSpeck",new e.BufferAttribute(l,4)),F.setAttribute("aDrift",new e.BufferAttribute(g,3));const f={uT:{value:0},uH:{value:720},uDpr:{value:1},uP0:{value:1/D},uK:{value:1},uSettle:{value:0}},z=new e.ShaderMaterial({vertexShader:te,fragmentShader:re,uniforms:f,transparent:!0,depthWrite:!1,depthTest:!0,blending:e.CustomBlending,blendSrc:e.OneFactor,blendDst:e.OneFactor,blendSrcAlpha:e.ZeroFactor,blendDstAlpha:e.OneFactor}),C=new e.Points(F,z);C.frustumCulled=!1,C.renderOrder=4;const S=r?new e.Scene:null;S&&S.add(C);const T=S?null:u.add({object:C,dispose(){}});return{draw(m,d){S&&C.visible&&m.render(S,d)},set({t:m,H:d,dpr:P,k:R,settle:L}){f.uT.value=m,f.uH.value=d,f.uDpr.value=P,f.uK.value=R,f.uSettle.value=L,C.visible=R>.001},dispose(){T?u.remove(T):S.remove(C),F.dispose(),z.dispose()}}}function le(u,{off:v,count:a=520,size:i=5,radius:s=[.0012,.0036],drift:r=.035,seed:w=23}){let c=w>>>0;const l=()=>(c=c*1664525+1013904223>>>0)/4294967296,g=new Float32Array(a*4),M=new Float32Array(a*4),B=new Float32Array(a*3);for(let F=0;F<a;F++){g.set([l(),l(),l(),l()],F*4);const f=l()*Math.PI*2;M.set([.03+Math.cos(f)*r*(.2+.4*l()),-.008-.012*l(),.012+Math.sin(f)*r*(.2+.4*l()),s[0]+(s[1]-s[0])*l()**2],F*4)}const D=new e.BufferGeometry;D.setAttribute("position",new e.BufferAttribute(B,3)),D.setAttribute("aSeed",new e.BufferAttribute(g,4)),D.setAttribute("aMove",new e.BufferAttribute(M,4)),D.boundingSphere=new e.Sphere(new e.Vector3,1e9);const x=new e.ShaderMaterial({uniforms:{uTime:{value:0},uL:{value:i},uRes:u.light.uResolution,uSun:{value:new e.Vector3(0,1,0)},uSunCol:{value:new e.Color(1,1,1)},uAmb:{value:new e.Color(.4,.42,.48)},uOff:{value:new e.Vector3(v[0],v[1],v[2])},uK:{value:0}},vertexShader:`
      attribute vec4 aSeed; attribute vec4 aMove;
      uniform float uTime, uL; uniform vec2 uRes; uniform vec3 uSun; uniform vec3 uOff;
      varying float vA; varying float vPhase; varying float vSoft;
      void main() {
        float ph = aSeed.w * 6.2832;
        vec3 q = aSeed.xyz * uL + aMove.xyz * uTime + 0.025 * vec3(sin(uTime * 0.61 + ph), sin(uTime * 0.47 + ph * 1.7), cos(uTime * 0.53 + ph * 2.3));
        vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec3 centre = (cameraPosition - uOff) + fwd * (0.42 * uL);
        vec3 rel = mod(q - centre + 0.5 * uL, uL) - 0.5 * uL;
        vec3 wp = centre + rel + uOff;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        float d = max(1e-3, -mv.z);
        float px = 2.0 * aMove.w / d * projectionMatrix[1][1] * 0.5 * uRes.y;
        float edge = 1.0 - smoothstep(0.3, 0.48, max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / uL);
        vA = edge * smoothstep(0.12, 0.45, d) * min(1.0, px * px / 2.25);
        vSoft = clamp((px - 2.0) / 10.0, 0.0, 1.0);
        vPhase = 0.7 + 1.6 * pow(max(dot(normalize(wp - cameraPosition), uSun), 0.0), 5.0);
        gl_PointSize = max(1.5, px) + 1.0;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      uniform vec3 uSunCol, uAmb; uniform float uK;
      varying float vA; varying float vPhase; varying float vSoft;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float disc = 1.0 - smoothstep(mix(0.45, 0.05, vSoft), 1.0, r);
        vec3 c = (uSunCol * vPhase * 0.55 + uAmb * 0.5) * vec3(0.75, 0.88, 1.0);
        float a = vA * disc * mix(0.6, 0.22, vSoft) * uK;
        if (a < 0.002) discard;
        gl_FragColor = vec4(c * a, a);
      }`,transparent:!0,depthWrite:!1,depthTest:!0,blending:e.CustomBlending,blendSrc:e.OneFactor,blendDst:e.OneMinusSrcAlphaFactor}),p=new e.Points(D,x);p.frustumCulled=!1,p.renderOrder=3;const A=u.add({object:p,dispose(){}});return{set({t:F,k:f,light:z,off:C}){if(x.uniforms.uTime.value=F,x.uniforms.uK.value=f,p.visible=f>.001,C&&x.uniforms.uOff.value.set(C[0],C[1],C[2]),z){x.uniforms.uSun.value.fromArray(z.dir).normalize();const S=z.color,T=Math.max(S[0],S[1],S[2],.001),m=Math.min(1,T);x.uniforms.uSunCol.value.setRGB(S[0]/T*m,S[1]/T*m,S[2]/T*m);const d=z.ambient,P=Math.max(d[0],d[1],d[2],.001);x.uniforms.uAmb.value.setRGB(d[0]/P,d[1]/P,d[2]/P)}},dispose(){u.remove(A),D.dispose(),x.dispose()}}}const oe=new Set(["uPlate","uPlateOn","uPlateMap","uResolution","uPx","uLineScale","uStyle"]);function se(u){const v={};for(const[a,i]of Object.entries(u.light)){if(oe.has(a))continue;const s=i&&i.value;v[a]=s&&typeof s.clone=="function"?s.clone():s}return v}function ce(u,v,a,i){for(const[s,r]of Object.entries(v)){const w=u.light[s],c=a[s];w&&(r&&typeof r.lerpColors=="function"&&c?w.value.lerpColors(r,c,i):r&&r.isVector3&&c||r&&r.isVector2&&c||r&&r.isVector4&&c?w.value.lerpVectors(r,c,i):typeof r=="number"&&typeof c=="number"&&(w.value=r+(c-r)*i))}}function fe(u,v){const a=v.look||{},i=Array.isArray(v.sun)?v.sun[0]:v.sun,s=(l,g)=>i&&i[l]!=null?i[l]:a[l]!=null?a[l]:g;u.setSun({dir:i.dir,color:i.color,ambient:i.ambient},{key:s("key",1),rim:s("rim",1),hue:s("hue",.22),shade:s("shade",.76),shadeColor:s("shadeColor",null)});const r=a.haze?Array.isArray(a.haze)?{color:a.haze[0],density:a.haze[1]}:a.haze:null,w=i.hazeColor||r&&r.color||null,c=i.hazeDensity!=null?i.hazeDensity:r&&r.density||0;if((r||i.hazeColor||i.hazeDensity!=null)&&u.setHaze(w,c),a.bounce){const l=Array.isArray(a.bounce)?{color:a.bounce[0],amount:a.bounce[1]}:a.bounce;u.setBounce(l.color,l.amount??.08)}return{dir:i.dir,color:i.color,ambient:i.ambient}}function de(u,{off:v,bell:a=[0,-42.8,-2]}){const i=new e.Color("#D8CDB4"),s=Array.from({length:6},()=>new e.Vector3),r=new e.ShaderMaterial({uniforms:{...u.light,uTint:{value:i},uGlowP:{value:s.map(M=>M.clone().set(0,-100,0))},uGlowC:{value:s},uK:{value:0}},vertexShader:`
varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * viewMatrix * wp; }`,fragmentShader:`${X}
${Y}
uniform vec3 uTint; uniform vec3 uGlowP[6]; uniform vec3 uGlowC[6]; uniform float uK;
varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  float twist = 0.85 + 0.15 * sin((vUv.x * 3.0 + vWorld.y * 160.0) * 6.2832);
  vec3 col = lightPlayer(uTint * twist, N, V, 1.0, 0.2, 0.5, 0.6);
  for (int i = 0; i < 6; i++) { vec3 d = uGlowP[i] - vWorld; float r2 = dot(d, d); col += uGlowC[i] * uTint * max(dot(N, normalize(d)), 0.0) / (1.0 + r2 * 3.0) * 0.8; }
  col = haze(shoulder(col), length(cameraPosition - vWorld));
  gl_FragColor = linearToOutputTexel(vec4(col, 1.0));
  gl_FragColor.a = uK;
}`,transparent:!0,depthWrite:!1}),w=new e.CylinderGeometry(.0055,.0055,44,8,1).translate(0,22,0),c=new e.Mesh(w,r),l=M=>c.position.set(a[0]+M[0],a[1]+.06+M[1],a[2]+M[2]);l(v);const g=u.add({object:c,dispose(){}});return{set({k:M,off:B}){r.uniforms.uK.value=M,c.visible=M>.001,B&&l(B)},dispose(){u.remove(g),w.dispose(),r.dispose()}}}export{de as createDeepLine,le as createDeepSnow,ie as createSeams,ue as createSpecks,fe as deepLight,se as snapLight,ce as writeLight};
