/* Indicador de scroll propio: la barra del navegador se oculta (cielo.css) y en su lugar
 * baja una línea delgada, recta y pegada al borde derecho. Es solo un indicador: no se
 * arrastra; se mueve con la rueda, el teclado o el trackpad. */
export function initScrollbar(colorFrom?: HTMLElement | null) {
  const el = document.createElement('div');
  el.className = 'scrollthumb';
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);

  const INSET = 14; // deja libres las esquinas redondeadas de la pantalla
  let idle: ReturnType<typeof setTimeout> | undefined;
  let lastY = -1;

  const frame = () => {
    const doc = document.documentElement;
    const vh = innerHeight;
    const max = doc.scrollHeight - vh;
    const y = scrollY;
    if (y !== lastY) {
      const track = vh - INSET * 2;
      const h = Math.max(48, Math.min(track, (track * vh) / Math.max(vh, doc.scrollHeight)));
      const p = max > 0 ? y / max : 0;
      el.style.height = `${h}px`;
      el.style.transform = `translate3d(0,${INSET + p * (track - h)}px,0)`;
      el.classList.toggle('is-hidden', max <= 0);
      if (lastY !== -1) {
        el.classList.add('is-active');
        clearTimeout(idle);
        idle = setTimeout(() => el.classList.remove('is-active'), 900);
      }
      if (colorFrom) el.style.color = getComputedStyle(colorFrom).color;
      lastY = y;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
