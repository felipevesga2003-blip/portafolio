/* El cielo que se abre · página de proyecto
 * Un solo bucle (Lenis + rAF) mueve todo lo ligado al scroll; nada aparece ni desaparece de
 * golpe: cada efecto es función continua de la posición. */
import Lenis from 'lenis';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 901px)');
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lang = document.body.dataset.lang === 'en' ? 'en' : 'es';

const bar = document.querySelector<HTMLElement>('.bar')!;
const cover = document.querySelector<HTMLElement>('[data-cover]')!;
const drift = [...document.querySelectorAll<HTMLElement>('[data-drift]')];
const zooms = [...document.querySelectorAll<HTMLElement>('[data-zoom]')];
const wordsBox = document.querySelector<HTMLElement>('[data-words]');
const words = wordsBox ? [...wordsBox.querySelectorAll<HTMLElement>('.w')] : [];
const stack = document.querySelector<HTMLElement>('[data-stack]');
const layers = stack ? [...stack.querySelectorAll<HTMLElement>('.stack__item')] : [];
const stackI = document.querySelector<HTMLElement>('[data-stack-i]');
const stackCap = document.querySelector<HTMLElement>('[data-stack-cap]');
const caps = layers.map((f) => f.querySelector('img')?.alt ?? '');
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const next = document.querySelector<HTMLElement>('[data-next]');

let lastY = 0;
let lit = -1;
let current = -1;

function update() {
  const y = scrollY;
  const vh = innerHeight;

  // barra: se aparta al bajar, vuelve al subir; sólida pasada la portada
  const coverEnd = cover.offsetTop + cover.offsetHeight;
  if (y > vh * 0.6 && y > lastY + 2) bar.classList.add('is-away');
  else if (y < lastY - 2 || y < vh * 0.6) bar.classList.remove('is-away');
  bar.classList.toggle('is-solid', y > coverEnd - 70);
  lastY = y;
  if (reduce) return;

  // portada: el texto sube algo más rápido; las imágenes se alejan al pasar (parallax)
  for (const el of drift) el.style.transform = `translate3d(0,${y * Number(el.dataset.drift)}px,0)`;
  for (const el of zooms) {
    const r = el.parentElement!.getBoundingClientRect();
    const p = clamp((vh - r.top) / (vh + r.height));
    el.style.transform = `translate3d(0,${(p - 0.5) * -12}%,0) scale(${1.16 - p * 0.14})`;
  }

  // concepto: las palabras se encienden a medida que el párrafo cruza la pantalla
  if (wordsBox && words.length) {
    const r = wordsBox.getBoundingClientRect();
    const p = clamp((vh * 0.82 - r.top) / (r.height * 0.75));
    const n = Math.round(p * words.length);
    if (n !== lit) {
      words.forEach((w, i) => w.classList.toggle('is-on', i < n));
      lit = n;
    }
  }

  // pila: la siguiente imagen se descubre desde abajo; las anteriores retroceden
  if (stack && layers.length) {
    const r = stack.getBoundingClientRect();
    const t = clamp(-r.top / Math.max(1, r.height - vh)) * (layers.length - 1);
    layers.forEach((el, i) => {
      const reveal = i === 0 ? 1 : ease(clamp(t - i + 1));
      const behind = clamp(t - i);
      el.style.clipPath = `inset(${((1 - reveal) * 100).toFixed(2)}% 0 0 0 round 14px)`;
      el.style.transform = `translate3d(0,${((1 - reveal) * 8).toFixed(2)}%,0) scale(${(1 - behind * 0.07).toFixed(4)})`;
      el.style.filter = behind > 0 ? `brightness(${(1 - behind * 0.35).toFixed(3)})` : '';
    });
    const now = Math.min(layers.length - 1, Math.round(t));
    if (now !== current) {
      if (stackI) stackI.textContent = String(now + 1);
      if (stackCap) stackCap.textContent = caps[now];
      current = now;
    }
  }

  // siguiente proyecto: su franja de color crece mientras entra
  if (next) {
    const r = next.getBoundingClientRect();
    const g = clamp((vh - r.top) / (vh * 0.8));
    next.style.setProperty('--grow', (0.12 + 0.88 * g).toFixed(4));
  }
}

let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
  lenis.on('scroll', update);
  const loop = (t: number) => {
    lenis!.raf(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  words.forEach((w) => w.classList.add('is-on'));
}
addEventListener('scroll', () => !lenis && update(), { passive: true });
addEventListener('resize', update);
wide.addEventListener('change', update);
update();

// entradas por vista: muestras de color en cascada y medidas del logo que se dibujan
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in', 'is-drawing');
      io.unobserve(e.target);
    }
  },
  { rootMargin: '0px 0px -15% 0px' },
);
document.querySelectorAll('[data-palette], [data-draw-on-view], [data-rise]').forEach((el) => io.observe(el));
if (reduce) document.querySelectorAll('[data-palette]').forEach((el) => el.classList.add('is-in'));

// copiar colores
const toast = document.querySelector<HTMLElement>('[data-toast]');
let timer: ReturnType<typeof setTimeout> | undefined;
document.querySelectorAll<HTMLButtonElement>('[data-hex]').forEach((b) =>
  b.addEventListener('click', async () => {
    const hex = b.dataset.hex!;
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      /* sin permiso: igual se muestra el código */
    }
    if (!toast) return;
    toast.textContent = `${lang === 'es' ? 'Copiado' : 'Copied'} ${hex}`;
    toast.classList.add('is-on');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('is-on'), 1600);
  }),
);
