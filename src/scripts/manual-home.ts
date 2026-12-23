/* Dirección «El manual de marca» · portada
 * - Índice y pestañas cambian la lámina activa (barrido de color + medidas que se dibujan).
 * - Guía del cursor sobre la lámina, con coordenadas relativas al logo e imán en ejes y bordes.
 * - Copiar códigos de color y el correo. */

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
const lang = document.body.dataset.lang === 'en' ? 'en' : 'es';
const fmt = (n: number) => n.toFixed(2).replace('.', lang === 'es' ? ',' : '.');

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

// Intención de hover: evita parpadeos al cruzar varias entradas seguidas.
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
}

// Dibujo inicial de la primera lámina.
const first = plates.get(current);
if (first) requestAnimationFrame(() => draw(first));

/* ── Guía del cursor ── */
if (canHover) {
  plates.forEach((plate) => {
    const stage = plate.querySelector<HTMLElement>('[data-stage]');
    const read = plate.querySelector<HTMLElement>('.guide__read');
    if (!stage || !read) return;
    const logo = stage.querySelector<HTMLElement>('[data-logo]');
    const box = logo?.querySelector('.m--box');
    const [axisH, axisV] = logo ? [...logo.querySelectorAll('.m--axis')] : [];
    const SNAP = 8;

    stage.addEventListener('pointerenter', () => stage.classList.add('is-guiding'));
    stage.addEventListener('pointerleave', () => {
      stage.classList.remove('is-guiding');
      [box, axisH, axisV].forEach((el) => el?.classList.remove('is-snap'));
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
  });
}

/* ── Copiar ── */
const toast = document.querySelector<HTMLElement>('[data-toast]');
let toastTimer: ReturnType<typeof setTimeout> | undefined;
function say(msg: string) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-on'), 1800);
}
async function copy(text: string, msg: string) {
  try {
    await navigator.clipboard.writeText(text);
    say(msg);
  } catch {
    say(text);
  }
}
const copiedWord = lang === 'es' ? 'Copiado' : 'Copied';
document.querySelectorAll<HTMLButtonElement>('.swatch[data-hex]').forEach((b) =>
  b.addEventListener('click', () => copy(b.dataset.hex!, `${copiedWord} ${b.dataset.hex}`)),
);
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) =>
  b.addEventListener('click', () => copy(b.dataset.copy!, b.dataset.copied ?? copiedWord)),
);
