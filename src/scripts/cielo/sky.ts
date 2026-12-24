/* El cielo que se abre · escena
 * Nubes de fotografía real sobre fondo negro, mezcladas en modo Trama (Screen) como en Photoshop:
 * el negro desaparece y la nube se suma al cielo con su degradado fotográfico, sin recortes.
 * Cada nube trae sus mapas (R brillo, G profundidad/grosor, B densidad media; ver
 * scripts/cloud-black.py): de la profundidad salen normales para iluminarla de lado, del grosor
 * la luz de contraluz en los bordes finos, y con el ratón un leve paralaje interno.
 * Se reparten en profundidad (cámara multiplano) sobre un cielo de color plano; el scroll baja
 * la cámara a través de la capa de nubes hasta tierra. */
import {
  CanvasTexture,
  Color,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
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
  WebGLRenderTarget,
  HalfFloatType,
  OrthographicCamera,
  CatmullRomCurve3,
  type Texture,
} from 'three';

import catalog from '../../cielo/clouds.json';
const files = import.meta.glob<string>('/src/assets/cielo/k-*.webp', { eager: true, query: '?url', import: 'default' });
const src = (n: string) => files[`/src/assets/cielo/k-${n}.webp`];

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
  /** avance de la carga de las fotos de nubes (0 a 1) */
  onProgress?: (p: number) => void;
}

// ── cielo plano y luz por tramo (altura en la portada, hora del día después) ──
const C = (h: string) => new Color(h);
type Env = { sky: Color; sun: Color; amb: Color };
const PAL = {
  deep: { sky: C('#2E86D8'), sun: C('#FFFDF8'), amb: C('#DDE5F2') },
  high: { sky: C('#56A2E6'), sun: C('#FFFDF9'), amb: C('#E0E7F3') },
  inside: { sky: C('#DCE7F4'), sun: C('#FFFFFF'), amb: C('#DCE3EE') },
  under: { sky: C('#8FB2DE'), sun: C('#FFFFFF'), amb: C('#EEF2F8') },
  clear: { sky: C('#BCDCF3'), sun: C('#FFFCF6'), amb: C('#F0F3F8') },
  peach: { sky: C('#F6D5B4'), sun: C('#FFF8EE'), amb: C('#E7B2A8') },
  gold: { sky: C('#F3BD8C'), sun: C('#FFF5E6'), amb: C('#DFA294') },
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
/* Cada nube es una capa con color (la foto descontaminada del cielo, con sus luces y sombras)
 * y opacidad propia; se compone en modo normal, como una capa con máscara. Encima, la luz:
 * normales desde la densidad (mapa de altura = opacidad suavizada), bases más oscuras y cimas
 * más claras, y contraluz en los bordes finos cuando el sol queda detrás. */
const FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 texel;
  uniform float flip;
  uniform float gain;
  uniform vec3 uSun;
  uniform vec3 uAmb;
  uniform vec3 uSky;
  uniform float uShadowK;
  uniform vec3 uLight;
  uniform vec2 uParallax;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uNear0;
  uniform float uNear1;
  uniform float uDusk;
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vec2 uv = vec2(flip > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y);
    float hgt = texture(map, uv, 3.0).a;
    uv += uParallax * (hgt - 0.5);
    vec4 t = texture2D(map, uv);
    vec2 e2 = min(vUv, 1.0 - vUv);
    float a = t.a * smoothstep(0.0, 0.12, min(e2.x, e2.y));
    if (a < 0.003) discard;
    // normales desde la densidad suavizada (un mapa de altura): la nube como volumen
    float s = flip > 0.5 ? -1.0 : 1.0;
    float hx = texture(map, uv + vec2(texel.x, 0.0), 2.5).a - texture(map, uv - vec2(texel.x, 0.0), 2.5).a;
    float hy = texture(map, uv + vec2(0.0, texel.y), 2.5).a - texture(map, uv - vec2(0.0, texel.y), 2.5).a;
    vec3 n = normalize(vec3(-hx * 3.0 * s, -hy * 3.0, 1.0));
    float diff = clamp((dot(n, uLight) + 0.4) / 1.4, 0.0, 1.0);
    // de abajo más oscura, de arriba más clara (la luz viene de arriba)
    float vert = mix(0.9, 1.05, smoothstep(0.05, 0.8, uv.y));
    // reiluminar según el brillo propio de la foto: lo claro recibe el sol, lo oscuro la
    // sombra azulada del cielo (como en un cielo real); el detalle de la foto se conserva
    float l = dot(t.rgb, vec3(0.2126, 0.7152, 0.0722));
    float lit = smoothstep(0.0, 0.85, clamp((l - 0.38) / 0.58, 0.0, 1.0));
    lit = max(lit, pow(1.0 - t.a, 1.3)); // el borde fino deja pasar luz: nunca gris
    lit = mix(lit, mix(0.6, 1.0, smoothstep(0.0, 0.6, lit)), uDusk);
    vec3 shadowC = mix(uAmb, uSky, mix(0.38, 0.12, uDusk)) * mix(uShadowK, 1.0, uDusk);
    vec3 relit = mix(shadowC, uSun, lit) * mix(mix(0.9, 0.97, uDusk), 1.06, diff) * vert;
    // al atardecer el color propio de la foto (gris azulado de día) cede ante la luz cálida
    vec3 photo = mix(t.rgb, uSun * (0.72 + 0.34 * l), uDusk);
    vec3 col = mix(photo, relit, mix(0.78, 0.9, uDusk));
    // borde muy fino: algo de luz atravesada (sutil, para no dibujar contornos)
    col = mix(col, uSun, pow(1.0 - t.a, 3.0) * 0.25);
    // contraluz: los bordes finos se encienden cuando el sol queda detrás
    float back = max(-uLight.z, 0.0);
    col += uSun * pow(1.0 - t.a, 2.0) * back * 0.55;
    // curva con hombro: las altas luces se comprimen hasta ~96 % en lugar de quemarse;
    // medios y sombras quedan intactos (así la cima conserva su relieve)
    vec3 over = max(col - 0.62, 0.0);
    col = min(col, 0.62) + mix(0.29, 0.36, uDusk) * (1.0 - exp(-over / 0.26));
    float f = smoothstep(uFogNear, uFogFar, vDist) * (1.0 - 0.6 * uDusk);
    col = mix(col, uSky, f * 0.38);
    a *= gain * (1.0 - f * 0.35) * smoothstep(uNear0, uNear1, vDist);
    a = min(1.0, a * mix(1.0, 1.5, uDusk));
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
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

  // aberración cromática: la escena se pinta en un búfer y un pase final separa R y B hacia los
  // bordes, en proporción a la velocidad del scroll. En reposo se dibuja directo (sin coste).
  const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true });
  const caMat = new ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, uAmt: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uAmt;
      uniform float uAspect;
      varying vec2 vUv;
      void main() {
        vec2 d = vUv - 0.5;
        vec2 dn = vec2(d.x * uAspect, d.y);
        // nada en el centro; crece hacia los bordes y las esquinas
        float edge = smoothstep(0.18, 0.75, length(dn));
        vec2 off = d * uAmt * edge;
        vec4 c = texture2D(tDiffuse, vUv);
        // el rojo, a media intensidad: la franja cálida se nota menos que la fría
        c.r = mix(c.r, texture2D(tDiffuse, vUv + off).r, 0.5);
        c.b = texture2D(tDiffuse, vUv - off).b;
        gl_FragColor = c;
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  const caScene = new Scene();
  caScene.add(new Mesh(new PlaneGeometry(2, 2), caMat));
  const caCam = new OrthographicCamera();
  let ca = 0;
  let lastP = -1;

  const G = {
    uSun: { value: new Color() },
    uAmb: { value: new Color() },
    uSky: { value: new Color() },
    uShadowK: { value: 0.9 },
    uLight: { value: new Vector3(0.5, 0.6, 0.6).normalize() },
    uFogNear: { value: 160 },
    uFogFar: { value: 620 },
    uNear0: { value: 3 },
    uNear1: { value: 18 },
    uDusk: { value: 0 },
  };

  const names = catalog.map((c) => c.n);
  const tex: Record<string, Texture> = {};
  const loader = new TextureLoader();
  let loaded = 0;
  await Promise.all(
    names.map(
      (n) =>
        new Promise<void>((res, rej) =>
          loader.load(
            src(n),
            (t) => {
              t.anisotropy = Math.min(4, aniso);
              t.colorSpace = SRGBColorSpace;
              tex[n] = t;
              opt.onProgress?.(++loaded / names.length);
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
  const add = (name: string, x: number, base: number, z: number, w: number, flip: boolean, opens: boolean, gain = 1) => {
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
    });
    const mesh = new Mesh(geo, mat);
    mesh.scale.set(w, h, 1);
    const by = base + h / 2; // las bases quedan alineadas (nivel de condensación)
    mesh.position.set(x, by, z);
    scene.add(mesh);
    clouds.push({ mesh, bx: x, by, push: 18 + 34 * (1 - Math.min(Math.abs(x) / 90, 1)), phase: r() * 6.28, opens, par });
  };

  // un campo de cúmulos de buen tiempo: cada nube aparece UNA vez; bases a la misma altura;
  // las nítidas y complejas cerca y grandes, las simples y suaves lejos; huecos de cielo
  // limpio entre grupos. Coordenadas compuestas a mano para la primera vista.
  const r = rng(5);
  const byTier = (t: string) => catalog.filter((c) => c.tier === t).map((c) => c.n);
  const layout: Record<string, [number, number, number][]> = {
    near: [
      [-58, -22, 92],
      [62, -48, 96],
      [-14, -92, 78],
      [34, 6, 66],
    ],
    mid: [
      [-118, -150, 70],
      [100, -175, 64],
      [8, -215, 58],
      [-62, -262, 56],
      [150, -262, 62],
      [-178, -300, 60],
      [64, -325, 54],
    ],
    far: [
      [-40, -390, 64],
      [130, -410, 58],
      [-210, -430, 62],
      [260, -455, 66],
      [30, -480, 56],
      [-120, -505, 60],
      [190, -530, 58],
      [-290, -540, 64],
      [80, -560, 52],
    ],
  };
  // sutiles: unas altas y lejanas arriba, otras cercanas asomando abajo (cielo completo)
  layout.high = [
    [-150, -330, 70],
    [120, -380, 62],
    [-20, -430, 58],
    [260, -300, 66],
  ];
  layout.low = [
    [-70, 18, 34],
    [80, 22, 30],
    [10, 26, 26],
  ];
  const extra = byTier('extra');
  const pools: Record<string, string[]> = { high: extra.slice(0, 4), low: extra.slice(4, 7) };
  for (const tier of ['high', 'low'] as const) {
    layout[tier].forEach(([x, z, w], i) => {
      const n = pools[tier][i];
      if (!n) return;
      const base = tier === 'high' ? 70 + r() * 30 : -16 + r() * 3;
      add(n, x, base, z, w, r() > 0.5, false, tier === 'high' ? 0.5 : 0.7);
    });
  }
  for (const tier of ['far', 'mid', 'near']) {
    const names = byTier(tier);
    layout[tier].forEach(([x, z, w], i) => {
      const n = names[i % names.length];
      const base = -30 + (r() - 0.5) * 3 + (tier === 'far' ? -2 : 0);
      const gain = tier === 'near' ? 0.97 : tier === 'mid' ? 0.92 : 0.85;
      add(n, x, base, z, w, r() > 0.5, z > -290, gain);
    });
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
  // ?skyt=segundos adelanta el reloj de la deriva (para revisar el ciclo sin esperar)
  let time = Number(new URLSearchParams(location.search).get('skyt')) || 0;

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    const db = renderer.getDrawingBufferSize(new Vector2());
    rt.setSize(db.x, db.y);
    caMat.uniforms.uAspect.value = w / h;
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
    G.uSky.value.copy(env.sky);
    // bajo la capa el cielo es claro: las sombras de las nubes también (blancas, no grises)
    G.uShadowK.value = MathUtils.lerp(0.9, 1.04, smooth((-y - 4) / 20));
    // de día la luz llega de lado y desde la cámara; al atardecer baja y queda detrás (contraluz)
    const dusk = smooth((q - 0.2) / 0.55);
    G.uDusk.value = smooth((q - 0.15) / 0.4);
    G.uLight.value.set(MathUtils.lerp(0.45, 0.85, dusk), MathUtils.lerp(0.75, 0.12, dusk), MathUtils.lerp(0.5, -0.55, dusk)).normalize();
    const inside = smooth(1 - Math.abs(y + 10) / 16);
    G.uFogNear.value = MathUtils.lerp(150, 20, inside);
    G.uFogFar.value = MathUtils.lerp(620, 170, inside);

    // el pasillo: las nubes del centro se apartan; deriva lenta; paralaje interno con el ratón
    const open = smooth((p - 0.4) / 0.42);
    for (const c of clouds) {
      const s = c.bx === 0 ? 1 : Math.sign(c.bx);
      const drift = Math.sin(time * 0.05 + c.phase) * 2.2 + time * 0.5;
      let x = c.bx + (c.opens ? s * c.push * open : 0) + drift;
      const dz = Math.max(30, camera.position.z - c.mesh.position.z);
      // ciclo infinito: la nube sale del todo por un lado y entra al instante por el otro (el
      // tramo oculto es sólo su propio ancho, así el cielo nunca se vacía)
      const half = dz * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect + c.mesh.scale.x * 0.5 + 6;
      x = ((((x - camera.position.x + half) % (2 * half)) + 2 * half) % (2 * half)) - half + camera.position.x;
      c.mesh.position.x = x;
      c.mesh.position.y = c.by + Math.sin(time * 0.04 + c.phase * 2) * 0.5;
      const d = Math.max(20, c.mesh.position.z < camera.position.z ? camera.position.z - c.mesh.position.z : 20);
      c.par.set(-eased.mx, eased.my).multiplyScalar(1.2 / d);
    }

    // el 2.º titular se revela al salir de la nube (cuando la niebla se disipa), nunca antes
    (title2.material as MeshBasicMaterial).opacity = smooth((-y - 6) / 16);
    // velocidad del descenso en la portada → intensidad de la aberración (se apaga al llegar a proyectos)
    const hero = q > 0 ? Math.max(0, 1 - q / 0.08) : 1;
    const v = lastP < 0 ? 0 : Math.abs(p - lastP) / Math.max(dt, 1e-3);
    lastP = p;
    const goal = opt.reduce ? 0 : Math.min(1, v * 1.6) * hero;
    ca += (goal - ca) * Math.min(1, dt * (goal > ca ? 10 : 3.5));
    if (ca > 0.01) {
      caMat.uniforms.uAmt.value = ca * 0.022;
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(caScene, caCam);
    } else {
      renderer.render(scene, camera);
    }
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
