import { gsap } from 'gsap';
import { createQuad, GLSL_COMMON } from './quad';

/** Vista previa flotante de la guía de canales: un monitor pequeño que sigue al
 *  cursor y «cambia de canal» (estática) al pasar de un proyecto a otro. */
const FRAG = `
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uStatic;
uniform float uImgAsp;
${GLSL_COMMON}
void main(){
  vec2 uv = barrel(vUv, 0.08);
  vec2 c = uv * 2.0 - 1.0;
  vec2 e = abs(c);
  float r = 0.16;
  vec2 q = max(e - (1.0 - r), 0.0);
  float corner = length(q) / r;
  float mask = smoothstep(1.0, 0.92, corner) * step(e.x, 1.0) * step(e.y, 1.0);

  // cubrir (object-fit: cover)
  float asp = uRes.x / uRes.y;
  vec2 tuv = uv - 0.5;
  if (uImgAsp > asp) tuv.x *= asp / uImgAsp; else tuv.y *= uImgAsp / asp;
  tuv += 0.5;

  float tk = floor(uTime * 16.0);
  tuv.x += (hash(vec2(floor(tuv.y * 70.0), tk)) - 0.5) * 0.02 * uStatic;
  float ca = 0.003 + uStatic * 0.01;
  vec3 col = vec3(texture2D(uTex, tuv + vec2(ca, 0.0)).r, texture2D(uTex, tuv).g, texture2D(uTex, tuv - vec2(ca, 0.0)).b);
  col *= 0.82 + 0.18 * step(1.0, mod(gl_FragCoord.y, 3.0));
  float n = hash(floor(gl_FragCoord.xy / 2.0) + fract(uTime) * 77.0);
  col = mix(col, vec3(n) * vec3(0.82, 1.0, 0.86), uStatic);
  col += (n - 0.5) * 0.05;
  col *= smoothstep(1.35, 0.4, length(c));
  gl_FragColor = vec4(col * mask, mask);
}`;

export function mountPreview(list: HTMLElement, signal: AbortSignal): (() => void) | null {
  if (!matchMedia('(pointer: fine)').matches) return null;
  const rows = [...list.querySelectorAll<HTMLElement>('[data-preview]')];
  if (!rows.length) return null;

  const wrap = document.createElement('div');
  wrap.className = 'preview';
  wrap.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const label = document.createElement('span');
  label.className = 'preview__ch';
  wrap.append(canvas, label);
  document.body.append(wrap);

  const q = createQuad(canvas, FRAG);
  if (!q) {
    wrap.remove();
    return null;
  }
  q.resize(1, 2);

  const imgs = new Map<string, HTMLImageElement>();
  const load = (src: string) => {
    let im = imgs.get(src);
    if (!im) {
      im = new Image();
      im.decoding = 'async';
      im.src = src;
      imgs.set(src, im);
    }
    return im;
  };
  // precarga en segundo plano
  rows.forEach((r) => load(r.dataset.preview!));

  const s = { st: 0, show: 0 };
  const pos = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, vx: 0 };
  let current = '';

  const setImage = (src: string) => {
    const im = load(src);
    const apply = () => {
      if (current !== src) return;
      q.texture(0, 'uTex', im);
      q.set('uImgAsp', im.naturalWidth / im.naturalHeight);
    };
    if (im.complete && im.naturalWidth) apply();
    else im.addEventListener('load', apply, { once: true });
  };

  rows.forEach((row) => {
    row.addEventListener('pointerenter', () => {
      const src = row.dataset.preview!;
      if (src === current) return;
      current = src;
      label.textContent = row.dataset.ch ?? '';
      gsap.killTweensOf(s, 'st');
      gsap.fromTo(s, { st: 1 }, { st: 0, duration: 0.45, ease: 'power2.out', delay: 0.06 });
      setTimeout(() => setImage(src), 60);
      gsap.to(s, { show: 1, duration: 0.5, ease: 'expo.out' });
    }, { signal });
  });
  list.addEventListener('pointerleave', () => {
    gsap.to(s, { show: 0, duration: 0.35, ease: 'power2.in' });
    current = '';
  }, { signal });
  addEventListener('pointermove', (e) => {
    pos.tx = e.clientX;
    pos.ty = e.clientY;
  }, { signal });

  const t0 = performance.now();
  const tick = () => {
    if (s.show < 0.01) {
      wrap.style.opacity = '0';
      return;
    }
    const dx = (pos.tx - pos.x) * 0.14;
    pos.x += dx;
    pos.y += (pos.ty - pos.y) * 0.14;
    pos.vx += (dx - pos.vx) * 0.2;
    wrap.style.opacity = String(s.show);
    wrap.style.transform = `translate(${pos.x + 36}px, ${pos.y - 270}px) rotate(${gsap.utils.clamp(-8, 8, pos.vx * 0.35)}deg) scale(${0.85 + s.show * 0.15})`;
    q.set('uTime', (performance.now() - t0) / 1000);
    q.set('uStatic', s.st);
    q.draw();
  };
  gsap.ticker.add(tick);

  return () => {
    gsap.ticker.remove(tick);
    q.dispose();
    wrap.remove();
  };
}
