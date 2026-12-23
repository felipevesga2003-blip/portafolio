/* El cielo que se abre · escena
 * Nubes volumétricas de verdad (raymarching de ruido 3D con sombras internas, dispersión
 * múltiple y luz de una atmósfera física; @takram/three-clouds) sobre la Tierra a escala real,
 * encima de Bogotá. El scroll baja la cámara de 10 000 m a tierra.
 * Lo único plano es lo que es diseño: el color del cielo, el sol y la tipografía. Las nubes se
 * calculan con luz física y se componen encima de ese color plano. */
import {
  CanvasTexture,
  CircleGeometry,
  Color,
  Data3DTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipMapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  NoColorSpace,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RedFormat,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Uniform,
  Vector3,
  WebGLRenderer,
  type Texture,
} from 'three';
import { Effect, EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import { PrecomputedTexturesGenerator } from '@takram/three-atmosphere';
import { CLOUD_SHAPE_DETAIL_TEXTURE_SIZE, CLOUD_SHAPE_TEXTURE_SIZE, CloudsEffect } from '@takram/three-clouds';
import { DataTextureLoader, Ellipsoid, Geodetic, parseUint8Array, radians, STBNLoader } from '@takram/three-geospatial';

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

const BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/cielo`;

// ── color plano del cielo por tramo del descenso y hora del día ──
const C = (h: string) => new Color(h);
const SKY = {
  deep: C('#1F4FA8'),
  high: C('#4A86E0'),
  inside: C('#E9F0F8'),
  under: C('#8FB2DE'),
  clear: C('#BCDCF3'),
  peach: C('#F6D5B4'),
  gold: C('#F3BD8C'),
};
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/* Composición: el cielo plano (y lo que haya en la escena) queda intacto; las nubes, en
 * radiancia física, se tonifican con «PBR Neutral» (conserva el tono) y se ponen encima. */
const COMPOSITE = /* glsl */ `
  uniform sampler2D cloudsBuffer;
  uniform float exposure;
  vec3 neutralTM(vec3 color) {
    const float startCompression = 0.76;
    const float desaturation = 0.15;
    float x = min(color.r, min(color.g, color.b));
    float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
    color -= offset;
    float peak = max(color.r, max(color.g, color.b));
    if (peak < startCompression) return color;
    float d = 1.0 - startCompression;
    float newPeak = 1.0 - d * d / (peak + d - startCompression);
    color *= newPeak / peak;
    float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
    return mix(color, vec3(newPeak), g);
  }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec4 c = texture2D(cloudsBuffer, uv);
    float a = clamp(c.a, 0.0, 1.0);
    vec3 radiance = a > 1e-4 ? c.rgb / a : vec3(0.0);
    vec3 cloud = neutralTM(radiance * exposure);
    outputColor = vec4(mix(inputColor.rgb, cloud, a), 1.0);
  }
`;
class FlatSkyComposite extends Effect {
  constructor() {
    super('FlatSkyComposite', COMPOSITE, {
      uniforms: new Map<string, Uniform>([
        ['cloudsBuffer', new Uniform(null)],
        ['exposure', new Uniform(9)],
      ]),
    });
  }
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

/** Tipografía plana como textura; escribe profundidad solo donde hay letra, así una nube
 *  puede pasar por delante o por detrás de cada palabra. */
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
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: tex, alphaTest: 0.5, toneMapped: false }));
  mesh.userData.ratio = c.height / c.width;
  return mesh;
}

function loadTexture(url: string) {
  return new Promise<Texture>((res, rej) => new TextureLoader().load(url, res, undefined, rej));
}
function load3D(url: string, size: number) {
  return new Promise<Data3DTexture>((res, rej) =>
    new DataTextureLoader(Data3DTexture, parseUint8Array, { width: size, height: size, depth: size }).load(url, res, undefined, rej),
  );
}

export async function createSky(canvas: HTMLCanvasElement, opt: SkyOptions) {
  const renderer = new WebGLRenderer({ canvas, depth: false, antialias: false, powerPreference: 'high-performance' });
  // en móvil, algo más de resolución interna: el escalado temporal parte de 1/16 de los píxeles
  renderer.setPixelRatio(opt.mobile ? Math.min(devicePixelRatio, 1.5) : 1);
  renderer.toneMapping = NoToneMapping;
  const aniso = renderer.capabilities.getMaxAnisotropy();

  // marco local este-norte-arriba sobre Bogotá; todo se coloca en metros dentro de él
  const origin = new Geodetic(radians(-74.0721), radians(4.711), 0).toECEF();
  const frame = Ellipsoid.WGS84.getEastNorthUpFrame(origin);
  const frameQ = new Quaternion();
  frame.decompose(new Vector3(), frameQ, new Vector3());
  const toWorld = (x: number, y: number, z: number, out = new Vector3()) => out.set(x, y, z).applyMatrix4(frame);

  const scene = new Scene();
  scene.background = SKY.deep.clone();
  const camera = new PerspectiveCamera(50, 1, 10, 4e5);

  const clouds = new CloudsEffect(camera);
  clouds.qualityPreset = opt.mobile ? 'low' : 'high';
  clouds.coverage = 0.42;
  if (location.search.includes('nohaze')) clouds.haze = false;
  clouds.localWeatherVelocity.set(0.0006, 0.0002);
  const composite = new FlatSkyComposite();
  clouds.events.addEventListener('change', (e) => {
    if (e.property === 'atmosphereOverlay') composite.uniforms.get('cloudsBuffer')!.value = clouds.atmosphereOverlay?.map ?? null;
  });

  const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, clouds, composite));

  // atmósfera precalculada en la GPU (sin descargas) + texturas de forma y clima de las nubes
  const generator = new PrecomputedTexturesGenerator(renderer);
  const [, weather, shape, detail, turbulence, stbn] = await Promise.all([
    generator.update(),
    loadTexture(`${BASE}/clouds/local_weather.png`),
    load3D(`${BASE}/clouds/shape.bin`, CLOUD_SHAPE_TEXTURE_SIZE),
    load3D(`${BASE}/clouds/shape_detail.bin`, CLOUD_SHAPE_DETAIL_TEXTURE_SIZE),
    loadTexture(`${BASE}/clouds/turbulence.png`),
    new Promise<Data3DTexture>((res, rej) => new STBNLoader().load(`${BASE}/core/stbn.bin`, res, undefined, rej)),
  ]);
  Object.assign(clouds, generator.textures);
  for (const t of [weather, turbulence]) {
    t.minFilter = LinearMipMapLinearFilter;
    t.magFilter = LinearFilter;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = NoColorSpace;
    t.needsUpdate = true;
  }
  for (const t of [shape, detail]) {
    t.format = RedFormat;
    t.minFilter = t.magFilter = LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
    t.colorSpace = NoColorSpace;
    t.needsUpdate = true;
  }
  clouds.localWeatherTexture = weather;
  clouds.shapeTexture = shape;
  clouds.shapeDetailTexture = detail;
  clouds.turbulenceTexture = turbulence;
  clouds.stbnTexture = stbn;
  await document.fonts.load(`760 200px ${opt.font}`).catch(() => {});

  // sol plano: un disco que mira siempre a la cámara, lejos en la dirección del sol
  const sun = new Mesh(new CircleGeometry(1, 128), new MeshBasicMaterial({ color: '#FFC98A', toneMapped: false }));
  scene.add(sun);

  // titulares planos dentro del cielo
  let title1 = new Mesh();
  let title2 = new Mesh();
  let titleLines = 0;
  const T1 = { y: 12000, z: 10900 }; // delante y por encima del crucero
  const T2 = { y: 26000, z: 700 }; // bajo las nubes, con las bases rozándolo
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
    const w1 = visW(T1.y) * (n === 3 ? 0.82 : 0.7);
    const w2 = visW(T2.y - 16000) * 0.8;
    // en el marco local el plano mira al sur (hacia la cámara) con la letra derecha
    const face = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
    for (const [t, w, pos] of [
      [title1, w1, T1],
      [title2, w2, T2],
    ] as const) {
      t.scale.set(w, w * t.userData.ratio, 1);
      toWorld(0, pos.y, pos === T1 && n === 3 ? pos.z + 700 : pos.z, t.position);
      t.quaternion.copy(frameQ).multiply(face);
    }
  }

  // recorrido de la cámara (metros en el marco local): crucero → techo de nubes → dentro → debajo
  const keys = [
    { p: 0, y: 0, z: 10000, pitch: -9 },
    { p: 0.42, y: 9000, z: 2600, pitch: -6 },
    { p: 0.7, y: 13000, z: 1300, pitch: -1 },
    { p: 1, y: 16000, z: 420, pitch: 5 },
  ];
  const at = (p: number) => {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1].p) i++;
    const a = keys[i];
    const b = keys[i + 1];
    const t = smooth((p - a.p) / (b.p - a.p));
    return { y: MathUtils.lerp(a.y, b.y, t), z: MathUtils.lerp(a.z, b.z, t), pitch: MathUtils.lerp(a.pitch, b.pitch, t) };
  };

  const state: SkyState = { p: 0, q: 0, mx: 0, my: 0 };
  const eased = { mx: 0, my: 0 };
  const sky = new Color();
  const tmp = new Color();
  const sunDirLocal = new Vector3();
  const sunDir = new Vector3();
  const camLocalQ = new Quaternion();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const AX = new Vector3(1, 0, 0);
  const AZ = new Vector3(0, 0, 1);
  let raf = 0;
  let running = false;
  let last = performance.now();
  let lastKey = '';
  let idle = 0;
  let slow = 0;

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 66 : 50;
    camera.updateProjectionMatrix();
    layoutTitles();
  }

  function frameFn(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    eased.mx += (state.mx - eased.mx) * Math.min(1, dt * 3);
    eased.my += (state.my - eased.my) * Math.min(1, dt * 3);
    const { p, q } = state;

    // cámara
    const k = at(Math.min(1, p));
    const y = k.y + q * 7000;
    const z = Math.max(30, k.z - q * 400);
    toWorld(eased.mx * 60, y, z, camera.position);
    qa.setFromAxisAngle(AZ, -eased.mx * 0.035);
    // al terminar la portada la cámara levanta la vista hacia el techo de nubes
    const u = p + q * 2;
    const lookUp = 22 * smooth((u - 0.92) / 0.2);
    qb.setFromAxisAngle(AX, MathUtils.degToRad(90 + k.pitch + lookUp) - eased.my * 0.02);
    camLocalQ.copy(qa).multiply(qb);
    camera.quaternion.copy(frameQ).multiply(camLocalQ);
    camera.updateMatrixWorld();

    // sol: amanece a la izquierda, al bajar la página se pone a la derecha
    // luz física: alta de día (nubes blancas), rasante al atardecer (doradas)
    const dusk = smooth((q - 0.15) / 0.6);
    const dirAt = (elevDeg: number, azimDeg: number, out: Vector3) => {
      const e = MathUtils.degToRad(elevDeg);
      const a = MathUtils.degToRad(azimDeg);
      return out.set(Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)).applyQuaternion(frameQ);
    };
    clouds.sunDirection.copy(dirAt(MathUtils.lerp(34, 4, dusk), MathUtils.lerp(-30, 26, dusk), sunDir));
    // el disco plano es diseño: se coloca donde compone mejor (bajo, a un lado), no en el cénit
    dirAt(MathUtils.lerp(1.5, 3, dusk) + lookUp * 0.85, MathUtils.lerp(-30, 22, dusk), sunDirLocal);
    const sunDist = 60000;
    sun.position.copy(camera.position).addScaledVector(sunDirLocal, sunDist);
    sun.quaternion.copy(camera.quaternion);
    // bajo la capa no se ve el sol: el disco se encoge (plano) y vuelve al atardecer
    const sunSize = Math.max(smooth((z - 2500) / 700), smooth((q - 0.45) / 0.2));
    sun.visible = sunSize > 0.001;
    sun.scale.setScalar(sunSize * sunDist * Math.tan(MathUtils.degToRad(camera.aspect < 0.8 ? 4.5 : 3.6)));
    (sun.material as MeshBasicMaterial).color.set(dusk > 0.02 ? '#FF9A52' : '#FFC98A');

    // cielo plano: por altura en la portada, por hora del día después
    if (z > 7000) sky.copy(SKY.deep).lerp(SKY.high, smooth((10000 - z) / 3000));
    else if (z > 2200) sky.copy(SKY.high).lerp(SKY.inside, smooth((7000 - z) / 4800));
    else sky.copy(SKY.inside).lerp(SKY.under, smooth((1800 - z) / 1100));
    if (q > 0) {
      const stops: [number, Color][] = [
        [0, sky.clone()],
        [0.22, SKY.clear],
        [0.45, SKY.peach],
        [0.7, SKY.gold],
        [1, SKY.gold],
      ];
      let i = 0;
      while (i < stops.length - 2 && q > stops[i + 1][0]) i++;
      tmp.copy(stops[i][1]).lerp(stops[i + 1][1], smooth((q - stops[i][0]) / (stops[i + 1][0] - stops[i][0])));
      sky.copy(tmp);
    }
    (scene.background as Color).copy(sky);

    title1.visible = p < 0.6;
    title2.visible = p > 0.4 && u < 1.14;

    // render: continuo mientras algo cambia; en reposo, a medio ritmo (las nubes siguen vivas)
    const key = `${p.toFixed(4)}|${q.toFixed(4)}|${eased.mx.toFixed(3)}|${eased.my.toFixed(3)}`;
    idle = key === lastKey ? idle + 1 : 0;
    lastKey = key;
    if (idle < 120 || idle % 2 === 0) {
      const t0 = performance.now();
      composer.render(dt);
      // si el equipo no da, bajar calidad una vez
      const ms = performance.now() - t0;
      slow = ms > 26 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && !opt.mobile) {
        clouds.qualityPreset = 'medium';
        slow = -1e9;
      }
    }

    opt.onFrame?.({ altitude: Math.max(0, k.z - q * 420), sky: `#${sky.getHexString()}` });
    if (running) raf = requestAnimationFrame(frameFn);
  }

  resize();
  if (location.search.includes('debug')) Object.assign(window, { __sky: { clouds, composite, camera, renderer } });
  return {
    set(s: Partial<SkyState>) {
      Object.assign(state, s);
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frameFn);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    once() {
      frameFn(performance.now());
    },
    resize,
  };
}
