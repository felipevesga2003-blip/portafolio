"""Separa un recorte de nubes (RGBA) en nubes sueltas, listas para usarse como capas.

Uso:
  python scripts/cloud-split.py <recorte.webp> <carpeta_salida> <prefijo> [--min 0.012] [--max 1800]

- Componentes conexos sobre alpha > 0,4 (con cierre morfológico para no partir una nube en trozos).
- Cada nube conserva el alpha suave original dentro de su zona dilatada.
- Si la nube toca el borde de la foto, ese borde se desvanece (si no, se vería un corte recto).
"""
import sys
import os
import numpy as np
import cv2
from PIL import Image


def arg(name, default, cast=float):
    return cast(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


def main():
    src, outdir, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
    min_area = arg('--min', 0.012)
    mx = int(arg('--max', 1800))
    os.makedirs(outdir, exist_ok=True)
    im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255
    a = im[..., 3]
    H, W = a.shape
    k = max(3, int(min(H, W) * 0.012)) | 1
    solid = (a > 0.4).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k * 3, k * 3)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    order = sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA])
    saved = 0
    for i in order:
        x, y, w, h, area = stats[i]
        if area < min_area * H * W:
            continue
        zone = (lab == i).astype(np.uint8)
        grow = int(min(H, W) * 0.03) | 1
        zone = cv2.dilate(zone, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow, grow)))
        zone = cv2.GaussianBlur(zone.astype(np.float32), (grow | 1, grow | 1), 0)
        alpha = a * np.clip(zone * 1.4, 0, 1)
        ys, xs = np.where(alpha > 0.02)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        rgb = im[y0:y1, x0:x1, :3]
        al = alpha[y0:y1, x0:x1].copy()
        h2, w2 = al.shape
        # desvanecer los lados que tocan el borde de la foto: la nube se disipa siguiendo su
        # densidad (las partes finas desaparecen antes), nunca con un corte recto difuso
        ramp = np.ones_like(al)
        f = int(max(h2, w2) * 0.26)
        lin = np.linspace(0, 1, f)
        if x0 <= 2:
            ramp[:, :f] = np.minimum(ramp[:, :f], lin[None, :])
        if x1 >= W - 2:
            ramp[:, -f:] = np.minimum(ramp[:, -f:], lin[::-1][None, :])
        if y0 <= 2:
            ramp[:f, :] = np.minimum(ramp[:f, :], lin[:, None])
        if y1 >= H - 2:
            ramp[-f:, :] = np.minimum(ramp[-f:, :], lin[::-1][:, None])
        dens = cv2.GaussianBlur(al, (0, 0), max(2, f / 40))
        # umbral que sube hacia el corte, roto con ruido fractal: el borde queda
        # con forma de nube (bultos y jirones), nunca recto
        rs = np.random.default_rng(len(name_seed := prefix) + i)
        noise = np.zeros_like(al)
        amp = 1.0
        for octave in (8, 16, 32, 64):
            g = rs.random((octave, max(2, int(octave * w2 / h2)))).astype(np.float32)
            noise += cv2.resize(g, (w2, h2), interpolation=cv2.INTER_CUBIC) * amp
            amp *= 0.5
        noise = (noise - noise.min()) / max(1e-6, noise.max() - noise.min())
        T = (1 - ramp) * 1.35 + (noise - 0.5) * 1.1 * (1 - ramp)
        x = np.clip((dens - T + 0.1) / 0.2, 0, 1)
        keep = x * x * (3 - 2 * x)
        al = al * keep * np.clip(ramp * 12, 0, 1)
        out = Image.fromarray((np.dstack([rgb, al]) * 255 + 0.5).astype(np.uint8), 'RGBA')
        if max(out.size) > mx:
            out.thumbnail((mx, mx), Image.LANCZOS)
        name = f'{prefix}-{saved + 1}.webp'
        out.save(os.path.join(outdir, name), quality=84, method=6)
        edges = ''.join(c for c, t in zip('LRTB', (x0 <= 2, x1 >= W - 2, y0 <= 2, y1 >= H - 2)) if t)
        print(name, out.size, f'{area / (H * W):.3f}', edges or '-')
        saved += 1


if __name__ == '__main__':
    main()
