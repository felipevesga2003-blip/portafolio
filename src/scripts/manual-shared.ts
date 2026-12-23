/* Manual de marca · piezas compartidas entre portada y capítulos */

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
export const lang = document.body.dataset.lang === 'en' ? 'en' : 'es';
export const fmt = (n: number) => n.toFixed(2).replace('.', lang === 'es' ? ',' : '.');

/** Guía en cruz que sigue al cursor sobre un escenario, con lectura relativa al logo
 *  (1 = ancho del logo) e imán en ejes y bordes de la caja. */
export function initGuide(stage: HTMLElement) {
  if (!canHover) return;
  const read = stage.querySelector<HTMLElement>('.guide__read');
  if (!read) return;
  const logo = stage.querySelector<HTMLElement>('[data-logo]');
  const box = logo?.querySelector('.m--box');
  const [axisH, axisV] = logo ? [...logo.querySelectorAll('.m--axis')] : [];
  const SNAP = 8;
  const clear = () => [box, axisH, axisV].forEach((el) => el?.classList.remove('is-snap'));

  stage.addEventListener('pointerenter', () => stage.classList.add('is-guiding'));
  stage.addEventListener('pointerleave', () => {
    stage.classList.remove('is-guiding');
    clear();
  });
  stage.addEventListener('pointermove', (e) => {
    const s = stage.getBoundingClientRect();
    let x = e.clientX - s.left;
    let y = e.clientY - s.top;
    if (logo) {
      const r = logo.getBoundingClientRect();
      const lx = r.left - s.left;
      const ly = r.top - s.top;
      const cx = lx + r.width / 2;
      const cy = ly + r.height / 2;
      let snapV = false;
      let snapH = false;
      let snapBox = false;
      for (const tx of [cx, lx, lx + r.width]) {
        if (Math.abs(x - tx) < SNAP) {
          x = tx;
          if (tx === cx) snapV = true;
          else snapBox = true;
        }
      }
      for (const ty of [cy, ly, ly + r.height]) {
        if (Math.abs(y - ty) < SNAP) {
          y = ty;
          if (ty === cy) snapH = true;
          else snapBox = true;
        }
      }
      axisV?.classList.toggle('is-snap', snapV);
      axisH?.classList.toggle('is-snap', snapH);
      box?.classList.toggle('is-snap', snapBox);
      read.textContent = `x ${fmt((x - lx) / r.width)}  y ${fmt((y - ly) / r.width)}`;
    } else {
      read.textContent = `x ${Math.round(x)}  y ${Math.round(y)}`;
    }
    stage.style.setProperty('--gx', `${x}px`);
    stage.style.setProperty('--gy', `${y}px`);
  });
}

/* Copiar con aviso */
const toast = () => document.querySelector<HTMLElement>('[data-toast]');
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function say(msg: string) {
  const t = toast();
  if (!t) return;
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 1800);
}
export async function copy(text: string, msg: string) {
  try {
    await navigator.clipboard.writeText(text);
    say(msg);
  } catch {
    say(text);
  }
}
const copiedWord = lang === 'es' ? 'Copiado' : 'Copied';
export function initCopy(root: ParentNode = document) {
  root.querySelectorAll<HTMLButtonElement>('[data-hex]').forEach((b) =>
    b.addEventListener('click', () => copy(b.dataset.hex!, `${copiedWord} ${b.dataset.hex}`)),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) =>
    b.addEventListener('click', () => copy(b.dataset.copy!, b.dataset.copied ?? copiedWord)),
  );
}

/** Revela elementos al entrar en pantalla (clase .is-in). Sin movimiento reducido. */
export function initReveal(selector = '[data-reveal]') {
  const els = document.querySelectorAll<HTMLElement>(selector);
  if (reduce || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        en.target.classList.add('is-in');
        if ((en.target as HTMLElement).hasAttribute('data-draw')) en.target.classList.add('is-drawing');
        io.unobserve(en.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
  );
  els.forEach((el) => io.observe(el));
}
