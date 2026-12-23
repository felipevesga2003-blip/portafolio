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
const reel = document.querySelector<HTMLElement>('[data-reel]');
const drum = document.querySelector<HTMLElement>('[data-drum]');
const ring = document.querySelector<HTMLElement>('[data-ring]');
const items = ring ? [...ring.children].map((li) => li as HTMLElement) : [];
const reelI = document.querySelector<HTMLElement>('[data-reel-i]');
const reelCap = document.querySelector<HTMLElement>('[data-reel-cap]');
const caps = items.map((li) => li.querySelector('img')?.alt ?? '');
// geometría del tambor: cada mockup en su cara, radio según su ancho
const N = items.length;
const step = N ? 360 / N : 0;
let radius = 0;
function layoutDrum() {
  if (!drum || !ring || !N) return;
  const W = drum.clientWidth;
  const H = drum.clientHeight;
  const portrait = W / H < 1;
  const w = portrait ? W * 0.64 : Math.min(W * 0.44, H * 0.7 * 1.5);
  const h = portrait ? w * 1.15 : w / 1.5;
  ring.style.setProperty('--w', `${w}px`);
  ring.style.setProperty('--h', `${h}px`);
  radius = (w / 2 / Math.tan(Math.PI / Math.max(N, 4))) * 1.08 + w * 0.06;
}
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

  // ventanilla: el tambor gira con el scroll; el mockup de frente queda nítido, los demás
  // se alejan en escorzo, se atenúan y se desenfocan
  if (reel && ring && N) {
    const r = reel.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - vh));
    const rot = -p * (N - 1) * step;
    ring.style.transform = `translate3d(0,0,${-radius}px) rotateY(${rot}deg)`;
    let best = 0;
    let bestA = 999;
    items.forEach((li, i) => {
      let a = (i * step + rot) % 360;
      if (a > 180) a -= 360;
      if (a < -180) a += 360;
      const e = clamp(Math.abs(a) / 70);
      li.style.transform = `rotateY(${i * step}deg) translate3d(0,0,${radius}px)`;
      li.style.opacity = (1 - e * 0.75).toFixed(3);
      li.style.filter = `blur(${(e * 6).toFixed(2)}px) brightness(${(1 - e * 0.25).toFixed(3)})`;
      if (Math.abs(a) < bestA) {
        bestA = Math.abs(a);
        best = i;
      }
    });
    if (best !== current) {
      if (reelI) reelI.textContent = String(best + 1);
      if (reelCap) reelCap.textContent = caps[best];
      current = best;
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
addEventListener('resize', () => {
  layoutDrum();
  update();
});
wide.addEventListener('change', update);
layoutDrum();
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
