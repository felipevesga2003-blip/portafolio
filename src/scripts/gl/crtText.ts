import { gsap } from 'gsap';
import { createQuad, GLSL_COMMON } from './quad';

/** Portada y contacto como pantalla de fósforo: el texto real del DOM se
 *  redibuja en un canvas (mismas posiciones y tipografías) y un shader le pone
 *  curvatura, foco que sigue al cursor, aberración cromática, bloom, barrido y
 *  parpadeo. El DOM queda como respaldo accesible. */
const FRAG = `
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform float uTime;
uniform float uFocusR;
uniform float uIn;
uniform float uDpr;
${GLSL_COMMON}
vec3 tap(vec2 uv, float ca){
  return vec3(texture2D(uTex, uv + vec2(ca, 0.0)).r, texture2D(uTex, uv).g, texture2D(uTex, uv - vec2(ca, 0.0)).b);
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / uRes.y;

  // encendido: la imagen se abre desde una línea horizontal
  float open = clamp(uIn, 0.001, 1.0);
  uv.y = 0.5 + (uv.y - 0.5) / open;

  vec2 d = uv - uMouse; d.x *= asp;
  float dist = length(d);
  float bulge = exp(-dist * dist / (uFocusR * uFocusR * 0.7));
  uv -= (uv - uMouse) * 0.05 * bulge;
  uv = barrel(uv, 0.03);

  float tk = floor(uTime * 12.0);
  float glitch = step(0.99, hash(vec2(tk, 3.0)));
  uv.x += glitch * (hash(vec2(floor(uv.y * 40.0), tk)) - 0.5) * 0.005;

  vec3 bg = vec3(0.047, 0.05, 0.042);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(bg * 0.6, 1.0); return; }

  float blur = smoothstep(uFocusR * 0.3, uFocusR * 1.7, dist) * 9.0 * uDpr;
  float ca = (0.6 + blur * 0.35) / uRes.x;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 16.0) * blur;
    float a = fi * 2.39996;
    acc += tap(uv + vec2(cos(a), sin(a)) * r / uRes, ca);
  }
  acc /= 16.0;

  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    glow += texture2D(uTex, uv + vec2(cos(a), sin(a)) * (22.0 * uDpr) / uRes).rgb;
  }
  glow /= 8.0;

  vec3 col = bg + acc * 0.95 + glow * 0.32;
  col *= 0.86 + 0.14 * step(1.0, mod(gl_FragCoord.y, 3.0 * max(uDpr, 1.0) * 0.67));
  col *= 0.965 + 0.035 * hash(vec2(tk, 1.0));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.035;
  col *= smoothstep(1.25, 0.35, length((vUv - 0.5) * vec2(1.0, 1.15)) * 1.35);
  col *= 1.0 + (1.0 - uIn) * 2.5;
  gl_FragColor = vec4(col, 1.0);
}`;

interface Opts {
  gridAlpha: number;
  intro: boolean;
}

export function mountCrtText(section: HTMLElement, opts: Opts, signal: AbortSignal): (() => void) | null {
  const canvas = document.createElement('canvas');
  canvas.className = 'crt-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  const q = createQuad(canvas, FRAG, { alpha: false });
  if (!q) {
    canvas.remove();
    return null;
  }
  section.classList.add('is-gl');

  const tex = document.createElement('canvas');
  const ctx = tex.getContext('2d')!;
  let size = { w: 1, h: 1, dpr: 1 };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const maxDpr = coarse ? 1 : 1.5;

  const paint = () => {
    size = q.resize(1, maxDpr);
    const { w, h, dpr } = size;
    tex.width = w;
    tex.height = h;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const sr = section.getBoundingClientRect();

    // retícula
    const step = Math.min(66, Math.max(44, innerWidth * 0.046)) * dpr;
    ctx.strokeStyle = `rgba(39,179,85,${opts.gridAlpha})`;
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    const ox = (w / 2) % step;
    const oy = (h / 2) % step;
    for (let x = ox; x < w; x += step) (ctx.moveTo(x, 0), ctx.lineTo(x, h));
    for (let y = oy; y < h; y += step) (ctx.moveTo(0, y), ctx.lineTo(w, y));
    ctx.stroke();

    // textos: mismas cajas que el DOM (capa desenfocada de la lente)
    section.querySelectorAll<HTMLElement>('.lens__soft [data-gl-text]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize) * dpr;
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : `${parseFloat(cs.letterSpacing) * dpr}px`;
      const m = ctx.measureText(el.textContent ?? '');
      const asc = m.fontBoundingBoxAscent ?? fs * 0.8;
      const desc = m.fontBoundingBoxDescent ?? fs * 0.2;
      const lh = r.height * dpr;
      const x = (r.left - sr.left) * dpr;
      const y = (r.top - sr.top) * dpr + (lh - (asc + desc)) / 2 + asc;
      ctx.fillStyle = '#2fd866';
      ctx.shadowColor = 'rgba(47,216,102,0.5)';
      ctx.shadowBlur = fs * 0.12;
      ctx.fillText(el.textContent ?? '', x, y);
      ctx.shadowBlur = 0;
    });
    q.texture(0, 'uTex', tex);
    q.set('uDpr', dpr);
    q.set('uFocusR', coarse ? 0.32 : 0.24);
  };

  const mouse = { x: 0.25, y: 0.5 };
  const target = { x: 0.25, y: 0.5 };
  let lastMove = -1e9;
  section.addEventListener(
    'pointermove',
    (e) => {
      const r = section.getBoundingClientRect();
      target.x = (e.clientX - r.left) / r.width;
      target.y = 1 - (e.clientY - r.top) / r.height;
      lastMove = performance.now();
    },
    { signal },
  );

  let visible = true;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
  io.observe(section);
  const ro = new ResizeObserver(() => paint());
  ro.observe(section);
  document.fonts?.ready.then(() => !signal.aborted && paint());

  const s = { in: opts.intro ? 0 : 1 };
  if (opts.intro) gsap.to(s, { in: 1, duration: 1.1, ease: 'expo.out', delay: 0.35 });

  const t0 = performance.now();
  const tick = () => {
    if (!visible || document.hidden) return;
    const now = performance.now();
    const tt = (now - t0) / 1000;
    if (now - lastMove > 2500) {
      // en reposo, el foco recorre el titular
      target.x = 0.5 + Math.sin(tt * 0.35) * 0.32;
      target.y = 0.52 + Math.sin(tt * 0.6) * 0.08;
    }
    mouse.x += (target.x - mouse.x) * 0.08;
    mouse.y += (target.y - mouse.y) * 0.08;
    q.set('uMouse', mouse.x, mouse.y);
    q.set('uTime', tt);
    q.set('uIn', s.in);
    q.draw();
  };
  gsap.ticker.add(tick);

  return () => {
    gsap.ticker.remove(tick);
    io.disconnect();
    ro.disconnect();
    q.dispose();
    canvas.remove();
    section.classList.remove('is-gl');
  };
}
