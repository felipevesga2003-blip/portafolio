import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const root = document.documentElement;

/* ───────── Scroll suave ───────── */
let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ───────── Encendido ───────── */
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

/* ───────── Reloj del OSD ───────── */
const clock = document.querySelector<HTMLElement>('[data-clock]');
if (clock) {
  const tick = () => {
    const d = new Date();
    clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  tick();
  setInterval(tick, 15000);
}

/* ───────── Idioma: recordar la elección ───────── */
document.querySelectorAll<HTMLAnchorElement>('[data-lang]').forEach((a) =>
  a.addEventListener('click', () => {
    try {
      localStorage.setItem('fv-lang', a.dataset.lang!);
    } catch {}
  }),
);

/* ───────── Titulares que siempre caben en el ancho ───────── */
const fitEls = document.querySelectorAll<HTMLElement>('[data-fit]');
const fitAll = () =>
  fitEls.forEach((el) => {
    el.style.setProperty('--fit', '1');
    const box = el.parentElement!;
    const cs = getComputedStyle(box);
    const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const w = el.scrollWidth;
    if (w > avail) el.style.setProperty('--fit', ((avail / w) * 0.98).toFixed(4));
  });
if (fitEls.length) {
  fitAll();
  document.fonts?.ready.then(fitAll);
  addEventListener('resize', fitAll);
}

/* ───────── Lente de enfoque ───────── */
document.querySelectorAll<HTMLElement>('[data-lens]').forEach((el) => {
  const p = { x: 0.22, y: 0.45 };
  const apply = () => {
    el.style.setProperty('--mx', `${p.x * 100}%`);
    el.style.setProperty('--my', `${p.y * 100}%`);
  };
  apply();
  if (reduce) return;

  // En reposo, el foco recorre el titular como un pull-focus.
  const idle = gsap.timeline({ repeat: -1, yoyo: true, onUpdate: apply });
  idle.to(p, { x: 0.82, y: 0.55, duration: 4.5, ease: 'sine.inOut' });

  if (!finePointer) return;
  const zone = el.closest<HTMLElement>('[data-lens-zone]') ?? el;
  const qx = gsap.quickTo(p, 'x', { duration: 0.55, ease: 'power3', onUpdate: apply });
  const qy = gsap.quickTo(p, 'y', { duration: 0.55, ease: 'power3', onUpdate: apply });
  let resume: ReturnType<typeof setTimeout>;
  zone.addEventListener('pointermove', (e) => {
    idle.pause();
    clearTimeout(resume);
    const r = el.getBoundingClientRect();
    qx((e.clientX - r.left) / r.width);
    qy((e.clientY - r.top) / r.height);
    resume = setTimeout(() => idle.invalidate().restart(), 2600);
  });
});

/* ───────── Retícula que sigue al cursor ───────── */
if (finePointer && !reduce) {
  document.querySelectorAll<HTMLElement>('[data-grid-zone]').forEach((zone) => {
    const grid = zone.querySelector<HTMLElement>('.grid-bg');
    if (!grid) return;
    const g = { x: 30, y: 40, rx: 0, ry: 0 };
    const set = () => {
      grid.style.setProperty('--gx', `${g.x}%`);
      grid.style.setProperty('--gy', `${g.y}%`);
      grid.style.setProperty('--tilt-x', `${g.rx}deg`);
      grid.style.setProperty('--tilt-y', `${g.ry}deg`);
    };
    zone.addEventListener('pointermove', (e) => {
      const r = zone.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      gsap.to(g, { x: nx * 100, y: ny * 100, rx: (0.5 - ny) * 6, ry: (nx - 0.5) * 6, duration: 0.9, ease: 'power3', onUpdate: set, overwrite: true });
    });
  });
}

/* ───────── Cintas: velocidad y sentido según el scroll ───────── */
const strips = gsap.utils.toArray<HTMLElement>('.strip');
if (strips.length && lenis && !reduce) {
  const anims = strips.map((s) => s.querySelector('.strip__track')!.getAnimations()[0]).filter(Boolean);
  const state = { rate: 1, skew: 0 };
  let dir = 1;
  lenis.on('scroll', (l: Lenis) => {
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
}

/* ───────── Revelados ───────── */
if (!reduce) {
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 40,
      autoAlpha: 0,
      duration: 1.1,
      ease: 'expo.out',
      delay: Number(el.dataset.reveal) || 0,
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  gsap.utils.toArray<HTMLElement>('.scan').forEach((el) => {
    const img = el.querySelector('img');
    const line = el.querySelector('.scan__line');
    if (!img || !line) return;
    gsap
      .timeline({ scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
      .fromTo(img, { clipPath: 'inset(0 0 100% 0)', scale: 1.08 }, { clipPath: 'inset(0 0 0% 0)', scale: 1, duration: 1.3, ease: 'power3.inOut' })
      .fromTo(line, { top: '0%', autoAlpha: 1 }, { top: '100%', duration: 1.3, ease: 'power3.inOut' }, 0)
      .to(line, { autoAlpha: 0, duration: 0.25 });
  });

  const tv = document.querySelector('.tv__img');
  if (tv) {
    gsap.fromTo(
      tv,
      { scale: 0.86, y: 60 },
      { scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: '.tv', start: 'top bottom', end: 'center center', scrub: true } },
    );
  }
}

/* ───────── Índice: el acento de la página toma el color del canal ───────── */
document.querySelectorAll<HTMLElement>('[data-accent]').forEach((row) => {
  const on = () => root.style.setProperty('--accent', row.dataset.accent!);
  const off = () => root.style.removeProperty('--accent');
  row.addEventListener('pointerenter', on);
  row.addEventListener('focusin', on);
  row.addEventListener('pointerleave', off);
  row.addEventListener('focusout', off);
});

/* ───────── Copiar correo ───────── */
const toast = document.querySelector<HTMLElement>('[data-toast]');
let toastTimer: ReturnType<typeof setTimeout>;
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) =>
  b.addEventListener('click', async () => {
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

/* ───────── Control remoto: ← → y 1–7 ───────── */
const { prev, next, channels } = document.body.dataset;
const list: string[] = channels ? JSON.parse(channels) : [];
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t.closest('input, textarea, [contenteditable]')) return;
  if (e.key === 'ArrowRight' && next) location.href = next;
  else if (e.key === 'ArrowLeft' && prev) location.href = prev;
  else if (/^[1-9]$/.test(e.key) && list[Number(e.key) - 1]) location.href = list[Number(e.key) - 1];
});
