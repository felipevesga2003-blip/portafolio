/* El cielo que se abre · escena
 * Nubes volumétricas de verdad (raymarching de ruido 3D con sombras internas, dispersión
 * múltiple y luz de una atmósfera física; @takram/three-clouds) sobre la Tierra a escala real,
 * encima de Bogotá. El scroll baja la cámara de 10 000 m a tierra.
 * Lo único plano es lo que es diseño: el color del cielo, el sol y la tipografía. Las nubes se
 * calculan con luz física y se componen encima de ese color plano. */
import {
  CanvasTexture,
  Mesh as QuadMesh,
  OrthographicCamera,
  ShaderMaterial,
  WebGLRenderTarget,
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
    // la nube llega premultiplicada: se tonifica tal cual y se pone encima (over),
    // sin dividir por su opacidad, que en los bordes finos amplificaría el ruido
    vec4 c = texture2D(cloudsBuffer, uv);
    float a = clamp(c.a, 0.0, 1.0);
    vec3 cloud = neutralTM(max(c.rgb, 0.0) * exposure);
    outputColor = vec4(inputColor.rgb * (1.0 - a) + cloud, 1.0);
  }
`;
/* Acumulación temporal propia: con la cámara quieta promedia los cuadros (el muestreo
 * aleatorio del raymarching converge y deja de «bailar»); al moverse se reinicia. */
class CloudAccumulator {
  private read = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private write = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private mat = new ShaderMaterial({
    uniforms: { current: { value: null }, history: { value: null }, weight: { value: 1 }, texel: { value: new Vector3() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader:
      // filtro gaussiano de ~1 px sobre la nube: quita la pelusa del escalado temporal
      'uniform sampler2D current; uniform sampler2D history; uniform float weight; uniform vec3 texel; varying vec2 vUv;' +
      'vec4 soft(vec2 uv){ vec2 o = texel.xy * texel.z; vec4 c = texture2D(current, uv) * 4.0;' +
      ' c += (texture2D(current, uv + vec2(o.x, 0.0)) + texture2D(current, uv - vec2(o.x, 0.0)) + texture2D(current, uv + vec2(0.0, o.y)) + texture2D(current, uv - vec2(0.0, o.y))) * 2.0;' +
      ' c += texture2D(current, uv + o) + texture2D(current, uv - o) + texture2D(current, uv + vec2(o.x, -o.y)) + texture2D(current, uv + vec2(-o.x, o.y));' +
      ' return c / 16.0; }' +
      'void main(){ gl_FragColor = mix(texture2D(history, vUv), soft(vUv), weight); }',
    depthTest: false,
    depthWrite: false,
  });
  private quad = new QuadMesh(new PlaneGeometry(2, 2), this.mat);
  private cam = new OrthographicCamera();
  private n = 0;
  setSize(w: number, h: number) {
    this.read.setSize(w, h);
    this.write.setSize(w, h);
    this.mat.uniforms.texel.value.set(1 / w, 1 / h, this.blur);
    this.n = 0;
  }
  blur = 1.15;
  render(renderer: WebGLRenderer, current: Texture, moving: boolean) {
    if (moving) this.n = 0;
    this.mat.uniforms.current.value = current;
    this.mat.uniforms.history.value = this.read.texture;
    this.mat.uniforms.weight.value = this.n === 0 ? 1 : Math.max(1 / (this.n + 1), 1 / 240);
    this.n++;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(this.write);
    renderer.render(this.quad, this.cam);
    renderer.setRenderTarget(prev);
    [this.read, this.write] = [this.write, this.read];
    return this.read.texture;
  }
}

class FlatSkyComposite extends Effect {
  source: Texture | null = null;
  moving = true;
  private acc = new CloudAccumulator();
  constructor() {
    super('FlatSkyComposite', COMPOSITE, {
      uniforms: new Map<string, Uniform>([
        ['cloudsBuffer', new Uniform(null)],
        ['exposure', new Uniform(9)],
      ]),
    });
  }
  override update(renderer: WebGLRenderer) {
    if (!this.source) return;
    this.uniforms.get('cloudsBuffer')!.value = this.acc.render(renderer, this.source, this.moving);
  }
  override setSize(width: number, height: number) {
    this.acc.setSize(width, height);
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
  // tres alturas, una por canal del mapa de clima propio (scripts/cloud-weather.py):
  // R cúmulos bajos, G torres con desarrollo vertical, B nubes medias sueltas. Sin cirros.
  clouds.cloudLayers.set([
    // shapeAlteringBias ~0,6: base plana y cima redonda (cúmulo), no cono
    { channel: 'r', altitude: 900, height: 1000, densityScale: 0.2, shapeAmount: 1, shapeDetailAmount: 0.22, coverageFilterWidth: 0.35, shapeAlteringBias: 0.6 },
    { channel: 'g', altitude: 1300, height: 2100, densityScale: 0.22, shapeAmount: 1, shapeDetailAmount: 0.22, coverageFilterWidth: 0.35, shapeAlteringBias: 0.48 },
    { channel: 'b', altitude: 3700, height: 900, densityScale: 0.16, shapeAmount: 1, shapeDetailAmount: 0.45, coverageFilterWidth: 0.4, shapeAlteringBias: 0.6, shadow: true },
    { channel: 'a', altitude: 0, height: 0 },
  ]);
  const q0 = new URLSearchParams(location.search);
  clouds.coverage = Number(q0.get('cov') ?? 0.4);
  clouds.localWeatherRepeat.setScalar(334); // una repetición del mapa ≈ 30 km
  clouds.shapeRepeat.setScalar(Number(q0.get('sr') ?? 4e-4)); // varios bultos por nube
  clouds.shapeDetailRepeat.setScalar(3e-3);
  clouds.shapeDetail = !q0.has('nodetail');
  clouds.turbulence = false;
  if (q0.has('notu')) clouds.temporalUpscale = false;
  if (q0.has('rs')) clouds.resolutionScale = Number(q0.get('rs'));
  if (q0.has('q')) clouds.qualityPreset = q0.get('q') as 'low' | 'medium' | 'high' | 'ultra';
  const composite = new FlatSkyComposite();
  clouds.events.addEventListener('change', (e) => {
    if (e.property === 'atmosphereOverlay') composite.source = clouds.atmosphereOverlay?.map ?? null;
  });

  const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, clouds, composite));

  // atmósfera precalculada en la GPU (sin descargas) + texturas de forma y clima de las nubes
  const generator = new PrecomputedTexturesGenerator(renderer);
  const [, weather, shape, detail, turbulence, stbn] = await Promise.all([
    generator.update(),
    loadTexture(`${BASE}/clouds/weather-cielo.png`),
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

  // titulares planos dentro del cielo
  let title1 = new Mesh();
  let title2 = new Mesh();
  let titleLines = 0;
  const T1 = { y: 9000, z: 6250 }; // delante y por encima del crucero
  const T2 = { y: 24000, z: 640 }; // bajo las nubes, con las bases rozándolo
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
    const w2 = visW(T2.y - 15000) * 0.8;
    // en el marco local el plano mira al sur (hacia la cámara) con la letra derecha
    const face = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
    for (const [t, w, pos] of [
      [title1, w1, T1],
      [title2, w2, T2],
    ] as const) {
      t.scale.set(w, w * t.userData.ratio, 1);
      toWorld(0, pos.y, pos === T1 && n === 3 ? pos.z + 450 : pos.z, t.position);
      t.quaternion.copy(frameQ).multiply(face);
    }
  }

  // recorrido de la cámara (metros en el marco local): crucero → techo de nubes → dentro → debajo
  const keys = [
    { p: 0, y: 0, z: 5600, pitch: -8 },
    { p: 0.42, y: 7000, z: 3700, pitch: -5 },
    { p: 0.7, y: 11500, z: 1700, pitch: -1 },
    { p: 1, y: 15000, z: 520, pitch: 5 },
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
    const z = Math.max(30, k.z - q * 500);
    toWorld(eased.mx * 60, y, z, camera.position);
    qa.setFromAxisAngle(AZ, -eased.mx * 0.035);
    // al terminar la portada la cámara levanta la vista hacia el techo de nubes
    const u = p + q * 2;
    const lookUp = 22 * smooth((u - 0.88) / 0.15);
    qb.setFromAxisAngle(AX, MathUtils.degToRad(90 + k.pitch + lookUp) - eased.my * 0.02);
    camLocalQ.copy(qa).multiply(qb);
    camera.quaternion.copy(frameQ).multiply(camLocalQ);
    camera.updateMatrixWorld();

    // sol: amanece a la izquierda, al bajar la página se pone a la derecha
    // luz física: alta y de lado de día (volumen marcado), rasante al atardecer (doradas)
    const dusk = smooth((q - 0.15) / 0.6);
    const dirAt = (elevDeg: number, azimDeg: number, out: Vector3) => {
      const e = MathUtils.degToRad(elevDeg);
      const a = MathUtils.degToRad(azimDeg);
      return out.set(Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)).applyQuaternion(frameQ);
    };
    clouds.sunDirection.copy(dirAt(MathUtils.lerp(34, 5, dusk), MathUtils.lerp(Number(q0.get('az') ?? 140), 38, dusk), sunDir));

    // cielo plano: por altura en la portada, por hora del día después
    if (z > 4400) sky.copy(SKY.deep).lerp(SKY.high, smooth((5600 - z) / 1200));
    else if (z > 1600) sky.copy(SKY.high).lerp(SKY.inside, smooth((4400 - z) / 2800));
    else sky.copy(SKY.inside).lerp(SKY.under, smooth((1600 - z) / 900));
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
    title2.visible = p > 0.4 && u < 1.04;

    // render: continuo mientras algo cambia; en reposo, a medio ritmo (las nubes siguen vivas)
    const key = `${p.toFixed(4)}|${q.toFixed(4)}|${eased.mx.toFixed(3)}|${eased.my.toFixed(3)}`;
    idle = key === lastKey ? idle + 1 : 0;
    composite.moving = key !== lastKey;
    lastKey = key;
    if (idle < 360) {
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

    opt.onFrame?.({ altitude: Math.max(0, k.z - q * 520), sky: `#${sky.getHexString()}` });
    if (running) raf = requestAnimationFrame(frameFn);
  }

  resize();
  if (location.search.includes('debug')) Object.assign(window, { __sky: { clouds, composite, camera, renderer, composer } });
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
