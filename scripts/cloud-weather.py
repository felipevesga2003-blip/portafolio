"""Mapa de clima para @takram/three-clouds: decide dónde hay nube, cuánto mide y en qué capa.

Uso:  python scripts/cloud-weather.py <salida.png> [--size 1024] [--tile-km 30] [--seed 3]

Canales (uno por capa de nubes):
  R  cúmulos bajos y medianos        (muchos, separados ~2,4 km)
  G  torres de cúmulo, más grandes   (pocas, separadas ~5 km)
  B  nubes medias sueltas            (muy pocas, separadas ~7 km)
Cada nube es un racimo de lóbulos gaussianos (cúpula principal + lóbulos) deformado por ruido
de baja frecuencia, para que ninguna sea un círculo. El reparto es Poisson con separación por
capa y exclusión entre capas: nubes bien distribuidas, nunca un manto continuo.
La textura es periódica (se repite sin costuras).
"""
import sys
import numpy as np
from PIL import Image


def arg(name, default, cast=float):
    return cast(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


def tile_noise(rs, n, octaves=(4, 8, 16)):
    """Ruido suave periódico (suma de senos con fases aleatorias)."""
    y, x = np.mgrid[0:n, 0:n] / n
    out = np.zeros((n, n), np.float32)
    amp = 1.0
    for f in octaves:
        for _ in range(3):
            kx, ky = rs.integers(-f, f + 1, 2)
            if kx == 0 and ky == 0:
                continue
            out += amp * np.sin(2 * np.pi * (kx * x + ky * y) + rs.random() * 6.283)
        amp *= 0.5
    out -= out.min()
    return out / max(out.max(), 1e-6)


def main():
    dst = sys.argv[1]
    N = int(arg('--size', 1024))
    tile_km = arg('--tile-km', 30.0)
    rs = np.random.default_rng(int(arg('--seed', 3)))
    px_per_km = N / tile_km

    # (canal, separación mínima km, radio de la cúpula km [min, max], nº de lóbulos, alargamiento)
    layers = [
        (2, 9.0, (0.9, 1.6), (2, 4), 1.9),  # B medias, planas y alargadas
        (1, 6.2, (0.9, 2.2), (3, 6), 1.35),  # G torres y cúmulos grandes
        (0, 3.2, (0.45, 1.3), (2, 5), 1.5),  # R bajas
    ]
    img = np.zeros((N, N, 4), np.float32)
    centers: list[tuple[float, float, float]] = []  # (x, y, radio de exclusión px)

    def free(x, y, r):
        for cx, cy, cr in centers:
            dx = min(abs(x - cx), N - abs(x - cx))
            dy = min(abs(y - cy), N - abs(y - cy))
            if dx * dx + dy * dy < (r + cr) ** 2 * 0.55:
                return False
        return True

    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    for ch, sep_km, (rmin, rmax), (lmin, lmax), stretch in layers:
        sep = sep_km * px_per_km
        tries = 0
        placed = 0
        target = int((tile_km / sep_km) ** 2 * 0.9)
        while placed < target and tries < target * 60:
            tries += 1
            x, y = rs.random() * N, rs.random() * N
            r = (rmin + rs.random() * (rmax - rmin)) * px_per_km
            if ch == 1 and rs.random() < 0.3:
                r *= 1.6  # de vez en cuando, un cúmulo grande
            if not free(x, y, max(r * 1.3, sep / 2)):
                continue
            centers.append((x, y, max(r * 1.3, sep / 2)))
            placed += 1
            ang = rs.random() * np.pi
            ca, sa = np.cos(ang), np.sin(ang)
            nl = rs.integers(lmin, lmax + 1)
            peak = 0.72 + rs.random() * 0.28  # cada nube con su propio desarrollo
            lobes = [(0.0, 0.0, 1.0, peak)]
            for _ in range(nl):
                d = r * (0.45 + rs.random() * 0.6)
                t = rs.random() * 6.283
                lobes.append((np.cos(t) * d * stretch, np.sin(t) * d, 0.5 + rs.random() * 0.45, peak * (0.7 + rs.random() * 0.3)))
            acc = np.zeros((N, N), np.float32)
            for lx, ly, ls, lw in lobes:
                # posición del lóbulo rotada, con envoltura periódica
                px = x + lx * ca - ly * sa
                py = y + lx * sa + ly * ca
                dx = (xx - px + N / 2) % N - N / 2
                dy = (yy - py + N / 2) % N - N / 2
                u = (dx * ca + dy * sa) / stretch
                v = -dx * sa + dy * ca
                rr = r * ls
                # meseta con borde suave (no campana): la nube conserva su planta al subir
                d = np.sqrt(u * u + v * v) / rr
                t = np.clip((1.08 - d) / 0.95, 0, 1)  # rampa larga: cúpula, no meseta
                acc = np.maximum(acc, lw * t * t * (3 - 2 * t))
            img[..., ch] = np.maximum(img[..., ch], acc)
        print(f'canal {"RGBA"[ch]}: {placed} nubes')

    # bordes irregulares: el ruido de baja frecuencia muerde los contornos (no las cúpulas)
    for ch in range(3):
        nz = tile_noise(rs, N)
        img[..., ch] = np.clip(img[..., ch] * (0.75 + 0.45 * nz), 0, 1)
    out = Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGBA')
    out.save(dst, optimize=True)
    prev = Image.fromarray((np.dstack([img[..., 0], img[..., 1], img[..., 2]]) * 255).astype(np.uint8), 'RGB')
    prev.save(dst.replace('.png', '-preview.jpg'), quality=85)
    print(dst, out.size)


if __name__ == '__main__':
    main()
