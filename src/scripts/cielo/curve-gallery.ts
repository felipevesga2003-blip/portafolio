/* Galería curva: una franja continua de imágenes vista como desde dentro de un cilindro.
 * El centro va recto; hacia los lados la franja se abre (bordes curvos) y las imágenes se
 * estiran al entrar y salir. Un solo shader sobre un cuadro; las imágenes van en una textura
 * de capas. Se maneja a mano: arrastre con inercia que encaja, flechas y teclado. */
import {
  Color,
  DataArrayTexture,
  GLSL3,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  WebGLRenderer,
} from 'three';

const VERT = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const FRAG = /* glsl */ `
  precision highp sampler2DArray;
  out highp vec4 pcColor;
  #define gl_FragColor pcColor
  uniform sampler2DArray uTex;
  uniform float uN;
  uniform float uOffset;
  uniform vec2 uRes;
  uniform float uH0;     // media altura de la franja en el centro (unidades de altura)
  uniform float uBend;   // cuánto se abre la franja hacia los lados
  uniform float uGap;    // separación entre imágenes (unidades de altura)
  uniform float uImgAR;  // proporción de cada imagen
  uniform vec3 uBg;
  uniform vec3 uShade;
  in vec2 vUv;
  void main() {
    float aspect = uRes.x / uRes.y;
    float x = (vUv.x - 0.5) * aspect;
    float y = vUv.y - 0.5;
    float hh = uH0 * (1.0 + uBend * x * x);
    float px = 1.0 / uRes.y;
    float inside = 1.0 - smoothstep(hh - px, hh + px, abs(y));
    // coordenada a lo largo de la franja: algo comprimida hacia los lados (perspectiva)
    float s = x * (1.0 - 0.08 * x * x);
    float sw = uH0 * 2.0 * uImgAR + uGap;
    float c = s / sw + uOffset + 0.5;
    float idx = floor(c);
    float f = fract(c);
    float g = uGap / sw;
    float img = 1.0 - smoothstep(1.0 - g - 0.6 * px * aspect / sw, 1.0 - g, f);
    float u = f / (1.0 - g);
    float layer = mod(idx, uN);
    float v = 0.5 - y / (2.0 * hh);
    vec3 col = texture(uTex, vec3(u, v, layer)).rgb;
    // los lados, más lejos de la luz: un poco más oscuros
    col = mix(col, uShade, smoothstep(0.35, 1.0, abs(x) / (0.5 * aspect)) * 0.18);
    vec3 band = mix(uBg, col, img);
    gl_FragColor = vec4(mix(uBg, band, inside), 1.0);
    #include <colorspace_fragment>
  }
`;

export function initCurveGallery(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-curve-canvas]');
  const imgs = [...root.querySelectorAll<HTMLImageElement>('[data-curve-src] img')];
  const iEl = root.querySelector<HTMLElement>('[data-curve-i]');
  const capEl = root.querySelector<HTMLElement>('[data-curve-cap]');
  const prevB = root.querySelector<HTMLButtonElement>('[data-curve-prev]');
  const nextB = root.querySelector<HTMLButtonElement>('[data-curve-next]');
  if (!canvas || !imgs.length) return;
  const N = imgs.length;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 900px)').matches;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false });
  } catch {
    root.classList.add('is-fallback');
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene();
  const cam = new OrthographicCamera();
  const css = getComputedStyle(root);
  const bg = new Color(css.getPropertyValue('--paper').trim() || '#f7f6f2');

  let need = true;

  // capas: cada imagen recortada (cover) a la misma proporción 3:2
  const TW = small ? 768 : 1152;
  const TH = Math.round(TW / 1.5);
  const data = new Uint8Array(TW * TH * 4 * N);
  const tex = new DataArrayTexture(data, TW, TH, N);
  tex.format = RGBAFormat;
  tex.type = UnsignedByteType;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.colorSpace = SRGBColorSpace;
  const cv = document.createElement('canvas');
  cv.width = TW;
  cv.height = TH;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  const paint = (i: number) => {
    const im = imgs[i];
    const r = Math.max(TW / im.naturalWidth, TH / im.naturalHeight);
    const w = im.naturalWidth * r;
    const h = im.naturalHeight * r;
    ctx.fillStyle = '#e9e8e3';
    ctx.fillRect(0, 0, TW, TH);
    ctx.drawImage(im, (TW - w) / 2, (TH - h) / 2, w, h);
    data.set(ctx.getImageData(0, 0, TW, TH).data, i * TW * TH * 4);
    tex.addLayerUpdate(i);
    tex.needsUpdate = true;
    need = true;
  };
  imgs.forEach((im, i) => {
    im.loading = 'eager';
    if (im.complete && im.naturalWidth) paint(i);
    else im.addEventListener('load', () => paint(i), { once: true });
  });

  const mat = new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTex: { value: tex },
      uN: { value: N },
      uOffset: { value: 0 },
      uRes: { value: new Vector2(1, 1) },
      uH0: { value: 0.3 },
      uBend: { value: 0.55 },
      uGap: { value: 0.012 },
      uImgAR: { value: 1.5 },
      uBg: { value: bg },
      uShade: { value: new Color('#10182b') },
    },
  });
  scene.add(new Mesh(new PlaneGeometry(2, 2), mat));

  let offset = 0;
  let target = 0;
  let vel = 0;
  let dragging = false;
  let shown = -1;
  let stretch = 0;
  let visible = false;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    need = true;
  }).observe(canvas);
  let baseBend = 0.55;
  const slidePx = () => mat.uniforms.uRes.value.y * (mat.uniforms.uH0.value * 2 * 1.5 + mat.uniforms.uGap.value) / renderer.getPixelRatio();

  function resize() {
    const w = canvas!.clientWidth;
    const h = canvas!.clientHeight;
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(mat.uniforms.uRes.value);
    const aspect = w / h;
    // la curva se calcula para que los bordes se abran igual en cualquier proporción
    mat.uniforms.uH0.value = 0.3;
    baseBend = 2.3 / (aspect * aspect); // misma apertura en los bordes sea cual sea el ancho
    mat.uniforms.uBend.value = baseBend;
    need = true;
  }
  const label = () => {
    const i = ((Math.round(offset) % N) + N) % N;
    if (i === shown) return;
    shown = i;
    if (iEl) iEl.textContent = String(i + 1).padStart(2, '0');
    if (capEl) capEl.textContent = imgs[i].alt;
  };

  function frame() {
    if (!dragging) {
      // resorte hacia la imagen elegida
      const d = target - offset;
      offset += reduce ? d : d * 0.12;
      if (Math.abs(d) < 0.0005) offset = target;
    }
    const speed = Math.abs(offset - mat.uniforms.uOffset.value);
    stretch += (Math.min(speed * 6, 0.6) - stretch) * 0.15;
    const bend = baseBend * (1 + stretch);
    if (offset !== mat.uniforms.uOffset.value || Math.abs(bend - mat.uniforms.uBend.value) > 1e-4) {
      mat.uniforms.uOffset.value = offset;
      mat.uniforms.uBend.value = bend;
      need = true;
    }
    if (need && visible) {
      renderer.render(scene, cam);
      need = false;
    }
    label();
    requestAnimationFrame(frame);
  }

  const go = (n: number) => {
    target = Math.round(target) + n;
  };
  prevB?.addEventListener('click', () => go(-1));
  nextB?.addEventListener('click', () => go(1));
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    }
  });

  // arrastre con inercia; al soltar encaja en la imagen más cercana en la dirección del gesto
  let x0 = 0;
  let o0 = 0;
  let lastX = 0;
  let lastT = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    x0 = lastX = e.clientX;
    lastT = performance.now();
    o0 = offset;
    vel = 0;
    root.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    offset = o0 - (e.clientX - x0) / slidePx();
    const now = performance.now();
    vel = (e.clientX - lastX) / Math.max(1, now - lastT);
    lastX = e.clientX;
    lastT = now;
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    root.classList.remove('is-dragging');
    target = Math.round(offset - (vel * 260) / slidePx());
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // si el navegador retira el contexto gráfico (demasiados lienzos abiertos), se muestran
  // las imágenes planas; al recuperarlo, three vuelve a subir la textura y se redibuja
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    root.classList.add('is-fallback');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    root.classList.remove('is-fallback');
    tex.needsUpdate = true;
    need = true;
  });

  new ResizeObserver(resize).observe(canvas);
  resize();
  requestAnimationFrame(frame);
}
