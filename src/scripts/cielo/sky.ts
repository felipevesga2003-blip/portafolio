/* El cielo que se abre · escena
 * Nubes de fotografía real sobre fondo negro, mezcladas en modo Trama (Screen) como en Photoshop:
 * el negro desaparece y la nube se suma al cielo con su degradado fotográfico, sin recortes.
 * Cada nube trae sus mapas (R brillo, G profundidad/grosor, B densidad media; ver
 * scripts/cloud-black.py): de la profundidad salen normales para iluminarla de lado, del grosor
 * la luz de contraluz en los bordes finos, y con el ratón un leve paralaje interno.
 * Se reparten en profundidad (cámara multiplano) sobre un cielo de color plano; el scroll baja
 * la cámara a través de la capa de nubes hasta tierra. */
import {
  AddEquation,
  CanvasTexture,
  Color,
  CustomBlending,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  OneMinusSrcColorFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  CatmullRomCurve3,
  type Texture,
} from 'three';

const files = import.meta.glob<string>('/src/assets/cielo/c-*.webp', { eager: true, query: '?url', import: 'default' });
const src = (n: string) => files[`/src/assets/cielo/c-${n}.webp`];

const BANKS = ['n77-1', 'n77-2', 'n65-1', 'n71-1', 'n64-1', 'n62-1'];
const PUFFS = ['n73-1', 'n74-1', 'n71-2', 'n73-3', 'n77-2', 'n64-1'];
const TOWERS = ['n17-1', 'n48-1'];
const VEILS = ['n73-2', 'n73-3'];

export interface SkyState {
  p: number;
  q: number;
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

// ── cielo plano y luz por tramo (altura en la portada, hora del día después) ──
const C = (h: string) => new Color(h);
type Env = { sky: Color; sun: Color; amb: Color };
const PAL = {
  deep: { sky: C('#1F4FA8'), sun: C('#FFF6EA'), amb: C('#9FB6DC') },
  high: { sky: C('#4A86E0'), sun: C('#FFF8F0'), amb: C('#A9C1E6') },
  inside: { sky: C('#DCE7F4'), sun: C('#FFFFFF'), amb: C('#C7D3E4') },
  under: { sky: C('#8FB2DE'), sun: C('#F4F6FA'), amb: C('#8C9FBF') },
  clear: { sky: C('#BCDCF3'), sun: C('#FFF4E6'), amb: C('#A3B4CE') },
  peach: { sky: C('#F6D5B4'), sun: C('#FFD9A8'), amb: C('#B49CA8') },
  gold: { sky: C('#F3BD8C'), sun: C('#FFB86B'), amb: C('#9C7F95') },
};
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
function mixEnv(a: Env, b: Env, t: number, out: Env) {
  out.sky.copy(a.sky).lerp(b.sky, t);
  out.sun.copy(a.sun).lerp(b.sun, t);
  out.amb.copy(a.amb).lerp(b.amb, t);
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

/** Tipografía plana como textura, dentro de la escena: las nubes pueden pasar por delante. */
function textPlane(text: string, color: string, font: string, nLines: number, aniso: number) {
  const lines = balance(text, nLines);
  const size = 260;
  const lh = size * 0.98;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const fontStr = `760 ${size}px ${font}`;
  const spacing = `${-size * 0.035}px`;
  ctx.font = fontStr;
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = spacing;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pad = size * 0.2;
  c.width = Math.ceil(w + pad * 2);
  c.height = Math.ceil(lh * lines.length + pad * 2);
  ctx.font = fontStr;
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = spacing;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, c.width / 2, pad + lh * (i + 0.8)));
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = aniso;
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.userData.ratio = c.height / c.width;
  return mesh;
}

const VERT = /* glsl */ `
  uniform vec4 warp; // desplazamiento x de las esquinas: abajo-izq, abajo-der, arriba-izq, arriba-der
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vUv = uv;
    // transformación libre (como arrastrar una esquina en Photoshop): la nube se alarga un poco
    vec3 pos = position;
    float b = mix(warp.x, warp.y, uv.x);
    float t = mix(warp.z, warp.w, uv.x);
    pos.x += mix(b, t, uv.y);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
/* Trama: el resultado se suma como 1 − (1 − cielo)(1 − nube). El shader entrega la luz de la
 * nube; el negro (0) no aporta nada. */
const FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 texel;
  uniform float flip;
  uniform float gain;
  uniform vec3 uSun;
  uniform vec3 uAmb;
  uniform vec3 uLight;    // dirección de la luz en el plano de la nube (x, y, z hacia la cámara)
  uniform vec2 uParallax; // paralaje interno por profundidad
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uNear0;
  uniform float uNear1;
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vec2 uv = vec2(flip > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y);
    float depth = texture2D(map, uv).g;
    uv += uParallax * (depth - 0.5);
    vec3 m = texture2D(map, uv).rgb;
    // el borde de la imagen se desvanece (nunca una línea recta)
    float v = m.r; // la nube tal cual: su degradado fotográfico intacto
    vec2 e2 = min(vUv, 1.0 - vUv);
    v *= smoothstep(0.0, 0.06, min(e2.x, e2.y));
    if (v < 0.002) discard;
    // normales desde el mapa de profundidad
    float hx = texture2D(map, uv + vec2(texel.x, 0.0)).g - texture2D(map, uv - vec2(texel.x, 0.0)).g;
    float hy = texture2D(map, uv + vec2(0.0, texel.y)).g - texture2D(map, uv - vec2(0.0, texel.y)).g;
    vec3 n = normalize(vec3(-hx * 6.0 * (flip > 0.5 ? -1.0 : 1.0), -hy * 6.0, 1.0));
    float diff = clamp((dot(n, uLight) + 0.55) / 1.55, 0.0, 1.0);
    // contraluz: los bordes finos (poco grosor) se encienden cuando el sol queda detrás
    float back = max(-uLight.z, 0.0);
    float rim = pow(1.0 - m.b, 2.2) * back;
    vec3 light = uAmb * (0.55 + 0.45 * m.g) + uSun * (diff * 0.75 + rim * 1.4);
    vec3 col = v * light;
    float f = smoothstep(uFogNear, uFogFar, vDist);
    // opacidad por distancia: las lejanas pierden fuerza (perspectiva aérea)
    col *= gain * (1.0 - f * 0.78) * smoothstep(uNear0, uNear1, vDist);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    // tramado de medio nivel: rompe los escalones de 8 bits en los degradados tenues
    float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    gl_FragColor.rgb = max(gl_FragColor.rgb + (dn - 0.5) / 255.0 * step(0.004, v), 0.0);
  }
`;

interface Cloud {
  mesh: Mesh;
  bx: number;
  by: number;
  push: number;
  phase: number;
  opens: boolean;
  par: Vector2;
}

export async function createSky(canvas: HTMLCanvasElement, opt: SkyOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, opt.mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.5, 1600);
  camera.rotation.order = 'YXZ';
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const G = {
    uSun: { value: new Color() },
    uAmb: { value: new Color() },
    uLight: { value: new Vector3(0.5, 0.6, 0.6).normalize() },
    uFogNear: { value: 160 },
    uFogFar: { value: 620 },
    uNear0: { value: 3 },
    uNear1: { value: 18 },
  };

  const names = [...new Set([...BANKS, ...PUFFS, ...TOWERS, ...VEILS])];
  const tex: Record<string, Texture> = {};
  const loader = new TextureLoader();
  await Promise.all(
    names.map(
      (n) =>
        new Promise<void>((res, rej) =>
          loader.load(
            src(n),
            (t) => {
              t.anisotropy = Math.min(4, aniso);
              tex[n] = t; // datos (no color): sin conversión sRGB
              res();
            },
            undefined,
            rej,
          ),
        ),
    ),
  );
  await document.fonts.load(`760 200px ${opt.font}`).catch(() => {});

  const geo = new PlaneGeometry(1, 1);
  const clouds: Cloud[] = [];
  const add = (name: string, x: number, top: number, z: number, w: number, flip: boolean, opens: boolean, gain = 1) => {
    const t = tex[name];
    const img = t.image as HTMLImageElement;
    const h = (w * img.height) / img.width;
    const par = new Vector2();
    const mat = new ShaderMaterial({
      uniforms: {
        ...G,
        map: { value: t },
        texel: { value: new Vector2(2 / img.width, 2 / img.height) },
        flip: { value: flip ? 1 : 0 },
        gain: { value: gain },
        uParallax: { value: par },
        // cada nube con su propia deformación leve (hasta ±9 % del ancho en una esquina)
        warp: { value: new Vector4(r() - 0.5, r() - 0.5, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6).multiplyScalar(0.18) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcColorFactor,
    });
    const mesh = new Mesh(geo, mat);
    mesh.scale.set(w, h, 1);
    const by = top - h / 2;
    mesh.position.set(x, by, z);
    scene.add(mesh);
    clouds.push({ mesh, bx: x, by, push: 18 + 34 * (1 - Math.min(Math.abs(x) / 90, 1)), phase: r() * 6.28, opens, par });
  };

  // reparto: mismo esquema que la primera versión (la que se veía bien distribuida)
  const r = rng(11);
  const pick = (arr: string[]) => arr[Math.floor(r() * arr.length)];
  const nSea = opt.mobile ? 16 : 24;
  for (let i = 0; i < nSea; i++) {
    const z = 30 - Math.pow(r(), 0.8) * 520;
    const spread = 160 * (1 + -z / 380);
    add(pick(BANKS), (r() * 2 - 1) * spread, -1 + r() * 6, z, (50 + r() * 55) * (1 + -z / 520), r() > 0.5, z > -280, 0.5 + r() * 0.3);
  }
  // torres de cúmulo que asoman por encima del mar de nubes, a distintas alturas
  const nTow = opt.mobile ? 4 : 6;
  for (let i = 0; i < nTow; i++) {
    const z = -40 - r() * 380;
    const side = i % 2 ? 1 : -1;
    add(pick(TOWERS), side * (40 + r() * 150) * (1 + -z / 400), 10 + r() * 16, z, (55 + r() * 40) * (1 + -z / 600), r() > 0.5, z > -280, 0.7 + r() * 0.2);
  }
  const nPuff = opt.mobile ? 12 : 18;
  for (let i = 0; i < nPuff; i++) {
    const z = 20 - r() * 300;
    add(pick(PUFFS), (r() * 2 - 1) * 95, -4 - r() * 22, z, 18 + r() * 30, r() > 0.5, true, 0.55 + r() * 0.3);
  }
  // velos finos para la sensación de atravesar la nube
  for (let i = 0; i < (opt.mobile ? 4 : 6); i++) {
    const z = -10 - (i / 10) * 120;
    add(pick(VEILS), (r() * 2 - 1) * 20, -2 - r() * 16, z, 40 + r() * 30, r() > 0.5, true, 0.8);
  }
  // el pasillo: nubes grandes justo en la trayectoria, son las que se abren
  const nPath = opt.mobile ? 7 : 10;
  for (let i = 0; i < nPath; i++) {
    const z = 0 - (i / nPath) * 110 - r() * 8;
    add(pick(PUFFS), (r() * 2 - 1) * 16, -2 - r() * 18, z, 30 + r() * 26, r() > 0.5, true, 0.6 + r() * 0.25);
  }

  // titulares planos dentro de la escena
  let title1 = new Mesh();
  let title2 = new Mesh();
  let titleLines = 0;
  function layoutTitles() {
    const n = camera.aspect < 0.8 ? 3 : 2;
    if (n !== titleLines) {
      for (const t of [title1, title2]) {
        scene.remove(t);
        ((t.material as MeshBasicMaterial).map as Texture | null)?.dispose();
      }
      title1 = textPlane(opt.line1, '#F7F6F2', opt.font, n, aniso);
      title2 = textPlane(opt.line2, '#10204A', opt.font, n, aniso);
      scene.add(title1, title2);
      titleLines = n;
    }
    const visW = (d: number) => 2 * d * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const w1 = Math.min(170, visW(170) * 0.84);
    const w2 = Math.min(150, visW(145) * 0.84);
    title1.scale.set(w1, w1 * title1.userData.ratio, 1);
    title2.scale.set(w2, w2 * title2.userData.ratio, 1);
    title1.position.set(0, n === 3 ? 36 : 31, -110);
    title2.position.set(0, -54, -250);
  }

  // recorrido de la cámara: crucero → la capa se abre → bajo las nubes
  const path = new CatmullRomCurve3([
    new Vector3(0, 16, 60),
    new Vector3(0, 6, 10),
    new Vector3(0, -10, -50),
    new Vector3(0, -28, -90),
    new Vector3(0, -40, -110),
  ]);
  const camPos = new Vector3();
  const env: Env = { sky: new Color(), sun: new Color(), amb: new Color() };
  const tmp: Env = { sky: new Color(), sun: new Color(), amb: new Color() };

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
    camera.fov = camera.aspect < 0.8 ? 68 : 50;
    camera.updateProjectionMatrix();
    layoutTitles();
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!opt.reduce) time += dt;
    eased.mx += (state.mx - eased.mx) * Math.min(1, dt * 3);
    eased.my += (state.my - eased.my) * Math.min(1, dt * 3);
    const { p, q } = state;

    // cámara: la curva en la portada; después sigue bajando (el 2.º titular sube y sale)
    path.getPoint(Math.min(1, p), camPos);
    // tras la portada la cámara sigue bajando: el 2.º titular sube y sale por arriba (paralaje)
    camPos.y -= 95 * smooth(q / 0.14) + q * 20;
    camPos.z -= q * 70;
    camera.position.set(camPos.x + eased.mx * 3.2, camPos.y - eased.my * 1.4, camPos.z);
    const pitch = MathUtils.lerp(-0.12, 0.1, smooth((p - 0.25) / 0.7)) - 0.1 * smooth(q / 0.14) + q * 0.08;
    camera.rotation.set(pitch - eased.my * 0.025, -eased.mx * 0.035, 0);

    // cielo plano y luz
    const y = camPos.y;
    if (y > 8) mixEnv(PAL.deep, PAL.high, smooth((16 - y) / 8), env);
    else if (y > -8) mixEnv(PAL.high, PAL.inside, smooth((8 - y) / 16), env);
    else mixEnv(PAL.inside, PAL.under, smooth((-8 - y) / 24), env);
    if (q > 0) {
      const base: Env = { sky: env.sky.clone(), sun: env.sun.clone(), amb: env.amb.clone() };
      const stops: [number, Env][] = [
        [0, base],
        [0.22, PAL.clear],
        [0.45, PAL.peach],
        [0.7, PAL.gold],
        [1, PAL.gold],
      ];
      let i = 0;
      while (i < stops.length - 2 && q > stops[i + 1][0]) i++;
      mixEnv(stops[i][1], stops[i + 1][1], smooth((q - stops[i][0]) / (stops[i + 1][0] - stops[i][0])), tmp);
      mixEnv(tmp, tmp, 0, env);
    }
    renderer.setClearColor(env.sky);
    G.uSun.value.copy(env.sun);
    G.uAmb.value.copy(env.amb);
    // de día la luz llega de lado y desde la cámara; al atardecer baja y queda detrás (contraluz)
    const dusk = smooth((q - 0.2) / 0.55);
    G.uLight.value.set(MathUtils.lerp(0.55, 0.85, dusk), MathUtils.lerp(0.62, 0.12, dusk), MathUtils.lerp(0.55, -0.55, dusk)).normalize();
    const inside = smooth(1 - Math.abs(y + 10) / 16);
    G.uFogNear.value = MathUtils.lerp(150, 20, inside);
    G.uFogFar.value = MathUtils.lerp(620, 170, inside);

    // el pasillo: las nubes del centro se apartan; deriva lenta; paralaje interno con el ratón
    const open = smooth((p - 0.4) / 0.42);
    for (const c of clouds) {
      const s = c.bx === 0 ? 1 : Math.sign(c.bx);
      const drift = Math.sin(time * 0.05 + c.phase) * 2.2 + time * 0.5;
      c.mesh.position.x = c.bx + (c.opens ? s * c.push * open : 0) + drift;
      c.mesh.position.y = c.by + Math.sin(time * 0.04 + c.phase * 2) * 0.5;
      const d = Math.max(20, c.mesh.position.z < camera.position.z ? camera.position.z - c.mesh.position.z : 20);
      c.par.set(-eased.mx, eased.my).multiplyScalar(1.2 / d);
    }

    // el 2.º titular se revela al salir de la nube (cuando la niebla se disipa), nunca antes
    (title2.material as MeshBasicMaterial).opacity = smooth((-y - 6) / 16);
    renderer.render(scene, camera);
    const alt = q > 0 ? 1200 * (1 - q) : p < 0.42 ? 10000 - (p / 0.42) * 7000 : 3000 - smooth((p - 0.42) / 0.58) * 1800;
    opt.onFrame?.({ altitude: Math.max(0, alt), sky: `#${env.sky.getHexString()}` });
    if (running) raf = requestAnimationFrame(frame);
  }

  resize();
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
