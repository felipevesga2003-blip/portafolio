"""Recorta nubes reales de una foto de cielo azul (color-difference keying + descontaminación).

Uso:
  python scripts/cloud-key.py <entrada.jpg> <salida.webp> [--crop x0 y0 x1 y1] [--max 2400]
         [--lo 0.10] [--hi 0.62] [--preview <preview.jpg>]

- La «azulidad» b = B - max(R, G) separa cielo (b alto) de nube (b ≈ 0).
- El color del cielo detrás de cada nube se estima por convolución normalizada de los píxeles
  que son cielo seguro (relleno a varias escalas).
- alpha = 1 - b / b_cielo, con curva suave (lo, hi) para que las sombras internas de la nube
  sigan opacas (si no, la nube se vería transparente en sus zonas grises).
- El color de la nube se descontamina: F = (I - (1 - a) * S) / a, para que el borde no arrastre
  el azul del cielo original.
"""
import sys
import numpy as np
from PIL import Image


def arg(name, default, cast=float, n=1):
    if name in sys.argv:
        i = sys.argv.index(name)
        vals = sys.argv[i + 1 : i + 1 + n]
        return [cast(v) for v in vals] if n > 1 else cast(vals[0])
    return default


def blur(a, sigma):
    """Desenfoque gaussiano (OpenCV) sobre float32, por canal."""
    import cv2
    k = int(sigma * 3) * 2 + 1
    return cv2.GaussianBlur(a.astype(np.float32), (k, k), sigma, borderType=cv2.BORDER_REFLECT)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert('RGB')
    crop = arg('--crop', None, int, 4)
    if crop:
        im = im.crop(tuple(crop))
    mx = int(arg('--max', 2400))
    if max(im.size) > mx:
        im.thumbnail((mx, mx), Image.LANCZOS)
    I = np.asarray(im, dtype=np.float32) / 255.0
    R, G, B = I[..., 0], I[..., 1], I[..., 2]
    b = B - np.maximum(R, G)

    # cielo seguro: azulidad alta (umbral por percentiles de la propia foto)
    t = max(0.06, float(np.percentile(b, 70)) * 0.55)
    sky = (b > t).astype(np.float32)

    # color del cielo por convolución normalizada a varias escalas
    S = np.zeros_like(I)
    W = np.zeros(I.shape[:2], dtype=np.float32)
    h = max(I.shape[:2])
    for sigma in (h / 80, h / 30, h / 10, h / 4):
        num = blur(I * sky[..., None], sigma)
        den = blur(sky, sigma)
        ok = (den > 0.02) & (W == 0)
        S[ok] = num[ok] / den[ok, None]
        W[ok] = 1
    if (W == 0).any():
        S[W == 0] = (I * sky[..., None]).sum((0, 1)) / max(sky.sum(), 1)

    bS = np.maximum(S[..., 2] - np.maximum(S[..., 0], S[..., 1]), 0.04)
    raw = 1.0 - np.clip(b / bS, 0.0, 1.0)
    lo, hi = arg('--lo', 0.10), arg('--hi', 0.62)
    x = np.clip((raw - lo) / (hi - lo), 0.0, 1.0)
    a = x * x * (3 - 2 * x)
    a[sky > 0] = np.minimum(a[sky > 0], raw[sky > 0])  # el cielo seguro nunca gana opacidad

    F = (I - (1.0 - a[..., None]) * S) / np.maximum(a[..., None], 0.08)
    F = np.clip(F, 0.0, 1.0)
    # en bordes muy finos el color descontaminado se vuelve ruidoso: mezclar hacia la luminancia
    lum = (0.2126 * F[..., 0] + 0.7152 * F[..., 1] + 0.0722 * F[..., 2])[..., None]
    edge = np.clip((0.25 - a) / 0.25, 0, 1)[..., None]
    F = F * (1 - edge) + lum * edge

    rgba = np.dstack([F, a])
    out = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA')
    bbox = out.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    if bbox:
        pad = 4
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(out.width, bbox[2] + pad), min(out.height, bbox[3] + pad))
        out = out.crop(bbox)
    out.save(dst, quality=86, method=6) if dst.endswith('.webp') else out.save(dst)
    print(f'{dst} {out.size} umbral {t:.3f}')

    pv = arg('--preview', None, str)
    if pv:
        w = 900
        th = out.copy()
        th.thumbnail((w, w))
        tiles = []
        for col in ('#1F4FA8', '#FFC98A', '#111111'):
            bg = Image.new('RGBA', th.size, col)
            bg.alpha_composite(th)
            tiles.append(bg.convert('RGB'))
        sheet = Image.new('RGB', (th.width * 3 + 20, th.height), 'white')
        for k, tl in enumerate(tiles):
            sheet.paste(tl, (k * (th.width + 10), 0))
        sheet.save(pv, quality=86)


if __name__ == '__main__':
    main()
