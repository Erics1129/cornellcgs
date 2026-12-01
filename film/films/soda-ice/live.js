import*as e from"three";function y(s,w,n,{count:u=240,box:p=.05,seed:h=12}={}){let v=h>>>0;const a=()=>(v=v*1664525+1013904223>>>0)/4294967296,b=n.anchors&&n.anchors.surface?n.anchors.surface[1]:.07,c=new Float32Array(u*4),f=new Float32Array(u*2),g=new Float32Array(u*3);for(let t=0;t<u;t++){const o=5e-5+16e-5*a()**2.4;c.set([a(),a(),a(),a()],t*4),f.set([o,.0035+.012*(o/35e-5)**.85],t*2)}const r=new e.BufferGeometry;r.setAttribute("position",new e.BufferAttribute(g,3)),r.setAttribute("aSeed",new e.BufferAttribute(c,4)),r.setAttribute("aBub",new e.BufferAttribute(f,2)),r.boundingSphere=new e.Sphere(new e.Vector3,1e9);const i=new e.ShaderMaterial({uniforms:{uTime:{value:0},uL:{value:p},uYs:{value:b},uRes:s.light.uResolution,uSun:{value:new e.Vector3(0,1,0)},uSunCol:{value:new e.Color(1,.8,.6)}},vertexShader:`
      attribute vec4 aSeed; attribute vec2 aBub;
      uniform float uTime, uL, uYs; uniform vec2 uRes; uniform vec3 uSun;
      varying float vA; varying float vLit; varying float vPx;
      void main() {
        float ph = aSeed.w * 6.2832;
        vec3 q = aSeed.xyz * uL + vec3(0.0004 * sin(uTime * 2.1 + ph), aBub.y * uTime, 0.0004 * cos(uTime * 1.7 + ph * 1.3));
        vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec3 centre = cameraPosition + fwd * (0.42 * uL);
        vec3 rel = mod(q - centre + 0.5 * uL, uL) - 0.5 * uL;
        vec3 wp = centre + rel;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        float d = max(1e-4, -mv.z);
        float px = 2.0 * aBub.x / d * projectionMatrix[1][1] * 0.5 * uRes.y;
        float edge = 1.0 - smoothstep(0.32, 0.48, max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / uL);
        float under = 1.0 - smoothstep(uYs - 0.0012, uYs - 0.0002, wp.y);    // none in the air above the cola
        vA = 0.7 * edge * under * smoothstep(0.012, 0.022, d) * min(1.0, px * px / 4.0);
        vLit = 0.55 + 1.3 * pow(max(dot(normalize(wp - cameraPosition), uSun), 0.0), 3.0);
        vPx = px;
        gl_PointSize = max(2.0, px) + 1.0;
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      uniform vec3 uSunCol;
      varying float vA; varying float vLit; varying float vPx;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        // a bubble in cola: a bright rim (light bent round its edge), a clear middle, a small glint up and to the light
        float rim = smoothstep(0.55, 0.85, r) * (1.0 - smoothstep(0.88, 1.0, r));
        float glint = 1.0 - smoothstep(0.0, 0.22, length(gl_PointCoord - vec2(0.38, 0.32)));
        float small = 1.0 - smoothstep(2.0, 6.0, vPx);                     // tiny ones are just a warm point
        float body = mix(rim * 0.9 + glint * 0.8, 1.0 - smoothstep(0.3, 1.0, r), small);
        float a = vA * body * 0.85;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uSunCol * vLit * a, a);
      }`,transparent:!0,depthWrite:!1,depthTest:!0,blending:e.CustomBlending,blendSrc:e.OneFactor,blendDst:e.OneMinusSrcAlphaFactor}),l=new e.Points(r,i);l.frustumCulled=!1,l.renderOrder=3;const x=s.add({object:l,dispose(){}});function d(){const t=n.light;if(!t)return;i.uniforms.uSun.value.fromArray(t.dir).normalize();const o=t.color,m=Math.max(o[0],o[1],o[2],.001);i.uniforms.uSunCol.value.setRGB(o[0]/m,o[1]/m*.86,o[2]/m*.7)}return d(),{setTime(t){i.uniforms.uTime.value=t},setFrame(){d()},dispose(){s.remove(x),r.dispose(),i.dispose()}}}export{y as createLive};
