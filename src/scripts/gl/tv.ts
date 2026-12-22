import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/** Televisor CRT en 3D (modelado por código a partir del televisor del Figma).
 *  Al hacer scroll gira al frente y la cámara entra a la pantalla; al final la
 *  pantalla ocupa todo y da paso a la guía de canales. */

const SCREEN_W = 1.2;
const SCREEN_H = 0.86;
const SCREEN_Y = 0.07;
const FRONT_Z = 0.25;

const screenFrag = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uTime;
uniform float uStatic;
uniform float uHover;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 uv = vUv;
  vec2 c = uv * 2.0 - 1.0;
  uv = (c * (1.0 + 0.045 * dot(c, c))) * 0.5 + 0.5;
  float tk = floor(uTime * 14.0);
  uv.x += (step(0.975, hash(vec2(tk, 7.0))) + uHover * 0.35) * (hash(vec2(floor(uv.y * 50.0), tk)) - 0.5) * 0.015;
  float ca = 0.0016 + uHover * 0.002;
  vec3 col = vec3(texture2D(uTex, uv + vec2(ca, 0.0)).r, texture2D(uTex, uv).g, texture2D(uTex, uv - vec2(ca, 0.0)).b);
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; glow += texture2D(uTex, uv + vec2(cos(a), sin(a)) * 0.018).rgb; }
  col += glow / 8.0 * 0.8;
  col += vec3(0.012, 0.022, 0.014);
  col *= 0.8 + 0.2 * step(0.5, fract(vUv.y * 260.0));
  col *= 0.96 + 0.04 * hash(vec2(tk, 1.0));
  float n = hash(floor(gl_FragCoord.xy / 2.0) + fract(uTime) * 61.0);
  col += (n - 0.5) * 0.06;
  col = mix(col, vec3(n) * vec3(0.8, 1.0, 0.85), uStatic);
  vec2 e = abs(c);
  col *= smoothstep(1.08, 0.7, max(e.x * 0.96, e.y));
  // reflejo del vidrio
  float sheen = smoothstep(0.45, 0.0, abs(vUv.x * 0.7 + vUv.y - 1.25)) * 0.05;
  col += sheen;
  gl_FragColor = vec4(col, 1.0);
}`;

const screenVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

function roundedRect(w: number, h: number, r: number, path: THREE.Path | THREE.Shape) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

async function screenTexture(labels: string[]) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round(1024 * (SCREEN_H / SCREEN_W));
  const ctx = c.getContext('2d')!;
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue('--f-display').trim();
  const text = root.getPropertyValue('--f-text').trim();
  try {
    await Promise.all([document.fonts.load(`150px ${display}`, 'CONTENIDO'), document.fonts.load(`italic 800 40px ${text}`)]);
  } catch {}
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2ac05b';
  ctx.shadowColor = 'rgba(53,227,116,.6)';
  ctx.shadowBlur = 18;
  let fs = 150;
  ctx.font = `${fs}px ${display}`;
  const tw = ctx.measureText('CONTENIDO').width;
  fs *= Math.min(1, (c.width * 0.8) / tw);
  ctx.font = `${fs}px ${display}`;
  ctx.fillText('CONTENIDO', c.width / 2, c.height * 0.44);
  ctx.font = `italic 800 ${fs * 0.3}px ${text}`;
  const xs = [0.27, 0.5, 0.73];
  labels.forEach((l, i) => ctx.fillText(l, c.width * xs[i], c.height * 0.64));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function buildTV(screenMat: THREE.ShaderMaterial) {
  const tv = new THREE.Group();
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.58, clearcoat: 0.3, clearcoatRoughness: 0.45 });
  const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0x0f0f0f, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.9 });

  const front = new THREE.Mesh(new RoundedBoxGeometry(1.6, 1.28, 0.5, 6, 0.08), plastic);
  tv.add(front);

  const back = new THREE.Mesh(new RoundedBoxGeometry(1.24, 1.0, 0.72, 6, 0.16), plastic);
  back.position.set(0, 0.04, -0.52);
  back.scale.set(1, 1, 1);
  tv.add(back);

  // marco de la pantalla (con hueco) y chaflán interior
  const outer = roundedRect(1.48, 1.06, 0.1, new THREE.Shape());
  outer.holes.push(roundedRect(SCREEN_W + 0.04, SCREEN_H + 0.04, 0.07, new THREE.Path()));
  const bezel = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outer, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 10 }),
    bezelMat,
  );
  bezel.position.set(0, SCREEN_Y, FRONT_Z - 0.005);
  tv.add(bezel);

  const well = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W + 0.06, SCREEN_H + 0.06), dark);
  well.position.set(0, SCREEN_Y, FRONT_Z + 0.002);
  tv.add(well);

  // pantalla abombada
  const sg = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H, 40, 30);
  const pos = sg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (SCREEN_W / 2);
    const y = pos.getY(i) / (SCREEN_H / 2);
    pos.setZ(i, 0.035 * (1 - 0.55 * x * x) * (1 - 0.55 * y * y));
  }
  sg.computeVertexNormals();
  const screen = new THREE.Mesh(sg, screenMat);
  screen.position.set(0, SCREEN_Y, FRONT_Z + 0.02);
  tv.add(screen);

  // barbilla: ranura, botones y LED
  const groove = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.018, 0.02), dark);
  groove.position.set(0, -0.53, FRONT_Z + 0.005);
  tv.add(groove);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.03, 0.03, 2, 0.008), bezelMat);
    b.position.set(-0.25 + i * 0.09, -0.585, FRONT_Z + 0.01);
    tv.add(b);
  }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 12), new THREE.MeshBasicMaterial({ color: 0x35e374 }));
  led.position.set(0.36, -0.585, FRONT_Z + 0.012);
  tv.add(led);
  const ledGlow = new THREE.PointLight(0x35e374, 0.15, 0.4);
  ledGlow.position.copy(led.position).add(new THREE.Vector3(0, 0, 0.05));
  tv.add(ledGlow);

  // patas
  [-0.5, 0.5].forEach((x) => {
    const f = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.05, 0.5, 2, 0.02), dark);
    f.position.set(x, -0.66, -0.12);
    tv.add(f);
  });
  return { tv, screen };
}

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

export async function mountTV(section: HTMLElement, signal: AbortSignal): Promise<(() => void) | null> {
  const host = section.querySelector<HTMLElement>('.tv__stage');
  const band = section.querySelector<HTMLElement>('.tv__band--3d');
  if (!host || !band) return null;

  const canvas = document.createElement('canvas');
  canvas.className = 'tv__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  host.append(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-2.5, 3, 3);
  scene.add(key);
  const green = new THREE.PointLight(0x27b355, 6, 4, 1.6);
  green.position.set(0, -1.2, 1.2);
  scene.add(green);
  const rim = new THREE.DirectionalLight(0x9fffc0, 0.5);
  rim.position.set(2.5, 1, -2);
  scene.add(rim);

  const labels = (section.dataset.labels ?? 'branding|UX/UI|3D').split('|');
  const tex = await screenTexture(labels);
  if (signal.aborted) {
    renderer.dispose();
    return null;
  }
  const screenMat = new THREE.ShaderMaterial({
    vertexShader: screenVert,
    fragmentShader: screenFrag,
    uniforms: { uTex: { value: tex }, uTime: { value: 0 }, uStatic: { value: 0 }, uHover: { value: 0 } },
    toneMapped: false,
  });
  const { tv, screen } = buildTV(screenMat);
  scene.add(tv);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
  const target = new THREE.Vector3(0, SCREEN_Y, FRONT_Z + 0.05);
  let baseDist = 5;

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitW = 1.6 / ((w < 700 ? 0.9 : 0.62) * 2 * tanH * camera.aspect);
    const fitH = 1.4 / (0.78 * 2 * tanH);
    baseDist = Math.max(fitW, fitH);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  section.classList.add('is-3d');

  // progreso: entrada (rotar al frente) + zambullida en la pantalla
  const st = { p: 0 };
  const enter = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'top top',
    scrub: true,
    onUpdate: (s) => (st.p = s.progress * 0.38),
  });
  const pin = ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: () => `+=${innerHeight * 1.7}`,
    pin: host,
    pinSpacing: true,
    scrub: true,
    onUpdate: (s) => (st.p = 0.38 + s.progress * 0.62),
  });

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  section.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  }, { signal });

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hover = 0;
  let hoverT = 0;
  const pick = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(screen).length > 0;
  };
  canvas.addEventListener('pointermove', (e) => {
    hoverT = pick(e) && st.p < 0.5 ? 1 : 0;
    canvas.style.cursor = hoverT ? 'pointer' : '';
  }, { signal });
  canvas.addEventListener('click', (e) => {
    if (pick(e)) section.dispatchEvent(new CustomEvent('tv:enter', { bubbles: true }));
  }, { signal });

  let visible = true;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting), { rootMargin: '200px' });
  io.observe(host);

  const v = new THREE.Vector3();
  const project = (y: number) => {
    v.set(0, y, FRONT_Z).applyMatrix4(tv.matrixWorld).project(camera);
    return ((1 - v.y) / 2) * host.clientHeight;
  };
  const t0 = performance.now();
  const tick = () => {
    if (!visible || document.hidden) return;
    const p = st.p;
    const a = smooth(p / 0.38);
    const dive = smooth((p - 0.46) / 0.54);
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    const calm = 1 - dive;

    tv.rotation.y = THREE.MathUtils.lerp(-0.55, 0, a) + pointer.x * 0.12 * calm;
    tv.rotation.x = THREE.MathUtils.lerp(0.18, 0, a) + pointer.y * 0.06 * calm;
    tv.position.y = THREE.MathUtils.lerp(-0.35, 0, a);

    const near = FRONT_Z + 0.33;
    camera.position.set(0, THREE.MathUtils.lerp(0.05, SCREEN_Y, dive), THREE.MathUtils.lerp(baseDist, near, Math.pow(dive, 1.35)));
    camera.lookAt(target.x, THREE.MathUtils.lerp(0, SCREEN_Y, dive), target.z);

    hover += (hoverT - hover) * 0.12;
    screenMat.uniforms.uTime.value = (performance.now() - t0) / 1000;
    screenMat.uniforms.uHover.value = hover;
    screenMat.uniforms.uStatic.value = smooth((dive - 0.72) / 0.28) * 0.85;
    host.style.setProperty('--fade', String(smooth((p - 0.9) / 0.08)));

    tv.updateMatrixWorld();
    const top = project(-0.1);
    const bottom = project(-0.66) + 18;
    band.style.transform = `translateY(${top}px)`;
    band.style.height = `${Math.max(0, bottom - top)}px`;

    renderer.render(scene, camera);
  };
  gsap.ticker.add(tick);

  return () => {
    gsap.ticker.remove(tick);
    enter.kill();
    pin.kill(true);
    io.disconnect();
    ro.disconnect();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
    tex.dispose();
    pmrem.dispose();
    renderer.dispose();
    canvas.remove();
    section.classList.remove('is-3d');
  };
}
