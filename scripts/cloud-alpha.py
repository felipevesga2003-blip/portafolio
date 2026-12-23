"""Nube con color y opacidad separados (RGBA), desde una foto de cielo azul.

Uso:  python scripts/cloud-alpha.py <foto.jpg> <carpeta> <prefijo> [--crop x0 y0 x1 y1] [--min 0.015]

- Opacidad: cuánto se aparta cada píxel del azul del cielo (azulidad relativa al cielo local,
  ajustado con un polinomio suave). Las sombras grises de la nube también son nube: quedan
  opacas. El borde conserva su degradado natural (sin umbral duro).
- Color: la foto «descontaminada» del cielo, F = (I − (1 − a)·S) / a. Conserva luces y sombras.
- Ruido: se quita solo la alta frecuencia en zonas tenues; el resto de cielo vale cero.
- Cada nube se separa; si la foto la corta, el lado cortado se disipa con ruido (nunca recto).
"""
import sys
import os
import numpy as np
import cv2
from PIL import Image


def arg(name, default, cast=float, n=1):
    if name in sys.argv:
        i = sys.argv.index(name)
        v = sys.argv[i + 1 : i + 1 + n]
        return [cast(x) for x in v] if n > 1 else cast(v[0])
    return default


def poly_fit(chan, mask, xx, yy):
    def basis(x, y):
        return np.stack([np.ones_like(x), x, y, x * x, x * y, y * y, x ** 3, x * x * y, x * y * y, y ** 3], -1)
    idx = np.flatnonzero(mask.ravel())
    if len(idx) > 60000:
        idx = np.random.default_rng(1).choice(idx, 60000, replace=False)
    coef, *_ = np.linalg.lstsq(basis(xx.ravel()[idx], yy.ravel()[idx]), chan.ravel()[idx], rcond=None)
    return (basis(xx, yy) @ coef).astype(np.float32)


def main():
    src, outdir, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
    os.makedirs(outdir, exist_ok=True)
    im = Image.open(src).convert('RGB')
    crop = arg('--crop', None, int, 4)
    if crop:
        im = im.crop(tuple(crop))
    im.thumbnail((2600, 2600), Image.LANCZOS)
    I = np.asarray(im, np.float32) / 255
    H, W = I.shape[:2]
    blue = I[..., 2] - np.maximum(I[..., 0], I[..., 1])
    sky = blue > max(0.06, float(np.percentile(blue, 70)) * 0.55)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    xx /= W
    yy /= H
    S = np.dstack([poly_fit(I[..., c], sky, xx, yy) for c in range(3)])
    bS = np.maximum(S[..., 2] - np.maximum(S[..., 0], S[..., 1]), 0.05)

    raw = np.clip(1 - blue / bS, 0, 1)
    # quitar ruido solo en lo tenue (sin tocar el degradado)
    low = cv2.GaussianBlur(raw, (0, 0), 3)
    faint = 1 - np.clip((low - 0.04) / 0.15, 0, 1)
    raw = raw - (raw - low) * faint
    # curva suave: el cielo residual (<0,05) a cero; las sombras (≈0,5–0,8) casi opacas
    t = np.clip((raw - 0.05) / 0.7, 0, 1)
    a = t * t * (3 - 2 * t) * 0.35 + np.sqrt(t) * 0.65
    a = np.clip(a, 0, 1)

    F = (I - (1 - a[..., None]) * S) / np.maximum(a[..., None], 0.12)
    F = np.clip(F, 0, 1)
    # bordes muy finos: el color descontaminado es ruidoso, se lleva hacia el gris de la nube
    lum = (0.2126 * F[..., 0] + 0.7152 * F[..., 1] + 0.0722 * F[..., 2])[..., None]
    w = np.clip((0.3 - a) / 0.3, 0, 1)[..., None]
    F = F * (1 - w) + np.minimum(lum * 1.02, 1) * w

    solid = (a > 0.3).astype(np.uint8)
    k = max(3, int(min(H, W) * 0.012)) | 1
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k * 3, k * 3)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    rs = np.random.default_rng(7)
    saved = 0
    for i in sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA]):
        if stats[i, cv2.CC_STAT_AREA] < arg('--min', 0.015) * H * W:
            continue
        grow = int(min(H, W) * 0.09) | 1
        zone = cv2.dilate((lab == i).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow, grow)))
        zone = cv2.GaussianBlur(zone.astype(np.float32), (0, 0), grow / 2)
        al = a * np.clip(zone * 1.6, 0, 1) ** 2
        ys, xs = np.where(al > 0.01)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        al = al[y0:y1, x0:x1].copy()
        rgb = F[y0:y1, x0:x1]
        h2, w2 = al.shape
        ramp = np.ones_like(al)
        f = int(max(h2, w2) * 0.28)
        lin = np.linspace(0, 1, f)
        if x0 <= 2:
            ramp[:, :f] = np.minimum(ramp[:, :f], lin[None, :])
        if x1 >= W - 2:
            ramp[:, -f:] = np.minimum(ramp[:, -f:], lin[::-1][None, :])
        if y0 <= 2:
            ramp[:f, :] = np.minimum(ramp[:f, :], lin[:, None])
        if y1 >= H - 2:
            ramp[-f:, :] = np.minimum(ramp[-f:, :], lin[::-1][:, None])
        if ramp.min() < 1:
            noise = np.zeros_like(al)
            amp = 1.0
            for o in (6, 12, 24, 48):
                g = rs.random((o, max(2, int(o * w2 / h2)))).astype(np.float32)
                noise += cv2.resize(g, (w2, h2), interpolation=cv2.INTER_CUBIC) * amp
                amp *= 0.5
            noise = (noise - noise.min()) / max(1e-6, noise.max() - noise.min())
            dens = cv2.GaussianBlur(al, (0, 0), max(2, f / 40))
            T = (1 - ramp) * 1.3 + (noise - 0.5) * 1.1 * (1 - ramp)
            x = np.clip((dens - T + 0.1) / 0.25, 0, 1)
            al = al * x * x * (3 - 2 * x) * np.clip(ramp * 10, 0, 1)
        pad = 8
        rgba = np.dstack([rgb, al])
        rgba = np.pad(rgba, ((pad, pad), (pad, pad), (0, 0)))
        # color donde no hay nube: el de la nube más cercana (evita halos al filtrar)
        dil = cv2.dilate(rgba[..., :3], np.ones((9, 9), np.uint8))
        m = (rgba[..., 3] < 0.02)[..., None]
        rgba[..., :3] = np.where(m, dil, rgba[..., :3])
        dither = rs.random(rgba.shape).astype(np.float32)
        out = Image.fromarray(np.clip(rgba * 255 + dither, 0, 255).astype(np.uint8), 'RGBA')
        out.thumbnail((1400, 1400), Image.LANCZOS)
        name = f'{prefix}-{saved + 1}.webp'
        out.save(os.path.join(outdir, name), quality=92, alpha_quality=100, method=6)
        print(name, out.size)
        saved += 1


if __name__ == '__main__':
    main()
