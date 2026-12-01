import{beat as E,clamp as x,smoothstep as b}from"../../kit/ease.js";const j=`
.di-inst{position:absolute;left:6.6%;top:61%;width:42%;z-index:4;padding-left:.95em;pointer-events:auto}
.di-inst .di-vline{position:absolute;left:0;top:.15em;bottom:.2em;width:1px;background:currentColor;opacity:.55}
.di-inst .di-glint{position:absolute;display:block;background:currentColor;opacity:0;border-radius:1px}
.di-inst .di-vline .di-glint{left:-.5px;width:2px;height:2.6em;top:0}
.di-inst .di-hline .di-glint{top:-.5px;height:2px;width:4em;left:0}
.di-inst .di-hline{position:relative;height:1px;background:currentColor;opacity:.45;margin:.7em 0 .72em}
.di-inst .di-head{font-size:2.9em;line-height:.98;margin:.12em 0 0;letter-spacing:-.022em;font-weight:500}
.di-inst .di-head .w{display:inline-block;will-change:transform}
.di-inst .di-say{font-size:1.1em;line-height:1.36;margin:0;max-width:24em;font-weight:520}
.di-inst .di-say .br{display:block;height:0}
.di-inst .di-say .w{display:inline-block;will-change:transform}
.di-read{display:grid;grid-template-columns:auto auto auto;justify-content:start;margin:0 0 .9em}
.di-read > div{padding:0 1.05em;border-left:1px solid rgb(251 248 241 / .28);cursor:default}
.di-read > div:first-child{padding-left:0;border-left:0}
.di-read b{display:block;font:600 .74em/1.25 var(--cgs-sans);letter-spacing:.06em;text-transform:uppercase;padding-bottom:.42em;white-space:nowrap;
  font-variant-numeric:tabular-nums;background:linear-gradient(currentColor,currentColor) 0 100% / 100% var(--di-r,1px) no-repeat}
.di-read > div:hover b{--di-r:2.5px}
.di-read .num{display:inline-block;min-width:1.7em;text-align:right}
`,D="We’re gonna have fun at meetings! No experience needed, just drop in like the ice.";function R(q,$){const y=document.createElement("style");y.textContent=j;const e=document.createElement("div");e.className="di-inst cgs-photo",e.innerHTML=`
    <div class="di-vline"><i class="di-glint"></i></div>
    <span class="cgs-label">Meetings</span>
    <h2 class="cgs-display di-head"><span class="w">Drop</span> <span class="w">in.</span></h2>
    <div class="di-hline"><i class="di-glint"></i></div>
    <div class="di-read"><div><b>Depth <span class="num">0</span> mm</b></div><div><b>Ice 3 cm</b></div><div><b>Cube 1.4 cm</b></div></div>
    <p class="cgs-title di-say"></p>`,q.append(y,e);const m=e.querySelector(".di-say");D.split(" ").forEach((a,u,s)=>{const l=document.createElement("span");if(l.className="w",l.textContent=a,m.append(l),a==="meetings!"){const r=document.createElement("span");r.className="br",m.append(" ",r)}else u<s.length-1&&m.append(" ")});const I=[...e.querySelectorAll(".di-head .w")],N=[...m.querySelectorAll(".w")],v=e.querySelector(".di-vline"),w=e.querySelector(".di-hline"),P=e.querySelector(".di-read .num"),W=e.querySelector(".cgs-label"),z=e.querySelector(".di-read"),M=a=>{a.style.transform="",a.style.opacity=""};let k="";function A(a,u){const s=$.reduced,l=Math.max(0,Math.round(u)),r=String(l);r!==k&&(P.textContent=r,k=r);const C=s?1:E(a,.015,.1),S=s?1:E(a,.07,.17),F=t=>1-(1-t)**3,g=v.firstElementChild,f=w.firstElementChild;g.style.transform=`translate3d(0, ${(F(C)*Math.max(0,v.clientHeight-g.clientHeight)).toFixed(1)}px, 0)`,g.style.opacity=(Math.sin(Math.PI*C)*.9).toFixed(3),f.style.transform=`translate3d(${(F(S)*Math.max(0,w.clientWidth-f.clientWidth)).toFixed(1)}px, 0, 0)`,f.style.opacity=(Math.sin(Math.PI*S)*.9).toFixed(3),W.style.opacity="",z.style.opacity="",I.forEach((t,c)=>{const i=.12+c*.045,h=i+.2,n=(a-i)/(h-i);if(n>=1){M(t);return}if(n<=0){t.style.opacity="0",t.style.transform=s?"":"translate3d(0,-1.1em,0)";return}if(s){t.style.opacity=x(n*3).toFixed(3),t.style.transform="";return}let p;const d=.34;if(n<d){const o=n/d;p=-1.1*(1-o*o)}else{const o=(n-d)/(1-d);p=.3*Math.sin(Math.PI*Math.min(1,o*1.6))*Math.exp(-2.2*o)-.05*Math.sin(o*9)*Math.exp(-4*o)*b(.35,.6,o)}const H=(c?-1:1)*3.5*(1-b(0,.6,n))*(n<d?n/d:1);t.style.opacity=x(n*5).toFixed(3),t.style.transform=`translate3d(0,${p.toFixed(4)}em,0) rotate(${H.toFixed(3)}deg)`}),N.forEach((t,c)=>{const i=(a-(.56+c*.011))*9;if(i>=1.6){M(t);return}if(i<=0){t.style.opacity="0",t.style.transform=s?"":"translate3d(0,0.8em,0)";return}if(t.style.opacity=x(i*3).toFixed(3),s){t.style.transform="";return}const h=1-b(1.2,1.6,i),n=.8*Math.exp(-4.2*i)*Math.cos(7.5*i)*h,p=.05*Math.sin(2*Math.PI*1.3*i+c)*Math.exp(-3*i)*h;t.style.transform=`translate3d(${p.toFixed(4)}em,${n.toFixed(4)}em,0)`})}return{element:e,draw:A,destroy(){e.remove(),y.remove()}}}export{R as createWords};
