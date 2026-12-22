import{i as e,n as t,r as n,t as r}from"./Base.astro_astro_type_script_index_0_lang.CKTeiDDP.js";var i={x:370/3e3,y:.196,w:2267/3e3,h:.539},a=`#2B9350`,o=`
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uOn;
uniform float uStatic;
uniform float uZoom;
uniform float uHover;
uniform vec2 uMouse;
uniform float uDpr;
${r}
void main(){
  vec2 c = vUv * 2.0 - 1.0;
  // tubo abombado: el contenido se curva y los bordes se arquean
  vec2 cc = c * (1.0 + vec2(0.028, 0.045) * dot(c, c));
  float edge = smoothstep(1.0, 0.986, abs(cc.x)) * smoothstep(1.0, 0.982, abs(cc.y));
  vec2 uv = cc * 0.5 + 0.5;

  // encendido: la imagen se abre desde una línea
  float on = clamp(uOn, 0.0, 1.0);
  float open = max(on * on, 0.002);
  vec2 ouv = vec2(0.5 + (uv.x - 0.5) / clamp(on * 3.0, 0.02, 1.0), 0.5 + (uv.y - 0.5) / open);

  float t = uTime;
  float tk = floor(t * 14.0);
  // inestabilidad horizontal ocasional (y más al pasar el cursor)
  float jit = (step(0.985, hash(vec2(tk, 7.0))) + uHover * 0.4) * (hash(vec2(floor(ouv.y * 90.0), tk)) - 0.5) * 0.006;
  ouv.x += jit;

  // fondo del tubo: gris azulado oscuro con nieve fina alargada (como la foto)
  vec3 base = vec3(0.094, 0.106, 0.108);
  vec2 cell = floor(gl_FragCoord.xy / (vec2(3.2, 1.4) * uDpr));
  float n = hash(cell + floor(t * 30.0) * 17.31);
  float speck = smoothstep(0.78, 1.0, n);
  base += (n - 0.5) * 0.028 + speck * vec3(0.05, 0.065, 0.075);

  // contenido: núcleo suave + halo de fósforo, con leve aberración
  vec2 px = 1.0 / uRes;
  // desenfoque en disco (espiral áurea): suave incluso con mucho zoom
  vec3 core = vec3(0.0);
  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 14.0) * 3.6 * uDpr;
    float a = fi * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * px * r;
    core += vec3(texture2D(uTex, ouv + o + vec2(px.x * 1.2, 0.0)).r, texture2D(uTex, ouv + o).g, texture2D(uTex, ouv + o - vec2(px.x * 1.2, 0.0)).b);
  }
  core /= 14.0;
  vec3 halo = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 12.0) * 20.0 * uDpr;
    float a = fi * 2.39996 + 0.7;
    halo += texture2D(uTex, ouv + vec2(cos(a), sin(a)) * px * r).rgb;
  }
  halo /= 12.0;
  // el fósforo reemplaza al fondo (no se suma): el núcleo queda en el verde del Figma
  float cov = clamp(core.g / 0.576, 0.0, 1.0);
  vec3 col = base * (1.0 - cov) + core + halo * 0.16;
  col *= 0.92 + 0.08 * hash(vec2(tk, 3.0)) + (n - 0.5) * 0.12;

  // barrido y máscara de fósforo (se ve al acercarse)
  float scan = 0.5 + 0.5 * sin(gl_FragCoord.y / uDpr * 3.14159 * 0.66);
  col *= 1.0 - 0.10 * scan;
  float sub = mod(floor(gl_FragCoord.x / uDpr), 3.0);
  vec3 grille = vec3(sub == 0.0 ? 1.0 : 0.55, sub == 1.0 ? 1.0 : 0.55, sub == 2.0 ? 1.0 : 0.55);
  col *= mix(vec3(1.0), grille * 1.25, uZoom * 0.85);

  // banda que rueda
  float roll = fract(vUv.y * 0.9 + t * 0.07);
  col += smoothstep(0.0, 0.06, roll) * smoothstep(0.16, 0.06, roll) * 0.025;

  // estática del final de la zambullida
  col = mix(col, vec3(hash(cell * 1.7 + t)) * vec3(0.8, 0.95, 0.9), uStatic);

  // viñeta del tubo y sombra del marco (más fuerte arriba)
  col *= smoothstep(1.55, 0.6, length(cc * vec2(0.92, 1.0)));
  col *= 1.0 - 0.45 * smoothstep(0.82, 1.0, cc.y) - 0.25 * smoothstep(0.86, 1.0, abs(cc.x));

  // vidrio: reflejo de ventana que se mueve con el cursor + brillo de borde
  vec2 rp = (cc - vec2(-0.42, 0.5) + uMouse * vec2(0.18, -0.12)) * vec2(1.0, 1.7);
  float win = smoothstep(0.62, 0.0, length(rp)) * 0.055;
  float streak = smoothstep(0.05, 0.0, abs(cc.x * 0.55 + cc.y - 0.95 - uMouse.x * 0.1)) * 0.035;
  float rim = smoothstep(0.7, 1.0, max(abs(cc.x), abs(cc.y))) * 0.03;
  col += (win + streak + rim) * vec3(0.85, 0.92, 1.0);

  // apagado: queda el punto central
  float pdot = smoothstep(0.08, 0.0, length(c * vec2(1.4, 1.0))) * (1.0 - on) * step(0.001, on);
  col = col * step(0.001, on) * (1.0 + (1.0 - on) * 2.0) + pdot;

  float a = edge;
  gl_FragColor = vec4(col * a, a);
}`;async function s(e,t){let n=e.getContext(`2d`),r=getComputedStyle(document.documentElement),i=r.getPropertyValue(`--f-display`).trim(),o=r.getPropertyValue(`--f-text`).trim();try{await Promise.all([document.fonts.load(`150px ${i}`,`CONTENIDO`),document.fonts.load(`italic 800 40px ${o}`)])}catch{}let s=e.width,c=e.height;n.fillStyle=`#000`,n.fillRect(0,0,s,c),n.fillStyle=a,n.textBaseline=`middle`,n.textAlign=`center`;let l=c*.2;n.font=`${l}px ${i}`,l*=s*.794/n.measureText(`CONTENIDO`).width,n.font=`${l}px ${i}`,n.fillText(`CONTENIDO`,s*.505,c*.437),n.font=`italic 800 ${c*.072}px ${o}`;let u=[.26,.58,.832];t.forEach((e,t)=>n.fillText(e,s*u[t],c*.629))}async function c(r,a){let c=r.querySelector(`.tv__stage`),l=r.querySelector(`.tv__rig`),u=r.querySelector(`.tv__screen`),d=r.querySelector(`.tv__spill`),f=r.querySelector(`.tv__led`);if(!c||!l||!u)return null;let p=document.createElement(`canvas`);p.setAttribute(`aria-hidden`,`true`),u.append(p);let m=t(p,o);if(!m)return p.remove(),null;let h=matchMedia(`(pointer: coarse)`).matches,g=document.createElement(`canvas`);if(g.width=1400,g.height=Math.round(1400*(i.h*3e3)/(i.w*3e3)),await s(g,(r.dataset.labels??`branding|UX/UI|3D`).split(`|`)),a.aborted)return m.dispose(),p.remove(),null;m.texture(0,`uTex`,g),r.classList.add(`is-live`);let _=-1,v=e=>{let t=Math.min(e,h?2.2:3);if(Math.abs(t-_)<.12)return;_=t;let n=Math.min(devicePixelRatio||1,1.5)*t,r=Math.round(u.clientWidth*n),i=Math.round(u.clientHeight*n),a=Math.min(1,(h?1500:2600)/r);p.width=Math.max(1,Math.round(r*a)),p.height=Math.max(1,Math.round(i*a)),m.gl.viewport(0,0,p.width,p.height),m.set(`uRes`,p.width,p.height),m.set(`uDpr`,p.width/u.clientWidth||1)};v(1);let y={cx:0,cy:0,scale:6},b=()=>{let e=l.style.transform;l.style.transform=`none`;let t=c.getBoundingClientRect(),n=u.getBoundingClientRect();l.style.transform=e,y.cx=n.left+n.width/2-t.left,y.cy=n.top+n.height/2-t.top,y.scale=Math.max(c.clientWidth/n.width,c.clientHeight/n.height)*1.04;let r=l.getBoundingClientRect();l.style.transformOrigin=`${y.cx-(r.left-t.left)}px ${y.cy-(r.top-t.top)}px`,_=-1};b();let x=new ResizeObserver(b);x.observe(c);let S={p:0},C=n.create({trigger:r,start:`top bottom`,end:`top top`,scrub:!0,onUpdate:e=>S.p=e.progress*.38}),w=n.create({trigger:r,start:`top top`,end:()=>`+=${innerHeight*1.7}`,pin:c,scrub:!0,onUpdate:e=>S.p=.38+e.progress*.62,onRefresh:b}),T={on:0},E=new IntersectionObserver(([t])=>{(D=t.isIntersecting)&&T.on<1&&e.to(T,{on:1,duration:1.1,ease:`expo.out`,delay:.15})},{threshold:.25}),D=!1;E.observe(u);let O={x:0,y:0,tx:0,ty:0};r.addEventListener(`pointermove`,e=>{let t=c.getBoundingClientRect();O.tx=(e.clientX-t.left)/t.width*2-1,O.ty=(e.clientY-t.top)/t.height*2-1},{signal:a});let k=0,A=0;u.addEventListener(`pointerenter`,()=>k=+(S.p<.5),{signal:a}),u.addEventListener(`pointerleave`,()=>k=0,{signal:a}),u.addEventListener(`click`,()=>r.dispatchEvent(new CustomEvent(`tv:enter`,{bubbles:!0})),{signal:a});let j=e=>{let t=Math.min(1,Math.max(0,e));return t*t*(3-2*t)},M=performance.now(),N=()=>{if(!D||document.hidden)return;let e=S.p,t=j(e/.38),n=j((e-.46)/.54),r=1-n;O.x+=(O.tx-O.x)*.06,O.y+=(O.ty-O.y)*.06;let i=1+(y.scale-1)*n**1.5,a=(1-t)*90,o=(c.clientWidth/2-y.cx)*n,s=(c.clientHeight/2-y.cy)*n+a;l.style.transform=`translate3d(${o.toFixed(1)}px, ${s.toFixed(1)}px, 0) perspective(1600px) rotateX(${(-O.y*2.2*r+(1-t)*8).toFixed(2)}deg) rotateY(${(O.x*3*r).toFixed(2)}deg) scale(${(i*(.92+.08*t)).toFixed(4)})`,v(i),A+=(k-A)*.1;let u=(performance.now()-M)/1e3,p=.9+.1*Math.sin(u*47)*Math.sin(u*13);d&&(d.style.opacity=String((.55+.45*p)*T.on*r)),f&&(f.style.opacity=String(.75+.25*p)),c.style.setProperty(`--fade`,String(j((e-.9)/.08))),m.set(`uTime`,u),m.set(`uOn`,T.on),m.set(`uHover`,A),m.set(`uZoom`,j((n-.35)/.5)),m.set(`uStatic`,j((n-.75)/.25)*.85),m.set(`uMouse`,O.x*r,O.y*r),m.draw()};return e.ticker.add(N),()=>{e.ticker.remove(N),C.kill(),w.kill(!0),E.disconnect(),x.disconnect(),m.dispose(),p.remove(),l.style.transform=``,r.classList.remove(`is-live`)}}export{c as mountTVPhoto};