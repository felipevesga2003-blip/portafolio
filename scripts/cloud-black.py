"""Nube sobre fondo negro (para mezclar en modo Trama/Screen) + mapa de grosor, desde una foto
de cielo azul. Es la técnica de los packs de «nubes sobre negro»: en el canal rojo el cielo azul
es oscuro y la nube es clara; se resta el cielo estimado localmente y queda la nube con su
degradado fotográfico, sin recorte.

Uso:  python scripts/cloud-black.py <foto.jpg> <carpeta> <prefijo> [--crop x0 y0 x1 y1] [--min 0.02]

Salida por nube (webp RGB):
  R = brillo de la nube (lo que se suma en Trama)
  G = grosor / profundidad (brillo muy suavizado): de aquí salen las normales en el shader
  B = densidad suavizada media (translucidez para la luz de contraluz)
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


def main():
    src, outdir, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
    os.makedirs(outdir, exist_ok=True)
    im = Image.open(src).convert('RGB')
    crop = arg('--crop', None, int, 4)
    if crop:
        im = im.crop(tuple(crop))
    im.thumbnail((2600, 2600), Image.LANCZOS)
    I = np.asarray(im, np.float32) / 255
    R, G, B = I[..., 0], I[..., 1], I[..., 2]
    blue = B - np.maximum(R, G)
    sky = (blue > max(0.06, np.percentile(blue, 70) * 0.55)).astype(np.float32)
    # rojo del cielo: el degradado de un cielo es suave, así que se ajusta un polinomio cúbico
    # en x, y sobre los píxeles de cielo seguro (sin escalones dentro de las nubes grandes)
    Hh, Ww = R.shape
    yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
    xx /= Ww
    yy /= Hh
    def basis(x, y):
        return np.stack([np.ones_like(x), x, y, x * x, x * y, y * y, x ** 3, x * x * y, x * y * y, y ** 3], -1)
    idx = np.flatnonzero(sky.ravel())
    if len(idx) > 60000:
        idx = np.random.default_rng(1).choice(idx, 60000, replace=False)
    A = basis(xx.ravel()[idx], yy.ravel()[idx])
    coef, *_ = np.linalg.lstsq(A, R.ravel()[idx], rcond=None)
    Rs = (basis(xx, yy) @ coef).astype(np.float32)
    # nube = cuánto se aclara el rojo sobre el cielo, normalizado
    c = np.clip((R - Rs) / np.maximum(1 - Rs, 0.15), 0, 1)
    # quitar el grano sin tocar el degradado: en las zonas tenues se elimina solo la parte de
    # alta frecuencia (ruido del sensor y de la compresión); la transición suave queda intacta
    low = cv2.GaussianBlur(c, (0, 0), 3)
    faint = 1 - np.clip((low - 0.03) / 0.12, 0, 1)
    c = c - (c - low) * faint
    # pie suave: el halo casi negro (resto del cielo) se apaga gradualmente; por encima de
    # ~0,06 la nube queda exactamente igual (jirones y degradado intactos)
    knee = np.clip((c - 0.03) / 0.08, 0, 1)  # el resto de cielo (<0,03) vale cero exacto
    c = c * knee * knee * (3 - 2 * knee)

    H, Wd = c.shape
    solid = (c > 0.18).astype(np.uint8)
    k = max(3, int(min(H, Wd) * 0.012)) | 1
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k * 3, k * 3)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    rs = np.random.default_rng(7)
    saved = 0
    for i in sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA]):
        if stats[i, cv2.CC_STAT_AREA] < arg('--min', 0.02) * H * Wd:
            continue
        grow = int(min(H, Wd) * 0.09) | 1
        zone = cv2.dilate((lab == i).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow, grow)))
        zone = cv2.GaussianBlur(zone.astype(np.float32), (0, 0), grow / 2)
        v = c * np.clip(zone * 1.6, 0, 1) ** 2
        ys, xs = np.where(v > 0.01)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        v = v[y0:y1, x0:x1].copy()
        h2, w2 = v.shape
        # lados que tocan el borde de la foto: la nube se disipa por densidad, con ruido
        ramp = np.ones_like(v)
        f = int(max(h2, w2) * 0.28)
        lin = np.linspace(0, 1, f)
        if x0 <= 2:
            ramp[:, :f] = np.minimum(ramp[:, :f], lin[None, :])
        if x1 >= Wd - 2:
            ramp[:, -f:] = np.minimum(ramp[:, -f:], lin[::-1][None, :])
        if y0 <= 2:
            ramp[:f, :] = np.minimum(ramp[:f, :], lin[:, None])
        if y1 >= H - 2:
            ramp[-f:, :] = np.minimum(ramp[-f:, :], lin[::-1][:, None])
        if ramp.min() < 1:
            noise = np.zeros_like(v)
            amp = 1.0
            for o in (6, 12, 24, 48):
                g = rs.random((o, max(2, int(o * w2 / h2)))).astype(np.float32)
                noise += cv2.resize(g, (w2, h2), interpolation=cv2.INTER_CUBIC) * amp
                amp *= 0.5
            noise = (noise - noise.min()) / max(1e-6, noise.max() - noise.min())
            dens = cv2.GaussianBlur(v, (0, 0), max(2, f / 40))
            T = (1 - ramp) * 1.3 + (noise - 0.5) * 1.1 * (1 - ramp)
            x = np.clip((dens - T + 0.1) / 0.25, 0, 1)
            v = v * x * x * (3 - 2 * x) * np.clip(ramp * 10, 0, 1)
        # mapas: grosor (profundidad) y densidad media para la translucidez
        depth = cv2.GaussianBlur(v, (0, 0), max(h2, w2) / 40)
        depth = depth / max(depth.max(), 1e-6)
        thick = cv2.GaussianBlur(v, (0, 0), max(h2, w2) / 120)
        thick = thick / max(thick.max(), 1e-6)
        # los mapas solo existen donde hay nube: si se extienden al negro, la compresión WebP
        # (que mezcla canales) los filtra al brillo y dibuja anillos alrededor de la nube
        inside = cv2.GaussianBlur((v > 0.004).astype(np.float32), (0, 0), 2)
        depth *= inside
        thick *= inside
        rgb = np.dstack([v, depth, thick])
        pad = 6
        rgb = np.pad(rgb, ((pad, pad), (pad, pad), (0, 0)))
        # dithering al cuantizar a 8 bits: sin escalones (líneas concéntricas) en lo tenue
        dither = rs.random(rgb.shape).astype(np.float32)
        out = Image.fromarray(np.clip(rgb * 255 + dither, 0, 255).astype(np.uint8), 'RGB')
        out.thumbnail((1600, 1600), Image.LANCZOS)
        name = f'{prefix}-{saved + 1}.webp'
        out.save(os.path.join(outdir, name), quality=96, method=6)
        edges = ''.join(t for t, b in zip('LRTB', (x0 <= 2, x1 >= Wd - 2, y0 <= 2, y1 >= H - 2)) if b)
        print(name, out.size, edges or '-')
        saved += 1


if __name__ == '__main__':
    main()
