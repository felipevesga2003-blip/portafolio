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
const track = document.querySelector<HTMLElement>('[data-reel-track]');
const slides = track ? [...track.children].map((li) => li as HTMLElement) : [];
const pars = slides.map((s) => s.querySelector<HTMLElement>('[data-par]'));
const reelI = document.querySelector<HTMLElement>('[data-reel-i]');
const reelBar = document.querySelector<HTMLElement>('[data-reel-bar]');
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

  // carrusel fijado: el scroll vertical lo recorre en horizontal
  if (reel && track && wide.matches) {
    const r = reel.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - vh));
    const dist = Math.max(0, track.scrollWidth - innerWidth);
    track.style.transform = `translate3d(${-p * dist}px,0,0)`;
    const cx = innerWidth / 2;
    let best = 0;
    let bestD = Infinity;
    slides.forEach((s, i) => {
      const b = s.getBoundingClientRect();
      const d = (b.left + b.width / 2 - cx) / innerWidth; // −1…1 respecto al centro
      // nítido en el centro; hacia los laterales se aleja, se desenfoca y se atenúa
      const e = clamp((Math.abs(d) - 0.12) / 0.38);
      const k = 1 - e * e * (3 - 2 * e);
      s.style.setProperty('--s', (0.9 + 0.1 * k).toFixed(4));
      s.style.setProperty('--a', (0.45 + 0.55 * k).toFixed(3));
      s.style.setProperty('--b', `${((1 - k) * 7).toFixed(2)}px`);
      const im = pars[i];
      if (im) im.style.transform = `translate3d(${d * -9}%,0,0)`;
      if (Math.abs(d) < bestD) {
        bestD = Math.abs(d);
        best = i;
      }
    });
    if (best !== current && reelI) {
      reelI.textContent = String(best + 1);
      current = best;
    }
    reelBar?.style.setProperty('--prog', p.toFixed(4));
  } else if (track) {
    track.style.transform = '';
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
