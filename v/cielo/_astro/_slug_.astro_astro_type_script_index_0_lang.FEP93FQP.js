import{C as e,_ as t,a as n,b as r,d as i,g as a,h as ee,i as o,l as s,m as c,o as l,p as te,s as u,t as ne,y as d}from"./three.module.nAUo0CBU.js";var f=`
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`,p=`
  precision highp sampler2DArray;
  out highp vec4 pcColor;
  #define gl_FragColor pcColor
  uniform sampler2DArray uTex;
  uniform float uN;
  uniform float uOffset;
  uniform vec2 uRes;
  uniform float uH0;     // media altura de la franja en el centro (unidades de altura)
  uniform float uBend;   // cuánto se abre la franja hacia los lados
  uniform float uGap;    // separación entre imágenes (unidades de altura)
  uniform float uImgAR;  // proporción de cada imagen
  uniform vec3 uBg;
  uniform vec3 uShade;
  in vec2 vUv;
  void main() {
    float aspect = uRes.x / uRes.y;
    float x = (vUv.x - 0.5) * aspect;
    float y = vUv.y - 0.5;
    float hh = uH0 * (1.0 + uBend * x * x);
    float px = 1.0 / uRes.y;
    float inside = 1.0 - smoothstep(hh - px, hh + px, abs(y));
    // coordenada a lo largo de la franja: algo comprimida hacia los lados (perspectiva)
    float s = x * (1.0 - 0.08 * x * x);
    float sw = uH0 * 2.0 * uImgAR + uGap;
    float c = s / sw + uOffset + 0.5;
    float idx = floor(c);
    float f = fract(c);
    float g = uGap / sw;
    float img = 1.0 - smoothstep(1.0 - g - 0.6 * px * aspect / sw, 1.0 - g, f);
    float u = f / (1.0 - g);
    float layer = mod(idx, uN);
    float v = 0.5 - y / (2.0 * hh);
    vec3 col = texture(uTex, vec3(u, v, layer)).rgb;
    // los lados, más lejos de la luz: un poco más oscuros
    col = mix(col, uShade, smoothstep(0.35, 1.0, abs(x) / (0.5 * aspect)) * 0.18);
    vec3 band = mix(uBg, col, img);
    gl_FragColor = vec4(mix(uBg, band, inside), 1.0);
    #include <colorspace_fragment>
  }
`;function m(e){let m=e.querySelector(`[data-curve-canvas]`),h=[...e.querySelectorAll(`[data-curve-src] img`)],g=e.querySelector(`[data-curve-i]`),_=e.querySelector(`[data-curve-cap]`),v=e.querySelector(`[data-curve-prev]`),y=e.querySelector(`[data-curve-next]`);if(!m||!h.length)return;let b=h.length,x=matchMedia(`(prefers-reduced-motion: reduce)`).matches,S=matchMedia(`(max-width: 900px)`).matches,C;try{C=new ne({canvas:m,antialias:!1,alpha:!1})}catch{e.classList.add(`is-fallback`);return}C.setPixelRatio(Math.min(devicePixelRatio,2));let w=new a,T=new i,E=getComputedStyle(e),D=new o(E.getPropertyValue(`--paper`).trim()||`#f7f6f2`),O=!0,k=S?768:1152,A=Math.round(k/1.5),j=new Uint8Array(k*A*4*b),M=new n(j,k,A,b);M.format=c,M.type=d,M.minFilter=u,M.magFilter=u,M.colorSpace=ee;let N=document.createElement(`canvas`);N.width=k,N.height=A;let P=N.getContext(`2d`,{willReadFrequently:!0}),F=e=>{let t=h[e],n=Math.max(k/t.naturalWidth,A/t.naturalHeight),r=t.naturalWidth*n,i=t.naturalHeight*n;P.fillStyle=`#e9e8e3`,P.fillRect(0,0,k,A),P.drawImage(t,(k-r)/2,(A-i)/2,r,i),j.set(P.getImageData(0,0,k,A).data,e*k*A*4),M.addLayerUpdate(e),M.needsUpdate=!0,O=!0};h.forEach((e,t)=>{e.loading=`eager`,e.complete&&e.naturalWidth?F(t):e.addEventListener(`load`,()=>F(t),{once:!0})});let I=new t({glslVersion:l,vertexShader:f,fragmentShader:p,uniforms:{uTex:{value:M},uN:{value:b},uOffset:{value:0},uRes:{value:new r(1,1)},uH0:{value:.3},uBend:{value:.55},uGap:{value:.012},uImgAR:{value:1.5},uBg:{value:D},uShade:{value:new o(`#10182b`)}}});w.add(new s(new te(2,2),I));let L=0,R=0,z=0,B=!1,V=-1,H=0,U=!1;new IntersectionObserver(([e])=>{U=e.isIntersecting,O=!0}).observe(m);let W=.55,G=()=>I.uniforms.uRes.value.y*(I.uniforms.uH0.value*2*1.5+I.uniforms.uGap.value)/C.getPixelRatio();function K(){let e=m.clientWidth,t=m.clientHeight;C.setSize(e,t,!1),C.getDrawingBufferSize(I.uniforms.uRes.value);let n=e/t;I.uniforms.uH0.value=.3,W=2.3/(n*n),I.uniforms.uBend.value=W,O=!0}let re=()=>{let e=(Math.round(L)%b+b)%b;e!==V&&(V=e,g&&(g.textContent=String(e+1).padStart(2,`0`)),_&&(_.textContent=h[e].alt))};function q(){if(!B){let e=R-L;L+=x?e:e*.12,Math.abs(e)<5e-4&&(L=R)}let e=Math.abs(L-I.uniforms.uOffset.value);H+=(Math.min(e*6,.6)-H)*.15;let t=W*(1+H);(L!==I.uniforms.uOffset.value||Math.abs(t-I.uniforms.uBend.value)>1e-4)&&(I.uniforms.uOffset.value=L,I.uniforms.uBend.value=t,O=!0),O&&U&&(C.render(w,T),O=!1),re(),requestAnimationFrame(q)}let J=e=>{R=Math.round(R)+e};v?.addEventListener(`click`,()=>J(-1)),y?.addEventListener(`click`,()=>J(1)),m.tabIndex=0,m.addEventListener(`keydown`,e=>{e.key===`ArrowRight`?(e.preventDefault(),J(1)):e.key===`ArrowLeft`&&(e.preventDefault(),J(-1))});let Y=0,X=0,Z=0,Q=0;m.addEventListener(`pointerdown`,t=>{B=!0,m.setPointerCapture(t.pointerId),Y=Z=t.clientX,Q=performance.now(),X=L,z=0,e.classList.add(`is-dragging`)}),m.addEventListener(`pointermove`,e=>{if(!B)return;L=X-(e.clientX-Y)/G();let t=performance.now();z=(e.clientX-Z)/Math.max(1,t-Q),Z=e.clientX,Q=t});let $=()=>{B&&(B=!1,e.classList.remove(`is-dragging`),R=Math.round(L-z*260/G()))};m.addEventListener(`pointerup`,$),m.addEventListener(`pointercancel`,$),m.addEventListener(`webglcontextlost`,t=>{t.preventDefault(),e.classList.add(`is-fallback`)}),m.addEventListener(`webglcontextrestored`,()=>{e.classList.remove(`is-fallback`),M.needsUpdate=!0,O=!0}),new ResizeObserver(K).observe(m),K(),requestAnimationFrame(q)}var h=matchMedia(`(prefers-reduced-motion: reduce)`).matches,g=matchMedia(`(min-width: 901px)`),_=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),v=document.body.dataset.lang===`en`?`en`:`es`,y=document.querySelector(`.bar`),b=document.querySelector(`[data-cover]`),x=[...document.querySelectorAll(`[data-drift]`)],S=[...document.querySelectorAll(`[data-zoom]`)],C=document.querySelector(`[data-words]`),w=C?[...C.querySelectorAll(`.w`)]:[],T=document.querySelector(`[data-next]`),E=0,D=-1;function O(){let e=scrollY,t=innerHeight,n=b.offsetTop+b.offsetHeight;if(e>t*.6&&e>E+2?y.classList.add(`is-away`):(e<E-2||e<t*.6)&&y.classList.remove(`is-away`),y.classList.toggle(`is-solid`,e>n-70),E=e,!h){for(let t of x)t.style.transform=`translate3d(0,${e*Number(t.dataset.drift)}px,0)`;for(let e of S){let n=e.parentElement.getBoundingClientRect(),r=_((t-n.top)/(t+n.height));e.style.transform=`translate3d(0,${(r-.5)*-12}%,0) scale(${1.16-r*.14})`}if(C&&w.length){let e=C.getBoundingClientRect(),n=_((t*.82-e.top)/(e.height*.75)),r=Math.round(n*w.length);r!==D&&(w.forEach((e,t)=>e.classList.toggle(`is-on`,t<r)),D=r)}if(T){let e=_((t-T.getBoundingClientRect().top)/(t*.8));T.style.setProperty(`--grow`,(.12+.88*e).toFixed(4))}}}var k=null;if(h)w.forEach(e=>e.classList.add(`is-on`));else{(k=new e({lerp:.09,wheelMultiplier:.9})).on(`scroll`,O);let t=e=>{k.raf(e),requestAnimationFrame(t)};requestAnimationFrame(t)}addEventListener(`scroll`,()=>!k&&O(),{passive:!0}),addEventListener(`resize`,O),g.addEventListener(`change`,O),O();var A=new IntersectionObserver(e=>{for(let t of e)t.isIntersecting&&(t.target.classList.add(`is-in`,`is-drawing`),A.unobserve(t.target))},{rootMargin:`0px 0px -15% 0px`});document.querySelectorAll(`[data-palette], [data-draw-on-view], [data-rise]`).forEach(e=>A.observe(e)),h&&document.querySelectorAll(`[data-palette]`).forEach(e=>e.classList.add(`is-in`));var j=document.querySelector(`[data-toast]`),M;document.querySelectorAll(`[data-hex]`).forEach(e=>e.addEventListener(`click`,async()=>{let t=e.dataset.hex;try{await navigator.clipboard.writeText(t)}catch{}j&&(j.textContent=`${v===`es`?`Copiado`:`Copied`} ${t}`,j.classList.add(`is-on`),clearTimeout(M),M=setTimeout(()=>j.classList.remove(`is-on`),1600))}));var N=document.querySelector(`[data-curve]`);if(N){let e=new IntersectionObserver(([t])=>{t.isIntersecting&&(e.disconnect(),m(N))},{rootMargin:`100% 0px`});e.observe(N)}