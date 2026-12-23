import{E as e,S as t,_ as n,a as r,d as i,g as a,h as o,l as s,n as ee,o as c,p as te,s as l,t as u,v as ne,x as d,y as f}from"./scrollbar.Bu9Nqz1q.js";var p=`
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`,re=`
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
`;function m(e){let u=e.querySelector(`[data-curve-canvas]`),m=[...e.querySelectorAll(`[data-curve-src] img`)],h=e.querySelector(`[data-curve-i]`),g=e.querySelector(`[data-curve-cap]`),_=e.querySelector(`[data-curve-prev]`),v=e.querySelector(`[data-curve-next]`);if(!u||!m.length)return;let y=m.length,b=matchMedia(`(prefers-reduced-motion: reduce)`).matches,x=matchMedia(`(max-width: 900px)`).matches,S;try{S=new ee({canvas:u,antialias:!1,alpha:!1})}catch{e.classList.add(`is-fallback`);return}S.setPixelRatio(Math.min(devicePixelRatio,2));let C=new ne,w=new te,T=getComputedStyle(e),E=new r(T.getPropertyValue(`--paper`).trim()||`#f7f6f2`),D=!0,O=x?768:1152,k=Math.round(O/1.5),A=new Uint8Array(O*k*4*y),j=new c(A,O,k,y);j.format=a,j.type=d,j.minFilter=s,j.magFilter=s,j.colorSpace=n;let M=document.createElement(`canvas`);M.width=O,M.height=k;let N=M.getContext(`2d`,{willReadFrequently:!0}),P=e=>{let t=m[e],n=Math.max(O/t.naturalWidth,k/t.naturalHeight),r=t.naturalWidth*n,i=t.naturalHeight*n;N.fillStyle=`#e9e8e3`,N.fillRect(0,0,O,k),N.drawImage(t,(O-r)/2,(k-i)/2,r,i),A.set(N.getImageData(0,0,O,k).data,e*O*k*4),j.addLayerUpdate(e),j.needsUpdate=!0,D=!0};m.forEach((e,t)=>{e.loading=`eager`,e.complete&&e.naturalWidth?P(t):e.addEventListener(`load`,()=>P(t),{once:!0})});let F=new f({glslVersion:l,vertexShader:p,fragmentShader:re,uniforms:{uTex:{value:j},uN:{value:y},uOffset:{value:0},uRes:{value:new t(1,1)},uH0:{value:.3},uBend:{value:.55},uGap:{value:.012},uImgAR:{value:1.5},uBg:{value:E},uShade:{value:new r(`#10182b`)}}});C.add(new i(new o(2,2),F));let I=0,L=0,R=0,z=!1,B=-1,V=0,H=!1;new IntersectionObserver(([e])=>{H=e.isIntersecting,D=!0}).observe(u);let U=.55,W=()=>F.uniforms.uRes.value.y*(F.uniforms.uH0.value*2*1.5+F.uniforms.uGap.value)/S.getPixelRatio();function G(){let e=u.clientWidth,t=u.clientHeight;S.setSize(e,t,!1),S.getDrawingBufferSize(F.uniforms.uRes.value);let n=e/t;F.uniforms.uH0.value=.3,U=2.3/(n*n),F.uniforms.uBend.value=U,D=!0}let K=()=>{let e=(Math.round(I)%y+y)%y;e!==B&&(B=e,h&&(h.textContent=String(e+1).padStart(2,`0`)),g&&(g.textContent=m[e].alt))};function q(){if(!z){let e=L-I;I+=b?e:e*.12,Math.abs(e)<5e-4&&(I=L)}let e=Math.abs(I-F.uniforms.uOffset.value);V+=(Math.min(e*6,.6)-V)*.15;let t=U*(1+V);(I!==F.uniforms.uOffset.value||Math.abs(t-F.uniforms.uBend.value)>1e-4)&&(F.uniforms.uOffset.value=I,F.uniforms.uBend.value=t,D=!0),D&&H&&(S.render(C,w),D=!1),K(),requestAnimationFrame(q)}let J=e=>{L=Math.round(L)+e};_?.addEventListener(`click`,()=>J(-1)),v?.addEventListener(`click`,()=>J(1)),u.tabIndex=0,u.addEventListener(`keydown`,e=>{e.key===`ArrowRight`?(e.preventDefault(),J(1)):e.key===`ArrowLeft`&&(e.preventDefault(),J(-1))});let Y=0,X=0,Z=0,Q=0;u.addEventListener(`pointerdown`,t=>{z=!0,u.setPointerCapture(t.pointerId),Y=Z=t.clientX,Q=performance.now(),X=I,R=0,e.classList.add(`is-dragging`)}),u.addEventListener(`pointermove`,e=>{if(!z)return;I=X-(e.clientX-Y)/W();let t=performance.now();R=(e.clientX-Z)/Math.max(1,t-Q),Z=e.clientX,Q=t});let $=()=>{z&&(z=!1,e.classList.remove(`is-dragging`),L=Math.round(I-R*260/W()))};u.addEventListener(`pointerup`,$),u.addEventListener(`pointercancel`,$),u.addEventListener(`webglcontextlost`,t=>{t.preventDefault(),e.classList.add(`is-fallback`)}),u.addEventListener(`webglcontextrestored`,()=>{e.classList.remove(`is-fallback`),j.needsUpdate=!0,D=!0}),new ResizeObserver(G).observe(u),G(),requestAnimationFrame(q)}var h=matchMedia(`(prefers-reduced-motion: reduce)`).matches,g=matchMedia(`(min-width: 901px)`),_=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),v=document.body.dataset.lang===`en`?`en`:`es`,y=document.querySelector(`.bar`),b=document.querySelector(`[data-cover]`),x=[...document.querySelectorAll(`[data-drift]`)],S=[...document.querySelectorAll(`[data-zoom]`)],C=document.querySelector(`[data-words]`),w=C?[...C.querySelectorAll(`.w`)]:[],T=document.querySelector(`[data-next]`),E=0,D=-1;function O(){let e=scrollY,t=innerHeight,n=b.offsetTop+b.offsetHeight;if(e>t*.6&&e>E+2?y.classList.add(`is-away`):(e<E-2||e<t*.6)&&y.classList.remove(`is-away`),y.classList.toggle(`is-solid`,e>n-70),E=e,!h){for(let t of x)t.style.transform=`translate3d(0,${e*Number(t.dataset.drift)}px,0)`;for(let e of S){let n=e.parentElement.getBoundingClientRect(),r=_((t-n.top)/(t+n.height));e.style.transform=`translate3d(0,${(r-.5)*-12}%,0) scale(${1.16-r*.14})`}if(C&&w.length){let e=C.getBoundingClientRect(),n=_((t*.82-e.top)/(e.height*.75)),r=Math.round(n*w.length);r!==D&&(w.forEach((e,t)=>e.classList.toggle(`is-on`,t<r)),D=r)}if(T){let e=_((t-T.getBoundingClientRect().top)/(t*.8));T.style.setProperty(`--grow`,(.12+.88*e).toFixed(4))}}}var k=null;if(h)w.forEach(e=>e.classList.add(`is-on`));else{(k=new e({lerp:.09,wheelMultiplier:.9})).on(`scroll`,O);let t=e=>{k.raf(e),requestAnimationFrame(t)};requestAnimationFrame(t)}addEventListener(`scroll`,()=>!k&&O(),{passive:!0}),addEventListener(`resize`,O),g.addEventListener(`change`,O),O();var A=new IntersectionObserver(e=>{for(let t of e)t.isIntersecting&&(t.target.classList.add(`is-in`,`is-drawing`),A.unobserve(t.target))},{rootMargin:`0px 0px -15% 0px`});document.querySelectorAll(`[data-palette], [data-draw-on-view], [data-rise]`).forEach(e=>A.observe(e)),h&&document.querySelectorAll(`[data-palette]`).forEach(e=>e.classList.add(`is-in`));var j=document.querySelector(`[data-toast]`),M;document.querySelectorAll(`[data-hex]`).forEach(e=>e.addEventListener(`click`,async()=>{let t=e.dataset.hex;try{await navigator.clipboard.writeText(t)}catch{}j&&(j.textContent=`${v===`es`?`Copiado`:`Copied`} ${t}`,j.classList.add(`is-on`),clearTimeout(M),M=setTimeout(()=>j.classList.remove(`is-on`),1600))}));var N=document.querySelector(`[data-curve]`);if(N){let e=new IntersectionObserver(([t])=>{t.isIntersecting&&(e.disconnect(),m(N))},{rootMargin:`100% 0px`});e.observe(N)}u();