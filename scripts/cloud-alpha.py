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
    mx = int(arg('--max', 2600))
    im.thumbnail((mx, mx), Image.LANCZOS)
    I = np.asarray(im, np.float32) / 255
    # quitar los bloques JPEG de la foto: el filtro bilateral alisa escalones pequeños de color
    # y respeta los bordes reales de la nube
    I = cv2.bilateralFilter(I, 9, 0.04, 4)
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
    # el borde fino toma luz (blanco cálido), nunca un gris de sombra
    F = F * (1 - w) + np.maximum(np.minimum(lum * 1.05, 1), 0.93) * w

    solid = (cv2.GaussianBlur(a, (0, 0), 2) > 0.5).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    rs = np.random.default_rng(7)
    catalog = []
    saved = 0
    edge_zone = (a > 0.1).astype(np.uint8)
    for i in sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA]):
        x, y, w, h, area = stats[i]
        if area < arg('--min', 0.0015) * H * W or area < 1500:
            continue
        comp = (lab == i).astype(np.uint8)
        # margen proporcional al tamaño de la nube: conserva sus jirones, no a las vecinas
        size = np.sqrt(area)
        grow = int(size * 0.18) | 1
        zone = cv2.dilate(comp, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow, grow)))
        # la nube (con su halo tenue) no puede tocar el borde de la foto: se descarta entera
        reach = zone * edge_zone
        ys, xs = np.where(reach > 0)
        if xs.min() <= 3 or ys.min() <= 3 or xs.max() >= W - 4 or ys.max() >= H - 4:
            continue
        soft = cv2.GaussianBlur(zone.astype(np.float32), (0, 0), grow / 3)
        al = a * np.clip(soft * 1.5, 0, 1)
        # micronubes: fragmentos sueltos que no pertenecen a la nube principal
        frag = (al > 0.12).astype(np.uint8)
        nf, lf, sf, _ = cv2.connectedComponentsWithStats(frag, 8)
        keep = np.zeros_like(frag)
        main = max(range(1, nf), key=lambda j: sf[j, cv2.CC_STAT_AREA]) if nf > 1 else 0
        for j in range(1, nf):
            if j == main or sf[j, cv2.CC_STAT_AREA] > 0.25 * sf[main, cv2.CC_STAT_AREA]:
                keep |= (lf == j).astype(np.uint8)
        keep = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(size * 0.06) | 1,) * 2))
        al *= cv2.GaussianBlur(keep.astype(np.float32), (0, 0), max(2, size * 0.02))
        ys, xs = np.where(al > 0.01)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        al = al[y0:y1, x0:x1].copy()
        rgb = F[y0:y1, x0:x1].copy()
        # complejidad del contorno (1 = círculo); el tamaño real en la foto
        m = (cv2.GaussianBlur(al, (0, 0), 2) > 0.5).astype(np.uint8)
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        per = sum(cv2.arcLength(c, True) for c in cs)
        ar = max(1.0, float(m.sum()))
        cx = per * per / (4 * np.pi * ar)
        # los bloques JPEG de la foto de origen se amplifican en lo tenue: ahí la opacidad se
        # suaviza (el cuerpo de la nube conserva su detalle)
        # el suavizado solo puede quitar opacidad (min): nunca expande la nube hacia afuera,
        # que era lo que formaba un resplandor blanco alrededor
        al_s = cv2.GaussianBlur(al, (0, 0), 4)
        wa = np.clip((al - 0.25) / 0.45, 0, 1)
        al = al * wa + np.minimum(al, al_s) * (1 - wa)
        # color liso donde la nube es casi transparente (no aporta detalle): así la compresión
        # no tiene variaciones que convertir en cuadros
        smooth_rgb = cv2.GaussianBlur(rgb, (0, 0), 6)
        wsm = np.clip((al - 0.15) / 0.45, 0, 1)[..., None]
        rgb = rgb * wsm + smooth_rgb * (1 - wsm)
        if '--crisp' in sys.argv:
            # realce suave de la forma en el borde (bultos más definidos, sin borde duro)
            blur = cv2.GaussianBlur(al, (0, 0), 2.5)
            edge = np.clip(al * (1 - al) * 4, 0, 1)
            al = np.clip(al + (al - blur) * 0.9 * edge, 0, 1)
        pad = 10
        rgba = np.pad(np.dstack([rgb, al]), ((pad, pad), (pad, pad), (0, 0)))
        dil = cv2.dilate(rgba[..., :3], np.ones((9, 9), np.uint8))
        mm = (rgba[..., 3] < 0.02)[..., None]
        rgba[..., :3] = np.where(mm, dil, rgba[..., :3])
        dither = rs.random(rgba.shape).astype(np.float32)
        out = Image.fromarray(np.clip(rgba * 255 + dither, 0, 255).astype(np.uint8), 'RGBA')
        out.thumbnail((int(arg('--out', 1200)),) * 2, Image.LANCZOS)
        name = f'{prefix}-{saved + 1}'
        out.save(os.path.join(outdir, name + '.webp'), quality=97, alpha_quality=100, method=6)
        catalog.append({'name': name, 'w': out.width, 'h': out.height, 'size': round(float(size), 1), 'complexity': round(float(cx), 2)})
        saved += 1
    cat_path = os.path.join(outdir, 'catalog.json')
    import json
    allc = json.load(open(cat_path)) if os.path.exists(cat_path) else []
    allc = [c for c in allc if not c['name'].startswith(prefix + '-')] + catalog
    json.dump(allc, open(cat_path, 'w'), indent=1)
    print(prefix, len(catalog), 'nubes')


if __name__ == '__main__':
    main()
