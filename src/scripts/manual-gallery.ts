/* Galería horizontal que se arrastra con inercia (ratón y táctil) y también se
 * recorre con la rueda o el teclado (es un contenedor con scroll nativo). */
import { reduce } from './manual-shared';

export function initDragGallery(track: HTMLElement) {
  let down = false;
  let startX = 0;
  let startScroll = 0;
  let lastX = 0;
  let lastT = 0;
  let v = 0;
  let raf = 0;
  let moved = false;

  const glide = () => {
    if (Math.abs(v) < 0.05) return;
    track.scrollLeft -= v * 16;
    v *= 0.94;
    raf = requestAnimationFrame(glide);
  };

  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return; // en táctil, el scroll nativo ya tiene inercia
    down = true;
    moved = false;
    cancelAnimationFrame(raf);
    startX = lastX = e.clientX;
    startScroll = track.scrollLeft;
    lastT = performance.now();
    v = 0;
    track.classList.add('is-dragging');
  });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 4) moved = true;
    track.scrollLeft = startScroll - dx;
    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    v = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastT = now;
  });
  window.addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    track.classList.remove('is-dragging');
    if (!reduce) raf = requestAnimationFrame(glide);
  });
  // un arrastre no debe abrir el enlace que quedó bajo el cursor
  track.addEventListener(
    'click',
    (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    },
    true,
  );
  track.addEventListener('dragstart', (e) => e.preventDefault());
}
