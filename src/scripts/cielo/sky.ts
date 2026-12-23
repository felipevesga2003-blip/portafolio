/* El cielo que se abre · escena
 * Nubes reales (fotografías recortadas con su matte) dispuestas en profundidad como en una
 * cámara multiplano, sobre un cielo de color plano. El scroll es un descenso: de 10 000 m,
 * por encima del mar de nubes, a través de la capa, hasta tierra.
 * Lo único sintético es lo plano: el color del cielo, el sol y la tipografía. */
import * as THREE from 'three';

const files = import.meta.glob<string>('/src/assets/cielo/*.webp', { eager: true, query: '?url', import: 'default' });
const src = (n: string) => files[`/src/assets/cielo/${n}.webp`];

const BANKS = ['n64-1', 'n65-1', 'n71-1', 'n77-1', 'n77-2', 'n62-1'];
const PUFFS = ['n71-2', 'n73-1', 'n73-3', 'n74-1', 'n62-2', 'n77-2'];

export interface SkyState {
  /** progreso del descenso de la portada, 0–1 */
  p: number;
  /** progreso del resto de la página, 0–1 */
  q: number;
  /** cursor normalizado, −1…1 */
  mx: number;
  my: number;
}
export interface SkyOptions {
  mobile: boolean;
  reduce: boolean;
  line1: string;
  line2: string;
  font: string;
  onFrame?: (info: { altitude: number; sky: string }) => void;
}

// ── color plano del cielo y luz sobre las nubes, por tramo del descenso ──
const col = (h: string) => new THREE.Color(h);
const PAL = {
  deep: { sky: col('#1F4FA8'), light: col('#FFF7EC'), shade: col('#8DA4CA') },
  high: { sky: col('#4A86E0'), light: col('#FFF9F1'), shade: col('#93AED6') },
  inside: { sky: col('#E9F0F8'), light: col('#F7F9FC'), shade: col('#B3C0D2') },
  under: { sky: col('#8FB2DE'), light: col('#EEF2F8'), shade: col('#7A8EAF') },
  clear: { sky: col('#BCDCF3'), light: col('#FFFFFF'), shade: col('#9DB0C8') },
  peach: { sky: col('#F6D5B4'), light: col('#FFEBD6'), shade: col('#BFA0A6') },
  gold: { sky: col('#F3BD8C'), light: col('#FFE3C2'), shade: col('#B08E96') },
  ground: { sky: col('#F7F6F2'), light: col('#FFFFFF'), shade: col('#C9C3BC') },
};
type Env = (typeof PAL)['deep'];
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
function mixEnv(a: Env, b: Env, t: number, out: Env) {
  out.sky.copy(a.sky).lerp(b.sky, t);
  out.light.copy(a.light).lerp(b.light, t);
  out.shade.copy(a.shade).lerp(b.shade, t);
  return out;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Reparte un titular en n líneas minimizando la línea más larga (como text-wrap: balance). */
function balance(text: string, n: number): string[] {
  const words = text.split(' ');
  if (n <= 1 || words.length <= 1) return [text];
  let best: string[] = [text];
  let score = Infinity;
  const walk = (start: number, left: number, acc: string[]) => {
    if (left === 1) {
      const lines = [...acc, words.slice(start).join(' ')];
      const max = Math.max(...lines.map((l) => l.length));
      if (max < score) {
        score = max;
        best = lines;
      }
      return;
    }
    for (let i = start + 1; i <= words.length - left + 1; i++) walk(i, left - 1, [...acc, words.slice(start, i).join(' ')]);
  };
  walk(0, Math.min(n, words.length), []);
  return best;
}

/** Tipografía plana como textura (para que las nubes puedan pasar por delante). */
function textPlane(text: string, color: string, font: string, width: number, maxAniso: number, nLines: number) {
  const lines = balance(text, nLines);
  const size = 260;
  const lh = size * 0.98;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const fontStr = `760 ${size}px ${font}`;
  ctx.font = fontStr;
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-size * 0.035}px`;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pad = size * 0.2;
  c.width = Math.ceil(w + pad * 2);
  c.height = Math.ceil(lh * lines.length + pad * 2);
  ctx.font = fontStr;
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-size * 0.035}px`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, c.width / 2, pad + lh * (i + 0.8)));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.scale.set(width, (width * c.height) / c.width, 1);
  return mesh;
}

const VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform float flip;
  uniform float alpha;
  uniform vec3 uLight;
  uniform vec3 uShade;
  uniform float uRelight;
  uniform vec3 uFog;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uNear0;
  uniform float uNear1;
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vec2 uv = vec2(flip > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y);
    vec4 t = texture2D(map, uv);
    // cerca del borde del recorte la nube se disipa por densidad: nunca un corte recto
    t.a = clamp((t.a - 0.14) / 0.86, 0.0, 1.0); // sin velo de cielo residual
    float e = smoothstep(0.0, 0.12, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
    t.a *= clamp((t.a - (1.0 - e)) / max(e, 0.001), 0.0, 1.0) * sqrt(e);
    // re-iluminar la foto con la luz del tramo, conservando su detalle (luminancia)
    float l = dot(t.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 lit = mix(uShade, uLight, smoothstep(0.12, 0.95, l)) * (0.6 + 0.46 * l);
    vec3 c = mix(t.rgb, lit, uRelight);
    float f = smoothstep(uFogNear, uFogFar, vDist);
    c = mix(c, uFog, f * 0.9);
    float a = t.a * alpha * smoothstep(uNear0, uNear1, vDist);
    if (a < 0.002) discard;
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }
`;

interface Cloud {
  mesh: THREE.Mesh;
  bx: number;
  by: number;
  bz: number;
  push: number;
  phase: number;
  opens: boolean;
}

export async function createSky(canvas: HTMLCanvasElement, opt: SkyOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, opt.mobile ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1400);
  camera.rotation.order = 'YXZ';
  const aniso = renderer.capabilities.getMaxAnisotropy();

  // uniformes compartidos por todas las nubes
  const G = {
    uLight: { value: new THREE.Color() },
    uShade: { value: new THREE.Color() },
    uRelight: { value: 0.55 },
    uFog: { value: new THREE.Color() },
    uFogNear: { value: 160 },
    uFogFar: { value: 560 },
    uNear0: { value: 2 },
    uNear1: { value: 16 },
  };

  const loader = new THREE.TextureLoader();
  const names = [...new Set([...BANKS, ...PUFFS])];
  const tex: Record<string, THREE.Texture> = {};
  await Promise.all(
    names.map(
      (n) =>
        new Promise<void>((res, rej) =>
          loader.load(
            src(n),
            (t) => {
              t.colorSpace = THREE.SRGBColorSpace;
              t.anisotropy = Math.min(4, aniso);
              tex[n] = t;
              res();
            },
            undefined,
            rej,
          ),
        ),
    ),
  );
  await document.fonts.load(`760 200px ${opt.font}`).catch(() => {});

  const geo = new THREE.PlaneGeometry(1, 1);
  const clouds: Cloud[] = [];
  const add = (name: string, x: number, top: number, z: number, w: number, flip: boolean, opens: boolean, r: () => number) => {
    const t = tex[name];
    const img = t.image as HTMLImageElement;
    const h = (w * img.height) / img.width;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...G, map: { value: t }, flip: { value: flip ? 1 : 0 }, alpha: { value: 1 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(w, h, 1);
    const by = top - h / 2;
    mesh.position.set(x, by, z);
    scene.add(mesh);
    mesh.name = name;
    clouds.push({ mesh, bx: x, by, bz: z, push: 18 + 34 * (1 - Math.min(Math.abs(x) / 90, 1)), phase: r() * 6.28, opens });
  };

  const r = rng(7);
  const pick = (arr: string[]) => arr[Math.floor(r() * arr.length)];
  // mar de nubes hasta el horizonte
  const nSea = opt.mobile ? 30 : 52;
  for (let i = 0; i < nSea; i++) {
    const z = 30 - Math.pow(r(), 0.8) * 520;
    const spread = 160 * (1 + -z / 380);
    add(pick(BANKS), (r() * 2 - 1) * spread, -1 + r() * 5, z, (46 + r() * 50) * (1 + -z / 520), r() > 0.5, z > -280, r);
  }
  // nubes sueltas dentro de la capa: las que se atraviesan
  const nPuff = opt.mobile ? 22 : 40;
  for (let i = 0; i < nPuff; i++) {
    const z = 20 - r() * 300;
    add(pick(PUFFS), (r() * 2 - 1) * 95, -4 - r() * 20, z, 18 + r() * 30, r() > 0.5, true, r);
  }
  // el pasillo: nubes grandes justo en la trayectoria, son las que se abren
  const nPath = opt.mobile ? 10 : 18;
  for (let i = 0; i < nPath; i++) {
    const z = 0 - (i / nPath) * 110 - r() * 8;
    add(pick(PUFFS), (r() * 2 - 1) * 16, -2 - r() * 18, z, 30 + r() * 26, r() > 0.5, true, r);
  }
  // torres que tapan los pies del titular (oclusión dibujada a propósito)
  add('n74-1', -62, 14, -36, 54, false, true, r);
  add('n73-1', 66, 12, -28, 60, true, true, r);

  // sol plano
  const sun = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.MeshBasicMaterial({ color: '#FFC98A', transparent: true, depthWrite: false, toneMapped: false }));
  sun.scale.setScalar(44);
  sun.position.set(-330, 3, -760);
  sun.renderOrder = -1;
  scene.add(sun);

  // titulares planos dentro de la escena
  // el titular se compone según el formato de la pantalla (2 líneas en horizontal, 3 en vertical)
  let title1: THREE.Mesh = new THREE.Mesh();
  let title2: THREE.Mesh = new THREE.Mesh();
  let titleLines = 0;
  function layoutTitles(aspect: number, fov: number) {
    const n = aspect < 0.8 ? 3 : 2;
    const visW = (d: number) => 2 * d * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect;
    if (n !== titleLines) {
      for (const t of [title1, title2]) {
        scene.remove(t);
        (t.material as THREE.MeshBasicMaterial).map?.dispose?.();
      }
      title1 = textPlane(opt.line1, '#F7F6F2', opt.font, 1, aniso, n);
      title2 = textPlane(opt.line2, '#10204A', opt.font, 1, aniso, n);
      title1.userData.ratio = title1.scale.y;
      title2.userData.ratio = title2.scale.y;
      scene.add(title1, title2);
      titleLines = n;
    }
    const w1 = Math.min(170, visW(170) * 0.86);
    const w2 = Math.min(150, visW(145) * 0.86);
    title1.scale.set(w1, w1 * title1.userData.ratio, 1);
    title2.scale.set(w2, w2 * title2.userData.ratio, 1);
    title1.position.set(0, n === 3 ? 34 : 30, -110);
    title2.position.set(0, -54, -250);
  }

  // recorrido de la cámara durante el descenso de la portada
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 16, 60),
    new THREE.Vector3(0, 6, 10),
    new THREE.Vector3(0, -10, -50),
    new THREE.Vector3(0, -28, -90),
    new THREE.Vector3(0, -40, -110),
  ]);
  const camPos = new THREE.Vector3();
  const env = { sky: new THREE.Color(), light: new THREE.Color(), shade: new THREE.Color() };
  const tmp = { sky: new THREE.Color(), light: new THREE.Color(), shade: new THREE.Color() };

  const state: SkyState = { p: 0, q: 0, mx: 0, my: 0 };
  const eased = { mx: 0, my: 0 };
  let raf = 0;
  let running = false;
  let last = performance.now();
  let time = 0;

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // en pantallas estrechas, abrir el campo para que el titular quepa
    camera.fov = camera.aspect < 0.8 ? 68 : 50;
    camera.updateProjectionMatrix();
    layoutTitles(camera.aspect, camera.fov);
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!opt.reduce) time += dt;
    eased.mx += (state.mx - eased.mx) * Math.min(1, dt * 3);
    eased.my += (state.my - eased.my) * Math.min(1, dt * 3);
    const { p, q } = state;

    // cámara: portada por la curva, luego el resto de la página sigue bajando
    path.getPoint(Math.min(1, p), camPos);
    camPos.y -= 34 * smooth(q / 0.16) + q * 30;
    camPos.z -= q * 70;
    camera.position.set(camPos.x + eased.mx * 3.2, camPos.y - eased.my * 1.4, camPos.z);
    const pitch = THREE.MathUtils.lerp(-0.12, 0.1, smooth((p - 0.25) / 0.7)) + q * 0.06;
    camera.rotation.set(pitch - eased.my * 0.025, -eased.mx * 0.035, 0);

    // cielo plano según la altura y, tras la portada, la hora del día
    const y = camPos.y;
    if (y > 8) mixEnv(PAL.deep, PAL.high, smooth((16 - y) / 8), env);
    else if (y > -8) mixEnv(PAL.high, PAL.inside, smooth((8 - y) / 16), env);
    else mixEnv(PAL.inside, PAL.under, smooth((-8 - y) / 24), env);
    // la hora del día avanza con la página, siempre por tonos claros (nunca por un gris)
    if (q > 0) {
      const stops: [number, Env][] = [
        [0.0, env],
        [0.22, PAL.clear],
        [0.45, PAL.peach],
        [0.7, PAL.gold],
        [1.0, PAL.gold],
      ];
      let i = 0;
      while (i < stops.length - 2 && q > stops[i + 1][0]) i++;
      const [qa, ea] = stops[i];
      const [qb, eb] = stops[i + 1];
      mixEnv(ea === env ? { sky: env.sky.clone(), light: env.light.clone(), shade: env.shade.clone() } : ea, eb, smooth((q - qa) / (qb - qa)), tmp);
      env.sky.copy(tmp.sky);
      env.light.copy(tmp.light);
      env.shade.copy(tmp.shade);
    }
    G.uRelight.value = 0.55 + 0.25 * smooth(q / 0.5);
    renderer.setClearColor(env.sky);
    G.uFog.value.copy(env.sky);
    G.uLight.value.copy(env.light);
    G.uShade.value.copy(env.shade);
    const inside = smooth(1 - Math.abs(y + 10) / 16);
    G.uFogNear.value = THREE.MathUtils.lerp(150, 14, inside);
    G.uFogFar.value = THREE.MathUtils.lerp(560, 150, inside);

    // el pasillo: las nubes del centro se apartan
    const open = smooth((p - 0.4) / 0.42);
    for (const c of clouds) {
      const s = c.bx === 0 ? 1 : Math.sign(c.bx);
      const drift = Math.sin(time * 0.05 + c.phase) * 2.2 + time * 0.6;
      c.mesh.position.x = c.bx + (c.opens ? s * c.push * open : 0) + drift;
      c.mesh.position.y = c.by + Math.sin(time * 0.04 + c.phase * 2) * 0.5;
    }

    // sol: arriba en el crucero, se oculta bajo la capa, vuelve bajo al atardecer
    const sunMat = sun.material as THREE.MeshBasicMaterial;
    // amanecer sobre las nubes; bajo la capa desaparece; al atardecer baja a la derecha
    const dusk = smooth((q - 0.2) / 0.35);
    sun.position.set(
      THREE.MathUtils.lerp(-330, 210, dusk) + camPos.x,
      THREE.MathUtils.lerp(3, camPos.y + 30, dusk),
      camPos.z - 760,
    );
    sunMat.opacity = Math.max(1 - smooth((0 - y) / 6), dusk);
    sunMat.color.set(dusk > 0.01 ? '#FF9A52' : '#FFC98A');

    (title1.material as THREE.MeshBasicMaterial).opacity = 1 - smooth((p - 0.3) / 0.2);
    (title2.material as THREE.MeshBasicMaterial).opacity = smooth((p - 0.6) / 0.25) * (1 - smooth(q / 0.08));

    renderer.render(scene, camera);

    // altímetro: 10 000 m en crucero, 3 000 m en el techo de nubes, 0 en tierra
    const above = Math.max(0, Math.min(1, p / 0.42));
    const alt = q > 0 ? 1200 * (1 - q) : p < 0.42 ? 10000 - above * 7000 : 3000 - smooth((p - 0.42) / 0.58) * 1800;
    opt.onFrame?.({ altitude: Math.max(0, alt), sky: `#${env.sky.getHexString()}` });

    if (running) raf = requestAnimationFrame(frame);
  }

  resize();
  if (location.search.includes('debug')) (window as unknown as { __clouds: Cloud[] }).__clouds = clouds;
  return {
    set(s: Partial<SkyState>) {
      Object.assign(state, s);
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    once() {
      frame(performance.now());
    },
    resize,
  };
}
