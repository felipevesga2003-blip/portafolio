/* El cielo que se abre · portada
 * Un solo reloj (Lenis + requestAnimationFrame) mueve: la cámara del cielo, el altímetro,
 * la pista horizontal de proyectos y las nubes que cruzan por delante. */
import Lenis from 'lenis';
import { createSky } from './sky';
import { createLoader } from './loader';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
const root = document.documentElement;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

// pantalla de carga: el scroll espera hasta llegar a crucero
const loading = createLoader({ reduce, onFinish: () => lenis?.start() });

const canvas = document.querySelector<HTMLCanvasElement>('[data-sky]')!;
const hero = document.querySelector<HTMLElement>('[data-hero]')!;
const work = document.querySelector<HTMLElement>('[data-work]')!;
const track = document.querySelector<HTMLElement>('[data-track]')!;
const ground = document.querySelector<HTMLElement>('[data-ground]')!;
const wisps = [...document.querySelectorAll<HTMLElement>('[data-wisp]')];
const altiVal = document.querySelector<HTMLElement>('[data-alti]')!;
const altiScale = document.querySelector<HTMLElement>('[data-alti-scale]')!;
const h1 = document.querySelectorAll<HTMLElement>('.hero__h1 span');
const bar = document.querySelector<HTMLElement>('.bar')!;
const alti = document.querySelector<HTMLElement>('.alti')!;
const contactEl = document.querySelector<HTMLElement>('#contacto')!;
let barMode = '';
let lastY = 0;

// medidas de la página (se recalculan al cambiar el tamaño)
let heroTop = 0;
let heroLen = 1;
let workTop = 0;
let workLen = 1;
let groundTop = 0;
let trackDist = 0;
function measure() {
  const y = scrollY;
  const hr = hero.getBoundingClientRect();
  heroTop = hr.top + y;
  heroLen = Math.max(1, hr.height - innerHeight);
  const wr = work.getBoundingClientRect();
  workTop = wr.top + y;
  workLen = Math.max(1, wr.height - innerHeight);
  groundTop = ground.getBoundingClientRect().top + y;
  trackDist = Math.max(0, track.scrollWidth - innerWidth);
}

// estado del cursor
let mx = 0;
let my = 0;
if (!mobile) {
  addEventListener('pointermove', (e) => {
    mx = (e.clientX / innerWidth) * 2 - 1;
    my = (e.clientY / innerHeight) * 2 - 1;
  });
}

const fmt = new Intl.NumberFormat(document.body.dataset.lang === 'en' ? 'en-US' : 'es-CO');
let sky: Awaited<ReturnType<typeof createSky>> | null = null;
let lastFg = '';

function onFrame({ altitude, sky: hex }: { altitude: number; sky: string }) {
  const rounded = Math.round(altitude / 10) * 10;
  altiVal.textContent = `${fmt.format(rounded)} m`;
  altiScale.style.setProperty('--alti-y', `${(altitude / 20) % 60}px`);
  // texto claro u oscuro según la luminancia del cielo plano
  const n = parseInt(hex.slice(1), 16);
  const l = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  // con margen (histéresis): cerca del umbral no rebota entre claro y oscuro
  const dark = lastFg === '#10204A' ? l > 0.58 : l > 0.66;
  const fg = dark ? '#10204A' : '#F7F6F2';
  if (fg !== lastFg) {
    root.style.setProperty('--fg', fg);
    lastFg = fg;
  }
  root.style.setProperty('--sky-now', hex);
}

function update() {
  const y = scrollY;
  // el cristal de la barra aparece de forma continua con los primeros píxeles de scroll
  const g = clamp(y / 140);
  bar.style.setProperty('--glass', (g * g * (3 - 2 * g)).toFixed(3));
  const p = clamp((y - heroTop) / heroLen);
  // q: desde el final de la portada hasta que la tierra cubre la pantalla
  const q = clamp((y - (heroTop + heroLen)) / Math.max(1, groundTop - (heroTop + heroLen)));
  root.style.setProperty('--p', p.toFixed(4));
  sky?.set({ p, q, mx, my });

  // pista de proyectos: avanza en horizontal mientras su sección está fijada
  const w = clamp((y - workTop) / workLen);
  track.style.transform = `translate3d(${-w * trackDist}px,0,0)`;
  for (const el of wisps) {
    const speed = Number(el.dataset.wisp);
    el.style.transform = `translate3d(${-w * trackDist * speed}px,0,0)`;
  }

  // aterrizaje: la nube de papel crece mientras la tierra sube a la pantalla
  const gt = groundTop - y;
  const land = clamp((innerHeight - gt) / (innerHeight * 0.95));
  ground.style.setProperty('--land', land.toFixed(4));
  ground.classList.toggle('is-landed', land >= 1 || reduce);

  // barra: transparente sobre el cielo; sólida (con el color de la sección) en tierra
  const contactTop = contactEl.getBoundingClientRect().top;
  const mode = contactTop <= 64 ? 'night' : land >= 1 ? 'paper' : y > 40 ? 'float' : 'sky';
  if (mode !== barMode) {
    bar.dataset.mode = mode;
    barMode = mode;
  }
  // la barra se aparta al bajar y vuelve al subir (pasada la portada)
  const down = y > lastY + 2;
  const up = y < lastY - 2;
  if (y > heroTop + heroLen * 0.95 && down) bar.classList.add('is-away');
  else if (up || y < heroTop + heroLen * 0.95) bar.classList.remove('is-away');
  lastY = y;
  // en móvil el altímetro solo acompaña el descenso de la portada
  const altiOut = mobile ? clamp((y - (heroTop + heroLen * 0.9)) / 200) : clamp((y - groundTop) / 240);
  alti.style.opacity = String(1 - altiOut);

  // sin WebGL el altímetro también baja con el scroll
  if (!sky) onFrame({ altitude: 10000 * (1 - clamp(y / Math.max(1, groundTop))), sky: '#2E86D8' });
}

measure();
addEventListener('resize', () => {
  measure();
  sky?.resize();
  update();
});

let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
  if (root.classList.contains('is-loading')) lenis.stop();
  lenis.on('scroll', update);
  const loop = (t: number) => {
    lenis!.raf(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  addEventListener('scroll', update, { passive: true });
}
// los enlaces internos (#proyectos…) también viajan con Lenis
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href')!;
    const target = id.length > 1 ? document.querySelector<HTMLElement>(id) : null;
    if (!target || !lenis) return;
    e.preventDefault();
    lenis.scrollTo(target, { duration: 1.6 });
    history.replaceState(null, '', id);
  }),
);

// el cielo arranca cuando las fotos y la fuente están listas
createSky(canvas, {
  mobile,
  reduce,
  line1: h1[0]?.textContent ?? '',
  line2: h1[1]?.textContent ?? '',
  font: "'Funnel Display Variable'",
  onFrame,
  // las fotos son casi todo el peso; la fuente y el primer cuadro, el resto
  onProgress: (p) => loading.progress(p * 0.9),
})
  .then((s) => {
    sky = s;
    update();
    root.classList.add('gl');
    // el panel se va cuando el primer cuadro del cielo ya está pintado debajo
    s.once();
    requestAnimationFrame(() => requestAnimationFrame(() => loading.done()));
    if (reduce) {
      s.once();
      addEventListener('scroll', () => s.once(), { passive: true });
      return;
    }
    // render continuo solo mientras se ve el cielo
    const io = new IntersectionObserver(([en]) => (en.isIntersecting ? s.start() : s.stop()), { threshold: 0 });
    const sentinel = document.createElement('div');
    sentinel.style.cssText = 'position:absolute;left:0;width:1px;top:0;pointer-events:none';
    document.body.prepend(sentinel);
    const fit = () => (sentinel.style.height = `${groundTop + innerHeight * 0.2}px`);
    fit();
    addEventListener('resize', fit);
    io.observe(sentinel);
    document.addEventListener('visibilitychange', () => (document.hidden ? s.stop() : s.start()));
  })
  .catch((err) => {
    console.warn('Cielo sin WebGL', err);
    loading.done();
  });

update();
