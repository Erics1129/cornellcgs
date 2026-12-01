import*as e from"three";const k=[1,.5,.16],V=(c,v,f)=>{const d=Math.min(1,Math.max(0,(f-c)/(v-c)));return d*d*(3-2*d)},U=c=>c-Math.floor(c);function j(){return[]}function O(c){const v=c.map(t=>[t[0],t[2]]),f=[];let d=0;for(let t=0;t<v.length-1;t++){const o=v[t],a=v[t+1],l=Math.hypot(a[0]-o[0],a[1]-o[1]);f.push([o,a,d,l]),d+=l}return{length:d,at(t){t=Math.max(0,Math.min(d,t));for(const[o,a,l,n]of f)if(t<=l+n||a===v[v.length-1]){const i=n?(t-l)/n:0;return[o[0]+(a[0]-o[0])*i,o[1]+(a[1]-o[1])*i,(a[0]-o[0])/(n||1),(a[1]-o[1])/(n||1)]}return[v[0][0],v[0][1],1,0]}}}const P=.26;function _(c,v,f=16){const t=f*40*2,o=new Float32Array(t*3),a=new Float32Array(t*4),l=new Float32Array(t*4),n=[];for(let S=0;S<f;S++)for(let b=0;b<39;b++){const r=(S*40+b)*2;n.push(r,r+1,r+2,r+1,r+3,r+2)}const i=new e.BufferGeometry;i.setAttribute("position",new e.BufferAttribute(o,3)),i.setAttribute("aInfo",new e.BufferAttribute(a,4)),i.setAttribute("aCol",new e.BufferAttribute(l,4)),i.setIndex(n),i.setDrawRange(0,0),i.boundingSphere=new e.Sphere(new e.Vector3,1e9);const p=new e.ShaderMaterial({uniforms:{uCol:{value:new e.Vector3(...k)},uGain:{value:1}},vertexShader:"attribute vec4 aInfo; attribute vec4 aCol; varying vec4 vI; varying vec4 vC; void main() { vI = aInfo; vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`varying vec4 vI; varying vec4 vC; uniform vec3 uCol; uniform float uGain;
      void main() {
        float along = clamp(vI.y, 0.0, 1.0), x = vI.x * ${P.toFixed(3)};                 // metres across the trace
        float cw = max(0.008, vC.w * 0.2);                                                 // the core: a fifth of the pulse's width
        float core = exp(-pow(x / cw, 2.0)), glow = exp(-pow(x / (cw * 3.3), 2.0)) * 0.45, haze = exp(-pow(x / (cw * 10.0), 2.0)) * 0.2;
        float head = exp(-pow((1.0 - along) / 0.06, 2.0)) * exp(-pow(x / 0.05, 2.0)) * 0.6;
        float front = 1.0 - smoothstep(0.97, 1.0, along);
        // premultiplied "over" (the stage composites the players that way): a bright core the trace's own width,
        // light scattered in the mask round it, a brighter head; the tail fades behind
        float a = min(0.95, (core * 0.9 + glow + haze) * pow(along, 1.5) + head) * front * vI.w * uGain;
        if (a < 0.003) discard;
        vec3 c = mix(vC.rgb, vec3(1.0, 0.93, 0.8), clamp(core * along * 0.8 + head * 1.2, 0.0, 1.0)) * 1.1;
        gl_FragColor = vec4(c * a, a);
      }`,transparent:!0,depthWrite:!1,depthTest:!0,blending:e.CustomBlending,blendSrc:e.OneFactor,blendDst:e.OneMinusSrcAlphaFactor,side:e.DoubleSide});p.transparent=!1;const u=new e.Mesh(i,p);u.frustumCulled=!1,u.renderOrder=-1011;const s=c.add({object:u,dispose(){}});function x(S){let b=0;for(const r of S){if(b>=f||!(r.a>.002))continue;const m=v.get(r.route);if(!m)continue;const h=r.length||.8,A=r.dir===-1?-1:1,y=A>0?r.s*(m.length+h):m.length-r.s*(m.length+h);for(let w=0;w<40;w++){const M=w/39,F=A>0?y-h*(1-M):y+h*(1-M),B=F>=0&&F<=m.length?1:0,[T,z,I,E]=m.at(F),L=-E,R=I;for(let C=0;C<2;C++){const g=(b*40+w)*2+C,G=C?1:-1;o[g*3]=T+L*P*G,o[g*3+1]=.0045,o[g*3+2]=z+R*P*G,a[g*4]=G,a[g*4+1]=M,a[g*4+2]=0,a[g*4+3]=B*r.a,l[g*4]=r.c[0],l[g*4+1]=r.c[1],l[g*4+2]=r.c[2],l[g*4+3]=r.w}}b++}i.attributes.position.needsUpdate=!0,i.attributes.aInfo.needsUpdate=!0,i.attributes.aCol.needsUpdate=!0,i.setDrawRange(0,b*39*6)}return{set:x,material:p,dispose(){c.remove(s),i.dispose(),p.dispose()}}}function D(c,v,{count:f=420,size:d=5,radius:t=[.0015,.004],drift:o=.03,seed:a=11}={}){let l=a>>>0;const n=()=>(l=l*1664525+1013904223>>>0)/4294967296,i=new Float32Array(f*4),p=new Float32Array(f*4),u=new Float32Array(f*3);for(let m=0;m<f;m++){i.set([n(),n(),n(),n()],m*4);const h=n()*Math.PI*2;p.set([Math.cos(h)*o*(.3+n()),(n()-.35)*o*.5,Math.sin(h)*o*(.3+n()),t[0]+(t[1]-t[0])*n()**2],m*4)}const s=new e.BufferGeometry;s.setAttribute("position",new e.BufferAttribute(u,3)),s.setAttribute("aSeed",new e.BufferAttribute(i,4)),s.setAttribute("aMove",new e.BufferAttribute(p,4)),s.boundingSphere=new e.Sphere(new e.Vector3,1e9);const x=new e.ShaderMaterial({uniforms:{uTime:{value:0},uL:{value:d},uRes:c.light.uResolution,uSun:{value:new e.Vector3(0,1,0)},uSunCol:{value:new e.Color(1,1,1)},uAmb:{value:new e.Color(.4,.42,.48)}},vertexShader:`
      attribute vec4 aSeed; attribute vec4 aMove;
      uniform float uTime, uL; uniform vec2 uRes; uniform vec3 uSun;
      varying float vA; varying float vPhase; varying float vSoft;
      void main() {
        float ph = aSeed.w * 6.2832;
        vec3 q = aSeed.xyz * uL + aMove.xyz * uTime + 0.025 * vec3(sin(uTime * 0.61 + ph), sin(uTime * 0.47 + ph * 1.7), cos(uTime * 0.53 + ph * 2.3));
        vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec3 centre = cameraPosition + fwd * (0.42 * uL);
        vec3 rel = mod(q - centre + 0.5 * uL, uL) - 0.5 * uL;
        vec3 wp = centre + rel;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        float d = max(1e-3, -mv.z);
        float px = 2.0 * aMove.w / d * projectionMatrix[1][1] * 0.5 * uRes.y;
        float edge = 1.0 - smoothstep(0.3, 0.48, max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / uL);
        vA = edge * smoothstep(0.12, 0.45, d) * min(1.0, px * px / 2.25);
        vSoft = clamp((px - 2.0) / 10.0, 0.0, 1.0);
        vPhase = 0.6 + 1.4 * pow(max(dot(normalize(wp - cameraPosition), uSun), 0.0), 5.0);
        gl_PointSize = max(1.5, px) + 1.0;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      uniform vec3 uSunCol, uAmb;
      varying float vA; varying float vPhase; varying float vSoft;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float disc = 1.0 - smoothstep(mix(0.45, 0.05, vSoft), 1.0, r);
        vec3 c = uSunCol * vPhase + uAmb * 0.5;
        float a = vA * disc * mix(0.62, 0.24, vSoft);
        if (a < 0.002) discard;
        gl_FragColor = vec4(c * a, a);
      }`,transparent:!0,depthWrite:!1,depthTest:!0,blending:e.CustomBlending,blendSrc:e.OneFactor,blendDst:e.OneMinusSrcAlphaFactor}),S=new e.Points(s,x);S.frustumCulled=!1,x.transparent=!1,S.renderOrder=-1016;const b=c.add({object:S,dispose(){}});function r(){const m=v.light;x.uniforms.uSun.value.fromArray(m.dir).normalize();const h=m.color,A=Math.max(h[0],h[1],h[2],.001),y=Math.min(1,A);x.uniforms.uSunCol.value.setRGB(h[0]/A*y,h[1]/A*y,h[2]/A*y);const w=m.ambient,M=Math.max(w[0],w[1],w[2],.001);x.uniforms.uAmb.value.setRGB(w[0]/M,w[1]/M,w[2]/M)}return r(),{setTime(m){x.uniforms.uTime.value=m},light:r,dispose(){c.remove(b),s.dispose(),x.dispose()}}}function W(c,v,f){const d=new Map((f.track&&f.track.routes||[]).map(u=>[u.name,O(u.points)])),t=_(c,d),o=D(c,f,{count:130});let a=0,l=0,n=null;const i=u=>{const s=new e.Color(u||"#FFC27A");return[s.r,s.g,s.b]};function p(){const u=n?n.map(s=>({route:s.route,s:s.u??0,dir:s.dir,length:s.length,a:Math.min(1.5,(s.intensity??4)/8),c:i(s.colour),w:s.width||.06})):j(a,l);t.set(u)}return{setTime(u){l=Number(u)||0,o.setTime(l),p()},setFrame(u){a=Number(u)||0,o.light(),p()},setPulses(u){n=Array.isArray(u)?u:null,p()},routes:[...d.keys()],dispose(){t.dispose(),o.dispose()}}}export{W as createLive};
