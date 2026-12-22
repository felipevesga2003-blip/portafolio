import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { navigate } from 'astro:transitions/client';
import { sound } from './sound';
import { glSupported } from './gl/quad';
import { mountOverlay, type Overlay } from './gl/overlay';
import { mountCrtText } from './gl/crtText';
import { mountPreview } from './gl/preview';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin, Draggable, InertiaPlugin);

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

/* Control remoto por teclado: ← → y 1–9 (0 = guía). Incluye el código Konami. */
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let kpos = 0;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.target as HTMLElement).closest('input, textarea, [contenteditable], dialog[open]')) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  kpos = key === KONAMI[kpos] ? kpos + 1 : key === KONAMI[0] ? 1 : 0;
  if (kpos === KONAMI.length) {
    kpos = 0;
    lostSignal();
    return;
  }
  if (kpos >= 4) return; // a mitad del código, las flechas no cambian de canal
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
  sound.zap();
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

/* Botones globales (delegados: el DOM cambia entre páginas) */
document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  if (el.closest('[data-sound]')) {
    sound.toggle();
    syncSoundButton();
  } else if (el.closest('[data-power-off]')) powerOff();
  else if (el.closest('[data-power-on]')) powerOn();
  else if (el.closest('.remote a, .tt__keys a, .row')) sound.click();
});
addEventListener('pointerdown', () => sound.restartHum(), { once: true });

function syncSoundButton() {
  const b = document.querySelector<HTMLButtonElement>('[data-sound]');
  if (!b) return;
  const { sndOn, sndOff } = document.body.dataset;
  b.textContent = (sound.enabled ? sndOn : sndOff) ?? '';
  b.setAttribute('aria-pressed', String(sound.enabled));
}

/* Pestaña en segundo plano: «CH --» */
let realTitle = document.title;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    realTitle = document.title;
    document.title = document.body.dataset.away ?? realTitle;
  } else document.title = realTitle;
});

/* Apagar / encender */
let offTl: gsap.core.Timeline | null = null;
function powerOff() {
  const off = document.querySelector<HTMLElement>('[data-off]');
  const main = document.getElementById('main');
  if (!off || !main) return;
  sound.powerOff();
  lenis?.stop();
  const originY = -main.getBoundingClientRect().top + innerHeight / 2;
  gsap.set(main, { transformOrigin: `50% ${originY}px` });
  offTl = gsap
    .timeline()
    .to(['.osd', '.remote', '.crt'], { autoAlpha: 0, duration: 0.15 }, 0)
    .to(main, { scaleY: 0.004, filter: 'brightness(6)', duration: 0.28, ease: 'power4.in' }, 0)
    .to(main, { scaleX: 0, duration: 0.18, ease: 'power3.in' })
    .add(() => {
      off.hidden = false;
      off.querySelector<HTMLElement>('[data-power-on]')?.focus({ preventScroll: true });
    });
}
function powerOn() {
  const off = document.querySelector<HTMLElement>('[data-off]');
  if (!off) return;
  off.hidden = true;
  sound.powerOn();
  sound.restartHum();
  const done = () => {
    gsap.set(['#main', '.osd', '.remote', '.crt'], { clearProps: 'all' });
    lenis?.start();
  };
  if (offTl) {
    offTl.eventCallback('onReverseComplete', done);
    offTl.timeScale(1.4).reverse();
  } else done();
}

/* Código Konami: señal perdida */
function lostSignal() {
  if (document.querySelector('.lost')) return;
  const el = document.createElement('div');
  el.className = 'lost';
  el.setAttribute('aria-hidden', 'true');
  const bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0']
    .map((c) => `<i style="background:${c}"></i>`)
    .join('');
  el.innerHTML = `<div class="lost__bars">${bars}</div><div class="lost__txt">${(document.body.dataset.lost ?? 'NO SIGNAL').replace('Ñ', '<span class="ntilde">N</span>')}</div>`;
  document.body.append(el);
  sound.zap();
  overlay?.zapIn();
  setTimeout(() => {
    overlay?.zapOut();
    gsap.to(el, { autoAlpha: 0, duration: 0.3, ease: 'steps(3)', onComplete: () => el.remove() });
  }, 1900);
}

let firstLoad = true;
document.addEventListener('astro:page-load', () => {
  initPage();
  syncSoundButton();
  realTitle = document.title;
  if (!firstLoad) {
    overlay?.zapOut();
    sound.resume();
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
  const clocks = document.querySelectorAll<HTMLElement>('[data-clock]');
  if (clocks.length) {
    const tick = () => {
      const d = new Date();
      const txt = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      clocks.forEach((c) => (c.textContent = txt));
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
      import('./gl/tvPhoto')
        .then(({ mountTVPhoto }) => mountTVPhoto(tvSec, signal))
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

  /* Teletexto: el número de página «busca» hasta la sección pedida */
  const ttNum = document.querySelector<HTMLElement>('[data-tt-num]');
  if (ttNum) {
    const st = { n: 100 };
    const show = (n: number) => {
      gsap.to(st, { n, duration: 0.6, ease: 'steps(6)', overwrite: true, onUpdate: () => (ttNum.textContent = String(Math.round(st.n))) });
    };
    document.querySelectorAll<HTMLAnchorElement>('[data-tt-page]').forEach((a) => on(a, 'click', () => show(Number(a.dataset.ttPage))));
    [0, 1, 2, 3].forEach((i) => {
      const target = document.getElementById(`tt-${i}`);
      if (!target) return;
      ScrollTrigger.create({
        trigger: i === 0 ? target.parentElement! : target,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: (self) => self.isActive && show(100 + i),
      });
    });
  }

  /* Texto que se «sintoniza» (scramble) al entrar */
  if (!reduce) {
    document.querySelectorAll<HTMLElement>('[data-scramble]').forEach((el) => {
      const text = el.textContent ?? '';
      ScrollTrigger.create({
        trigger: el,
        start: 'top 85%',
        once: true,
        onEnter: () => gsap.to(el, { duration: 1.6, scrambleText: { text, chars: '▒░▓█01', speed: 0.6, revealDelay: 0.2 }, ease: 'none' }),
      });
    });
  }

  /* Galería arrastrable con inercia + visor */
  const gal = document.querySelector<HTMLElement>('[data-gallery]');
  const track = gal?.querySelector<HTMLElement>('[data-gallery-track]');
  if (gal && track) {
    const items = [...track.querySelectorAll<HTMLElement>('.gal__item')];
    const bounds = () => ({ minX: Math.min(0, gal.clientWidth - track.scrollWidth), maxX: 0 });
    let lastX = 0;
    const skew = { v: 0 };
    const update = () => {
      const x = Number(gsap.getProperty(track, 'x'));
      const v = x - lastX;
      lastX = x;
      gsap.to(skew, {
        v: gsap.utils.clamp(-6, 6, v * -0.25),
        duration: 0.4,
        ease: 'power3',
        overwrite: true,
        onUpdate: () => items.forEach((it) => it.style.setProperty('--skew', `${skew.v.toFixed(2)}deg`)),
      });
      const w = gal.clientWidth;
      items.forEach((it) => {
        const r = it.getBoundingClientRect();
        const c = (r.left + r.width / 2 - w / 2) / w;
        it.style.setProperty('--px', `${(-c * 40).toFixed(1)}px`);
      });
    };
    const settle = () => gsap.to(skew, { v: 0, duration: 0.5, overwrite: true, onUpdate: () => items.forEach((it) => it.style.setProperty('--skew', `${skew.v.toFixed(2)}deg`)) });
    let moved = false;
    const [drag] = Draggable.create(track, {
      type: 'x',
      inertia: true,
      bounds: bounds(),
      edgeResistance: 0.8,
      dragClickables: true,
      allowNativeTouchScrolling: true,
      onPress: () => (moved = false),
      onDrag: () => {
        moved = true;
        update();
      },
      onThrowUpdate: update,
      onThrowComplete: settle,
    });
    on(window, 'resize', () => drag.applyBounds(bounds()));
    on(gal, 'wheel', (e: WheelEvent) => {
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
      e.preventDefault();
      const b = bounds();
      gsap.to(track, { x: gsap.utils.clamp(b.minX, 0, Number(gsap.getProperty(track, 'x')) - e.deltaX * 1.5), duration: 0.5, ease: 'power3', onUpdate: update, onComplete: settle });
    });
    update();
    cleanups.push(() => drag.kill());

    const box = document.querySelector<HTMLDialogElement>('[data-lightbox]');
    const bimg = box?.querySelector<HTMLImageElement>('[data-lightbox-img]');
    items.forEach((it) => {
      on(it, 'focus', () => {
        if (!it.matches(':focus-visible')) return;
        const b = bounds();
        const target = gsap.utils.clamp(b.minX, 0, -(it.offsetLeft - gal.clientWidth / 2 + it.clientWidth / 2));
        gsap.to(track, { x: target, duration: 0.6, ease: 'power3', onUpdate: update, onComplete: settle });
      });
      on(it, 'click', () => {
        if (moved || !box || !bimg) return;
        bimg.src = it.dataset.full!;
        bimg.alt = it.dataset.alt ?? '';
        box.showModal();
        lenis?.stop();
        sound.click();
        if (!reduce) gsap.fromTo(bimg, { scaleY: 0.01, filter: 'brightness(4)' }, { scaleY: 1, filter: 'brightness(1)', duration: 0.45, ease: 'expo.out' });
      });
    });
    if (box) {
      on(box, 'close', () => lenis?.start());
      on(box, 'click', (e: MouseEvent) => {
        if (e.target === box || (e.target as HTMLElement).closest('[data-lightbox-close]')) box.close();
      });
    }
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
