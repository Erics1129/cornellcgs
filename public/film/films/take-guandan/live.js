import*as e from"three";const S=[.1,1.6,-.04],A=.38,T=.83,b=1.57;function Y(l,C,a,{count:u=360,radius:f=[5e-4,.0015],seed:w=41}={}){let c=w>>>0;const o=()=>(c=c*1664525+1013904223>>>0)/4294967296,x=a.anchors&&a.anchors.mouth||S,h=new Float32Array(u*4),p=new Float32Array(u*4),y=new Float32Array(u*3);for(let t=0;t<u;t++)h.set([o()*Math.PI*2,Math.sqrt(o())*.92,o(),o()],t*4),p.set([(o()-.5)*.16,.003+o()*.006,.35+o()*.9,f[0]+(f[1]-f[0])*o()**2],t*4);const n=new e.BufferGeometry;n.setAttribute("position",new e.BufferAttribute(y,3)),n.setAttribute("aSeed",new e.BufferAttribute(h,4)),n.setAttribute("aMove",new e.BufferAttribute(p,4)),n.boundingSphere=new e.Sphere(new e.Vector3,1e9);const i=new e.ShaderMaterial({uniforms:{uTime:{value:0},uRes:l.light.uResolution,uMouth:{value:new e.Vector3().fromArray(x)},uTan:{value:Math.tan(A)},uY:{value:new e.Vector2(T,b)},uCol:{value:new e.Color(1,.8,.56)},uGain:{value:1},uOn:{value:1}},vertexShader:`
      attribute vec4 aSeed; attribute vec4 aMove;
      uniform float uTime, uTan; uniform vec2 uRes, uY; uniform vec3 uMouth;
      varying float vA; varying float vGlow; varying float vSoft;
      void main() {
        float ph = aSeed.w * 6.2832;
        // height: a slow rise, wrapped over the stretch (fading in and out at its ends)
        float h01 = fract(aSeed.z + aMove.y * uTime / (uY.y - uY.x));
        float y = mix(uY.x, uY.y, h01) + 0.004 * sin(uTime * 0.7 + ph);
        float rCone = 0.163 + (uMouth.y - y) * uTan;
        float ang = aSeed.x + aMove.x * uTime + 0.08 * sin(uTime * 0.31 + ph * 1.3);
        float r = aSeed.y * rCone * (1.0 + 0.04 * sin(uTime * 0.53 + ph * 2.1));
        vec3 wp = vec3(uMouth.x + r * cos(ang), y, uMouth.z + r * sin(ang));
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        float d = max(1e-3, -mv.z);
        float px = 2.0 * aMove.w / d * projectionMatrix[1][1] * 0.5 * uRes.y;
        float ends = smoothstep(0.0, 0.12, h01) * (1.0 - smoothstep(0.86, 1.0, h01));
        float edge = 1.0 - smoothstep(0.72, 0.92, aSeed.y);
        vA = ends * edge * smoothstep(0.08, 0.3, d) * min(1.0, px * px / 2.25);
        vSoft = clamp((px - 2.0) / 10.0, 0.0, 1.0);
        // glint: a sharpened slow sine per mote; forward scatter looking up toward the lamp
        float g = pow(max(sin(uTime * aMove.z + ph * 3.0), 0.0), 14.0);
        float fwd = pow(max(dot(normalize(wp - cameraPosition), normalize(uMouth - wp)), 0.0), 4.0);
        vGlow = (0.45 + 1.9 * g) * (0.75 + 1.4 * fwd) * (1.0 + 0.6 * (y - uY.x) / (uY.y - uY.x));
        gl_PointSize = max(1.5, px) + 1.0;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      uniform vec3 uCol; uniform float uGain; uniform float uOn;
      varying float vA; varying float vGlow; varying float vSoft;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float disc = 1.0 - smoothstep(mix(0.45, 0.05, vSoft), 1.0, r);
        float a = vA * disc * mix(0.6, 0.22, vSoft) * uOn;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uCol * vGlow * uGain * a, a);
      }`,transparent:!0,depthWrite:!1,depthTest:!0,blending:e.CustomBlending,blendSrc:e.OneFactor,blendDst:e.OneMinusSrcAlphaFactor}),s=new e.Points(n,i);s.frustumCulled=!1,s.renderOrder=3;const M=l.add({object:s,dispose(){}});function d(t=0){const r=a.light&&a.light.color||[1,.8,.56],m=Math.max(r[0],r[1],r[2],.001);i.uniforms.uCol.value.setRGB(r[0]/m,r[1]/m*.98,r[2]/m*.95);const v=a.track&&a.track.sunAt?a.track.sunAt(Math.round(t)):null,g=v&&v.lamp!=null?v.lamp:1;i.uniforms.uOn.value=g,s.visible=g>.002}return d(),{setTime(t){i.uniforms.uTime.value=t},setFrame(t){d(t)},dispose(){l.remove(M),n.dispose(),i.dispose()}}}export{Y as createLive};
