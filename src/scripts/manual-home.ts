/* Manual de marca · portada
 * - Índice y pestañas cambian la lámina activa (barrido de color + medidas que se dibujan).
 * - Guía del cursor sobre cada lámina.
 * - Copiar códigos y correo, revelado de secciones, galería arrastrable. */
import { reduce, canHover, initGuide, initCopy, initReveal } from './manual-shared';
import { initDragGallery } from './manual-gallery';

const plates = new Map<string, HTMLElement>();
document.querySelectorAll<HTMLElement>('.plate').forEach((p) => plates.set(p.dataset.slug!, p));
const triggers = [...document.querySelectorAll<HTMLAnchorElement>('.entry[data-slug], .tab[data-slug]')];
let current = document.querySelector<HTMLElement>('.plate.is-active')?.dataset.slug ?? '';

function setFocusable(plate: HTMLElement, on: boolean) {
  plate.querySelectorAll<HTMLElement>('a, button').forEach((el) => {
    if (on) el.removeAttribute('tabindex');
    else el.setAttribute('tabindex', '-1');
  });
  if (on) plate.removeAttribute('aria-hidden');
  else plate.setAttribute('aria-hidden', 'true');
}

function draw(plate: HTMLElement) {
  if (reduce) return;
  plate.classList.remove('is-drawing');
  void plate.offsetWidth; // reinicia la animación
  plate.classList.add('is-drawing');
}

function activate(slug: string) {
  if (!slug || slug === current || !plates.has(slug)) return;
  const prev = plates.get(current);
  const next = plates.get(slug)!;
  if (prev) {
    prev.classList.add('was-active');
    prev.classList.remove('is-active', 'is-drawing');
    setFocusable(prev, false);
    const old = prev;
    setTimeout(() => old.classList.remove('was-active'), reduce ? 0 : 320);
  }
  next.classList.add('is-active');
  setFocusable(next, true);
  draw(next);
  triggers.forEach((t) => t.classList.toggle('is-active', t.dataset.slug === slug));
  current = slug;
}

let hoverTimer: ReturnType<typeof setTimeout> | undefined;
for (const t of triggers) {
  if (canHover) {
    t.addEventListener('pointerenter', () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => activate(t.dataset.slug!), 45);
    });
    t.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
  }
  t.addEventListener('focus', () => activate(t.dataset.slug!));
  // al abrir un capítulo desde el índice, su lámina es la que se transforma en la portada
  t.addEventListener('click', () => activate(t.dataset.slug!));
}

const first = plates.get(current);
if (first) requestAnimationFrame(() => draw(first));

plates.forEach((plate) => {
  const stage = plate.querySelector<HTMLElement>('[data-stage]');
  if (stage) initGuide(stage);
});

initCopy();
initReveal();
document.querySelectorAll<HTMLElement>('[data-drag]').forEach((el) => initDragGallery(el));

// Flechas de la galería: avanzan casi una pantalla, alineando al siguiente elemento
document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => {
  const track = b.closest('section')?.querySelector<HTMLElement>('[data-drag]');
  if (!track) return;
  b.addEventListener('click', () => {
    const dir = Number(b.dataset.step);
    const items = [...track.children] as HTMLElement[];
    const pad = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
    const target = track.scrollLeft + dir * track.clientWidth * 0.8;
    const pick = items
      .map((el) => el.offsetLeft - pad)
      .reduce((best, x) => (Math.abs(x - target) < Math.abs(best - target) ? x : best), 0);
    track.scrollTo({ left: pick, behavior: reduce ? 'auto' : 'smooth' });
  });
});
