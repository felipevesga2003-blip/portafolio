/* Pantalla de carga · «Ascenso»
 * La web es un descenso desde 10 000 m; mientras carga, subimos hasta allí. El altímetro cuenta
 * con el progreso real (fotos de nubes y fuente) y el horizonte baja y se nivela como en un
 * despegue. Al llegar a crucero, la cifra sube y se desenfoca y el panel (del mismo azul del
 * cielo) se disuelve sobre la escena ya dibujada: sin cortes ni elementos que aparezcan sueltos. */

export interface Loader {
  progress(p: number): void;
  done(): void;
}

const CRUISE = 10000;

export function createLoader(opts: { reduce: boolean; onFinish?: () => void }): Loader {
  const el = document.querySelector<HTMLElement>('[data-loader]');
  const noop: Loader = { progress() {}, done() {} };
  if (!el) {
    queueMicrotask(() => opts.onFinish?.());
    return noop;
  }
  const num = el.querySelector<HTMLElement>('[data-loader-alt]')!;
  const fmt = new Intl.NumberFormat(document.body.dataset.lang === 'en' ? 'en-US' : 'es-CO');
  const root = document.documentElement;

  // en la misma sesión la segunda visita sube más rápido (la caché ya tiene todo)
  let seen = false;
  try {
    seen = sessionStorage.getItem('cielo-ascenso') === '1';
    sessionStorage.setItem('cielo-ascenso', '1');
  } catch {
    /* sin almacenamiento: subida normal */
  }
  const minClimb = opts.reduce ? 0.25 : seen ? 0.7 : 1.6; // segundos mínimos de 0 a 10 000 m

  let target = 0;
  let shown = 0;
  let finished = false;
  let leaving = false;
  let last = performance.now();
  const t0 = last;

  const paint = () => {
    const e = 1 - Math.pow(1 - shown, 2.2); // la subida frena al acercarse a crucero
    num.textContent = fmt.format(Math.round((e * CRUISE) / 10) * 10);
    el.style.setProperty('--climb', e.toFixed(4));
  };

  const leave = () => {
    if (leaving) return;
    leaving = true;
    el.classList.add('is-done');
    root.classList.remove('is-loading');
    opts.onFinish?.();
    const end = () => el.remove();
    el.addEventListener('transitionend', (ev) => ev.target === el && end());
    setTimeout(end, 1800);
  };

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // nunca más rápido que la subida mínima, nunca por delante del progreso real
    const goal = finished ? 1 : Math.min(target, 0.96);
    shown = Math.min(goal, shown + dt / minClimb);
    paint();
    if (finished && shown >= 1) {
      setTimeout(leave, opts.reduce ? 0 : 280); // un instante a nivel de crucero
      return;
    }
    requestAnimationFrame(frame);
  };
  root.classList.add('is-loading');
  requestAnimationFrame(frame);

  // red de seguridad: pase lo que pase, a los 12 s la web queda a la vista
  setTimeout(() => {
    finished = true;
  }, 12000);

  return {
    progress(p) {
      target = Math.max(target, Math.min(1, p));
    },
    done() {
      // tampoco deja ver un parpadeo si todo estaba en caché
      const wait = Math.max(0, minClimb * 1000 * 0.6 - (performance.now() - t0));
      setTimeout(() => {
        target = 1;
        finished = true;
      }, wait);
    },
  };
}
