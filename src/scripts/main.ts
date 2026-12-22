import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { navigate } from 'astro:transitions/client';
import { glSupported } from './gl/quad';
import { mountOverlay, type Overlay } from './gl/overlay';
import { mountCrtText } from './gl/crtText';
import { mountPreview } from './gl/preview';

gsap.registerPlugin(ScrollTrigger);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const root = document.documentElement;
const canGL = !reduce && glSupported();

/* ═════════════ Una sola vez (persiste entre páginas) ═════════════ */

let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

let overlay: Overlay | null = null;
const crtCanvas = document.getElementById('crt-gl') as HTMLCanvasElement | null;
if (canGL && crtCanvas) overlay = mountOverlay(crtCanvas);

const boot = document.getElementById('boot');
if (boot && !root.classList.contains('booted')) {
  try {
    sessionStorage.setItem('fv-boot', '1');
  } catch {}
  if (reduce) boot.remove();
  else {
    boot.classList.add('is-on');
    setTimeout(() => boot.remove(), 1700);
  }
}

/* Control remoto por teclado: ← → y 1–9 (0 = guía). */
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]')) return;
  const { prev, next, channels, home } = document.body.dataset;
  const list: string[] = channels ? JSON.parse(channels) : [];
  if (e.key === 'ArrowRight' && next) navigate(next);
  else if (e.key === 'ArrowLeft' && prev) navigate(prev);
  else if (e.key === '0' && home) navigate(home);
  else if (/^[1-9]$/.test(e.key) && list[Number(e.key) - 1]) navigate(list[Number(e.key) - 1]);
});

/* Zapping entre páginas: estática mientras carga la siguiente. */
document.addEventListener('astro:before-preparation', (e) => {
  if (!overlay) return;
  const ev = e as Event & { loader: () => Promise<void> };
  const load = ev.loader;
  ev.loader = async () => {
    await Promise.all([load(), overlay!.zapIn(), new Promise((r) => setTimeout(r, 260))]);
  };
});
document.addEventListener('astro:before-swap', () => cleanupPage());
document.addEventListener('astro:after-swap', () => {
  root.classList.add('js', 'booted');
  if (overlay) root.classList.add('gl-on');
  lenis?.scrollTo(0, { immediate: true, force: true });
  lenis?.resize();
});

let firstLoad = true;
document.addEventListener('astro:page-load', () => {
  initPage();
  if (!firstLoad) {
    overlay?.zapOut();
    flashChannel();
  }
  firstLoad = false;
});

function flashChannel() {
  const big = document.querySelector<HTMLElement>('[data-osd-big]');
  if (!big || reduce) return;
  gsap.fromTo(big, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4, delay: 1.5, ease: 'steps(3)' });
  gsap.from('main', { y: 26, skewX: -2.5, filter: 'brightness(1.9) contrast(1.3)', duration: 0.7, ease: 'expo.out', clearProps: 'all' });
}

/* ═════════════ Por página ═════════════ */

let ctrl: AbortController | null = null;
let cleanups: Array<() => void> = [];

function cleanupPage() {
  ctrl?.abort();
  cleanups.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
  cleanups = [];
  ScrollTrigger.getAll().forEach((t) => t.kill());
  root.style.removeProperty('--accent-hover');
}

function initPage() {
  ctrl = new AbortController();
  const signal = ctrl.signal;
  const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, type: K | string, fn: (e: any) => void) =>
    el.addEventListener(type, fn, { signal });

  /* Reloj del OSD */
  const clock = document.querySelector<HTMLElement>('[data-clock]');
  if (clock) {
    const tick = () => {
      const d = new Date();
      clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    tick();
    const id = setInterval(tick, 15000);
    cleanups.push(() => clearInterval(id));
  }

  /* Idioma: recordar la elección */
  document.querySelectorAll<HTMLAnchorElement>('[data-lang]').forEach((a) =>
    on(a, 'click', () => {
      try {
        localStorage.setItem('fv-lang', a.dataset.lang!);
      } catch {}
    }),
  );

  /* Pantallas de fósforo (portada y contacto) en WebGL */
  let crtCount = 0;
  if (canGL) {
    document.querySelectorAll<HTMLElement>('[data-crt]').forEach((sec) => {
      const off = mountCrtText(sec, { gridAlpha: Number(sec.dataset.crt) || 0.3, intro: sec.classList.contains('hero') }, signal);
      if (off) {
        cleanups.push(off);
        crtCount++;
      }
    });
  }

  /* Respaldo sin WebGL: titulares que caben + lente CSS + retícula */
  const fitEls = document.querySelectorAll<HTMLElement>('[data-fit]');
  const fitAll = () =>
    fitEls.forEach((el) => {
      el.style.setProperty('--fit', '1');
      const box = el.parentElement!;
      const cs = getComputedStyle(box);
      const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (el.scrollWidth > avail) el.style.setProperty('--fit', ((avail / el.scrollWidth) * 0.98).toFixed(4));
    });
  if (fitEls.length) {
    fitAll();
    document.fonts?.ready.then(() => !signal.aborted && fitAll());
    on(window, 'resize', fitAll);
  }
  if (!crtCount) initCssLens(signal, on);

  /* Cintas: velocidad y sentido según el scroll */
  const strips = [...document.querySelectorAll<HTMLElement>('.strip')];
  if (strips.length && lenis && !reduce) {
    const anims = strips.map((s) => s.querySelector('.strip__track')!.getAnimations()[0]).filter(Boolean);
    const state = { rate: 1, skew: 0 };
    let dir = 1;
    const off = lenis.on('scroll', (l: Lenis) => {
      if (l.velocity !== 0) dir = l.velocity > 0 ? 1 : -1;
      const v = Math.min(Math.abs(l.velocity), 60);
      gsap.to(state, {
        rate: dir * (1 + v / 6),
        skew: gsap.utils.clamp(-4, 4, -l.velocity / 8),
        duration: 0.4,
        overwrite: true,
        onUpdate: () => {
          anims.forEach((a) => (a.playbackRate = state.rate));
          strips.forEach((s) => s.style.setProperty('--skew', `${state.skew}deg`));
        },
      });
    });
    cleanups.push(off);
  }

  /* Revelados */
  if (!reduce) {
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      gsap.from(el, {
        y: 40,
        autoAlpha: 0,
        duration: 1.1,
        ease: 'expo.out',
        delay: Number(el.dataset.reveal) || 0,
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });
    document.querySelectorAll<HTMLElement>('.scan').forEach((el) => {
      const img = el.querySelector('img');
      const line = el.querySelector('.scan__line');
      if (!img || !line) return;
      gsap
        .timeline({ scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
        .fromTo(img, { clipPath: 'inset(0 0 100% 0)', scale: 1.08 }, { clipPath: 'inset(0 0 0% 0)', scale: 1, duration: 1.3, ease: 'power3.inOut' })
        .fromTo(line, { top: '0%', autoAlpha: 1 }, { top: '100%', duration: 1.3, ease: 'power3.inOut' }, 0)
        .to(line, { autoAlpha: 0, duration: 0.25 });
    });
  }

  /* Televisor: 3D si hay WebGL; si no, la imagen con un zoom suave */
  const tvSec = document.querySelector<HTMLElement>('.tv');
  if (tvSec) {
    on(tvSec, 'tv:enter', () => (lenis ? lenis.scrollTo('#proyectos', { duration: 1.6 }) : document.getElementById('proyectos')?.scrollIntoView()));
    if (canGL) {
      import('./gl/tv')
        .then(({ mountTV }) => mountTV(tvSec, signal))
        .then((off) => {
          if (!off) return tvFallback(tvSec);
          if (signal.aborted) return off();
          cleanups.push(off);
          ScrollTrigger.refresh();
        })
        .catch(() => tvFallback(tvSec));
    } else if (!reduce) tvFallback(tvSec);
  }

  /* Guía: acento por canal + vista previa flotante */
  document.querySelectorAll<HTMLElement>('[data-accent]').forEach((row) => {
    const enter = () => root.style.setProperty('--accent', row.dataset.accent!);
    const leave = () => root.style.removeProperty('--accent');
    on(row, 'pointerenter', enter);
    on(row, 'focusin', enter);
    on(row, 'pointerleave', leave);
    on(row, 'focusout', leave);
  });
  const list = document.querySelector<HTMLElement>('.index__list');
  if (list && canGL) {
    const off = mountPreview(list, signal);
    if (off) cleanups.push(off);
  }

  /* Copiar correo */
  const toast = document.querySelector<HTMLElement>('[data-toast]');
  let toastTimer: ReturnType<typeof setTimeout>;
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) =>
    on(b, 'click', async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy!);
        if (toast) {
          toast.textContent = b.dataset.copied ?? '✓';
          toast.classList.add('is-on');
          clearTimeout(toastTimer);
          toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2400);
        }
      } catch {
        location.href = `mailto:${b.dataset.copy}`;
      }
    }),
  );

  ScrollTrigger.refresh();
}

function tvFallback(sec: HTMLElement) {
  const img = sec.querySelector('.tv__img');
  if (!img || reduce) return;
  gsap.fromTo(img, { scale: 0.86, y: 60 }, { scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'center center', scrub: true } });
}

function initCssLens(signal: AbortSignal, on: (el: EventTarget, type: string, fn: (e: any) => void) => void) {
  document.querySelectorAll<HTMLElement>('[data-lens]').forEach((el) => {
    const p = { x: 0.22, y: 0.45 };
    const apply = () => {
      el.style.setProperty('--mx', `${p.x * 100}%`);
      el.style.setProperty('--my', `${p.y * 100}%`);
    };
    apply();
    if (reduce) return;
    const idle = gsap.timeline({ repeat: -1, yoyo: true, onUpdate: apply });
    idle.to(p, { x: 0.82, y: 0.55, duration: 4.5, ease: 'sine.inOut' });
    cleanups.push(() => idle.kill());
    if (!finePointer) return;
    const zone = el.closest<HTMLElement>('[data-lens-zone]') ?? el;
    const qx = gsap.quickTo(p, 'x', { duration: 0.55, ease: 'power3', onUpdate: apply });
    const qy = gsap.quickTo(p, 'y', { duration: 0.55, ease: 'power3', onUpdate: apply });
    let resume: ReturnType<typeof setTimeout>;
    on(zone, 'pointermove', (e: PointerEvent) => {
      idle.pause();
      clearTimeout(resume);
      const r = el.getBoundingClientRect();
      qx((e.clientX - r.left) / r.width);
      qy((e.clientY - r.top) / r.height);
      resume = setTimeout(() => !signal.aborted && idle.invalidate().restart(), 2600);
    });
  });
}
