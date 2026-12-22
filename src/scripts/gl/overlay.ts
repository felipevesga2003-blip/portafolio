import { gsap } from 'gsap';
import { createQuad, GLSL_COMMON } from './quad';

/** Capa CRT global (persistente entre páginas): grano, banda que rueda y la
 *  estática del zapping. Las líneas de barrido y la viñeta siguen en CSS. */
const FRAG = `
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uStatic;
uniform float uRoll;
${GLSL_COMMON}
void main(){
  vec2 uv = vUv;
  float t = uTime;
  float blockSz = 1.0 + uStatic * 2.0;
  vec2 cell = floor(gl_FragCoord.xy / blockSz);
  float n = hash(cell + floor(t * 24.0) * 13.7);

  // grano fino
  float g = n - 0.5;
  float aG = abs(g) * 0.10;
  vec3 c = (g > 0.0 ? vec3(1.0) : vec3(0.0)) * aG;
  float a = aG;

  // banda clara que rueda despacio (sincronía vertical)
  float y = fract(uv.y + t * 0.045 + uRoll);
  float band = smoothstep(0.0, 0.05, y) * smoothstep(0.14, 0.05, y);
  float aB = band * 0.035;
  c = vec3(0.55, 1.0, 0.7) * aB + c * (1.0 - aB);
  a = aB + a * (1.0 - aB);

  // estática de cambio de canal
  if (uStatic > 0.001) {
    float row = floor((uv.y + uRoll) * uRes.y / 3.0);
    float tear = step(0.9, hash(vec2(row, floor(t * 30.0))));
    float sync = smoothstep(0.0, 0.03, fract(uv.y * 1.5 + uRoll * 2.0)) ;
    vec3 s = vec3(n) * vec3(0.82, 1.0, 0.86);
    s *= (0.7 + 0.6 * tear) * (0.55 + 0.45 * sync);
    float aS = uStatic;
    c = s * aS + c * (1.0 - aS);
    a = aS + a * (1.0 - aS);
  }
  gl_FragColor = vec4(c, a);
}`;

export interface Overlay {
  zapIn(): Promise<void>;
  zapOut(): void;
}

export function mountOverlay(canvas: HTMLCanvasElement): Overlay | null {
  const q = createQuad(canvas, FRAG);
  if (!q) return null;
  document.documentElement.classList.add('gl-on');
  const s = { st: 0, roll: 0 };
  const fit = () => q.resize(0.5, 2);
  fit();
  addEventListener('resize', fit);

  const t0 = performance.now();
  gsap.ticker.add(() => {
    if (document.hidden) return;
    q.set('uTime', (performance.now() - t0) / 1000);
    q.set('uStatic', s.st);
    q.set('uRoll', s.roll);
    q.draw();
  });

  return {
    zapIn() {
      return new Promise((done) => {
        gsap.killTweensOf(s);
        gsap.to(s, { st: 1, duration: 0.16, ease: 'power2.in', onComplete: () => done() });
        gsap.to(s, { roll: s.roll + 0.6, duration: 0.5, ease: 'power1.inOut' });
      });
    },
    zapOut() {
      gsap.killTweensOf(s);
      gsap.to(s, { st: 0, duration: 0.55, ease: 'power3.out', delay: 0.05 });
      gsap.to(s, { roll: Math.round(s.roll) + 1, duration: 0.9, ease: 'expo.out' });
    },
  };
}
