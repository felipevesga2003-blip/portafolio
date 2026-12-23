"""Extrae un logo limpio de un SVG exportado de una presentación (PDF/AI).

Uso:
  python scripts/brand-logo.py list  <entrada.svg>
  python scripts/brand-logo.py clip  <entrada.svg> <salida.svg> x0 y0 x1 y1 [--recolor '#FFFFFF=#171717,...'] [--pad 8]

- list: muestra las formas con su caja y color, para decidir el recorte.
- clip: conserva solo las formas cuya caja cae dentro del rectángulo, descarta fondos que cubren
  más de la mitad de la página, aplica las transformaciones y escribe un SVG con viewBox ajustado.
"""
import sys
from svgelements import SVG, Shape, Path, Color, Use, Group, SVGText


def shapes(src):
    svg = SVG.parse(src, reify=True)
    page = (svg.viewbox.width if svg.viewbox else svg.width, svg.viewbox.height if svg.viewbox else svg.height)
    out = []
    for el in svg.elements():
        if isinstance(el, Shape) and not isinstance(el, SVGText):
            p = Path(el)
            if len(p) == 0:
                continue
            bb = p.bbox()
            if bb is None:
                continue
            out.append((el, p, bb))
    return out, page


def hexcol(c):
    if c is None or c.value is None:
        return None
    c = Color(c)
    if c.alpha == 0:
        return None
    return '#%02X%02X%02X' % (c.red, c.green, c.blue)


def main():
    mode, src = sys.argv[1], sys.argv[2]
    items, page = shapes(src)
    if mode == 'list':
        for i, (el, p, bb) in enumerate(items):
            print(f'{i:3d} {bb[0]:7.1f},{bb[1]:7.1f} – {bb[2]:7.1f},{bb[3]:7.1f}  fill={hexcol(el.fill)} stroke={hexcol(el.stroke)}')
        print('página', page)
        return
    dst = sys.argv[3]
    x0, y0, x1, y1 = map(float, sys.argv[4:8])
    recolor, pad = {}, 8.0
    args = sys.argv[8:]
    if '--recolor' in args:
        spec = args[args.index('--recolor') + 1]
        for pair in spec.split(','):
            a, b = pair.split('=')
            recolor[a.upper()] = b.upper()
    if '--pad' in args:
        pad = float(args[args.index('--pad') + 1])
    keep = []
    for el, p, bb in items:
        w, h = bb[2] - bb[0], bb[3] - bb[1]
        if w * h > 0.5 * page[0] * page[1]:
            continue
        if bb[0] >= x0 and bb[1] >= y0 and bb[2] <= x1 and bb[3] <= y1:
            keep.append((el, p, bb))
    if not keep:
        sys.exit('Nada dentro del recorte')
    bx0 = min(b[0] for _, _, b in keep) - pad
    by0 = min(b[1] for _, _, b in keep) - pad
    bx1 = max(b[2] for _, _, b in keep) + pad
    by1 = max(b[3] for _, _, b in keep) + pad
    parts = []
    for el, p, bb in keep:
        fill = hexcol(el.fill)
        stroke = hexcol(el.stroke)
        fill = recolor.get(fill, fill) if fill else None
        stroke = recolor.get(stroke, stroke) if stroke else None
        attrs = f'fill="{fill}"' if fill else 'fill="none"'
        if stroke:
            sw = el.stroke_width if el.stroke_width else 1
            attrs += f' stroke="{stroke}" stroke-width="{sw:.3f}"'
        fr = getattr(el, 'fill_rule', None) or el.values.get('fill-rule') or el.values.get('fill_rule')
        if fr and fr != 'nonzero':
            attrs += f' fill-rule="{fr}"'
        parts.append(f'<path d="{p.d()}" {attrs}/>')
    w, h = bx1 - bx0, by1 - by0
    out = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{bx0:.2f} {by0:.2f} {w:.2f} {h:.2f}" '
           f'width="{w:.0f}" height="{h:.0f}">' + ''.join(parts) + '</svg>')
    open(dst, 'w', encoding='utf-8').write(out)
    print(f'{len(keep)} formas → {dst} ({w:.0f}×{h:.0f})')


if __name__ == '__main__':
    main()
