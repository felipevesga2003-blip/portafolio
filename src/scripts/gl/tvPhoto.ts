import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createQuad, GLSL_COMMON } from './quad';

/** Televisor real: la foto del Figma es el cuerpo (plástico, sombra y textura
 *  de verdad) y solo la pantalla se renderiza en vivo, con curvatura de tubo,
 *  grano, barrido, parpadeo, máscara de fósforo, reflejo del vidrio y la
 *  sombra del marco. Al hacer scroll la cámara «entra» a la pantalla. */

/** Pantalla dentro de la foto (3000 × 3000 px): x 370–2637, y 588–2205. */
export const SCREEN = { x: 370 / 3000, y: 588 / 3000, w: 2267 / 3000, h: 1617 / 3000 };
/** Colores medidos en la foto del Figma. */
const TEXT_COLOR = '#2B9350';

const FRAG = `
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
${GLSL_COMMON}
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
}`;

async function drawContent(canvas: HTMLCanvasElement, labels: string[]) {
  const ctx = canvas.getContext('2d')!;
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue('--f-display').trim();
  const text = root.getPropertyValue('--f-text').trim();
  try {
    await Promise.all([document.fonts.load(`150px ${display}`, 'CONTENIDO'), document.fonts.load(`italic 800 40px ${text}`)]);
  } catch {}
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = TEXT_COLOR;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  // posiciones medidas en la foto del Figma (relativas a la pantalla)
  let fs = H * 0.2;
  ctx.font = `${fs}px ${display}`;
  fs *= (W * 0.794) / ctx.measureText('CONTENIDO').width;
  ctx.font = `${fs}px ${display}`;
  ctx.fillText('CONTENIDO', W * 0.505, H * 0.437);
  ctx.font = `italic 800 ${H * 0.072}px ${text}`;
  const xs = [0.26, 0.58, 0.832];
  labels.forEach((l, i) => ctx.fillText(l, W * xs[i], H * 0.629));
}

export async function mountTVPhoto(section: HTMLElement, signal: AbortSignal): Promise<(() => void) | null> {
  const stage = section.querySelector<HTMLElement>('.tv__stage');
  const rig = section.querySelector<HTMLElement>('.tv__rig');
  const slot = section.querySelector<HTMLElement>('.tv__screen');
  const spill = section.querySelector<HTMLElement>('.tv__spill');
  const led = section.querySelector<HTMLElement>('.tv__led');
  if (!stage || !rig || !slot) return null;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  slot.append(canvas);
  const q = createQuad(canvas, FRAG);
  if (!q) {
    canvas.remove();
    return null;
  }
  const coarse = matchMedia('(pointer: coarse)').matches;

  const tex = document.createElement('canvas');
  tex.width = 1400;
  tex.height = Math.round(1400 * (SCREEN.h * 3000) / (SCREEN.w * 3000));
  await drawContent(tex, (section.dataset.labels ?? 'branding|UX/UI|3D').split('|'));
  if (signal.aborted) {
    q.dispose();
    canvas.remove();
    return null;
  }
  q.texture(0, 'uTex', tex);
  section.classList.add('is-live');

  // la resolución del canvas sigue al zoom para que la pantalla no se vea borrosa al entrar
  let lastScale = -1;
  const fit = (scale: number) => {
    const s = Math.min(scale, coarse ? 2.2 : 3);
    if (Math.abs(s - lastScale) < 0.12) return;
    lastScale = s;
    const dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.5) * s;
    const w = Math.round(slot.clientWidth * dpr);
    const h = Math.round(slot.clientHeight * dpr);
    const cap = coarse ? 1500 : 2600;
    const k = Math.min(1, cap / w);
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    q.gl.viewport(0, 0, canvas.width, canvas.height);
    q.set('uRes', canvas.width, canvas.height);
    q.set('uDpr', (canvas.width / slot.clientWidth) || 1);
  };
  fit(1);

  // geometría para la zambullida (sin transformaciones aplicadas)
  const geo = { cx: 0, cy: 0, scale: 6 };
  const measure = () => {
    const prev = rig.style.transform;
    rig.style.transform = 'none';
    const sr = stage.getBoundingClientRect();
    const r = slot.getBoundingClientRect();
    rig.style.transform = prev;
    geo.cx = r.left + r.width / 2 - sr.left;
    geo.cy = r.top + r.height / 2 - sr.top;
    geo.scale = Math.max(stage.clientWidth / r.width, stage.clientHeight / r.height) * 1.04;
    const rr = rig.getBoundingClientRect();
    rig.style.transformOrigin = `${geo.cx - (rr.left - sr.left)}px ${geo.cy - (rr.top - sr.top)}px`;
    lastScale = -1;
  };
  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(stage);

  const st = { p: 0 };
  const enter = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'top top',
    scrub: true,
    onUpdate: (s) => (st.p = s.progress * 0.38),
  });
  const pin = ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: () => `+=${innerHeight * 1.7}`,
    pin: stage,
    scrub: true,
    onUpdate: (s) => (st.p = 0.38 + s.progress * 0.62),
    onRefresh: measure,
  });

  const s = { on: 0 };
  const io = new IntersectionObserver(
    ([en]) => {
      visible = en.isIntersecting;
      if (visible && s.on < 1) gsap.to(s, { on: 1, duration: 1.1, ease: 'expo.out', delay: 0.15 });
    },
    { threshold: 0.25 },
  );
  let visible = false;
  io.observe(slot);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  section.addEventListener(
    'pointermove',
    (e) => {
      const r = stage.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    },
    { signal },
  );
  let hoverT = 0;
  let hover = 0;
  slot.addEventListener('pointerenter', () => (hoverT = st.p < 0.5 ? 1 : 0), { signal });
  slot.addEventListener('pointerleave', () => (hoverT = 0), { signal });
  slot.addEventListener('click', () => section.dispatchEvent(new CustomEvent('tv:enter', { bubbles: true })), { signal });

  const smooth = (x: number) => {
    const v = Math.min(1, Math.max(0, x));
    return v * v * (3 - 2 * v);
  };
  const t0 = performance.now();
  const tick = () => {
    if (!visible || document.hidden) return;
    const p = st.p;
    const a = smooth(p / 0.38);
    const dive = smooth((p - 0.46) / 0.54);
    const calm = 1 - dive;
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;

    // entrada + paralaje leve; luego zambullida hacia el centro de la pantalla
    const scale = 1 + (geo.scale - 1) * Math.pow(dive, 1.5);
    const enterY = (1 - a) * 90;
    const dx = (stage.clientWidth / 2 - geo.cx) * dive;
    const dy = (stage.clientHeight / 2 - geo.cy) * dive + enterY;
    rig.style.transform =
      `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) ` +
      `perspective(1600px) rotateX(${(-pointer.y * 2.2 * calm + (1 - a) * 8).toFixed(2)}deg) rotateY(${(pointer.x * 3 * calm).toFixed(2)}deg) ` +
      `scale(${(scale * (0.92 + 0.08 * a)).toFixed(4)})`;
    fit(scale);

    hover += (hoverT - hover) * 0.1;
    const tt = (performance.now() - t0) / 1000;
    const flick = 0.9 + 0.1 * Math.sin(tt * 47) * Math.sin(tt * 13);
    if (spill) spill.style.opacity = String((0.55 + 0.45 * flick) * s.on * calm);
    if (led) led.style.opacity = String(0.75 + 0.25 * flick);
    stage.style.setProperty('--fade', String(smooth((p - 0.9) / 0.08)));

    q.set('uTime', tt);
    q.set('uOn', s.on);
    q.set('uHover', hover);
    q.set('uZoom', smooth((dive - 0.35) / 0.5));
    q.set('uStatic', smooth((dive - 0.75) / 0.25) * 0.85);
    q.set('uMouse', pointer.x * calm, pointer.y * calm);
    q.draw();
  };
  gsap.ticker.add(tick);

  return () => {
    gsap.ticker.remove(tick);
    enter.kill();
    pin.kill(true);
    io.disconnect();
    ro.disconnect();
    q.dispose();
    canvas.remove();
    rig.style.transform = '';
    section.classList.remove('is-live');
  };
}
