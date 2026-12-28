"""Gera a letra Kabin Entalhada: maiúsculas cortadas à faca, como título de folheto de cordel.

Uso: pip install fonttools brotli shapely && python scripts/letra-entalhada.py
Cada letra é um esqueleto de traços; o corte alarga as pontas, quina as curvas e tira a régua das bordas.
Maiúscula e minúscula têm o mesmo desenho com cortes diferentes, para letras repetidas não saírem iguais.
"""
import math
import random
import sys
import unicodedata

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.affinity import translate
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

H, V, T = 700, 142, 104  # altura, traço vertical, traço horizontal
a, b = V / 2, T / 2


def bar(points, width, flare=(True, True)):
    """Traço com cantos quinados; as pontas livres abrem, como faz a goiva ao sair da madeira."""
    parts = [LineString(points).buffer(width / 2, cap_style='flat', join_style='bevel')]
    for (x, y), (px, py), on in ((points[0], points[1], flare[0]), (points[-1], points[-2], flare[1])):
        if not on:
            continue
        d = math.hypot(x - px, y - py)
        ux, uy = (x - px) / d, (y - py) / d
        k = min(120, d * .45)
        w, e = width / 2, width / 2 * 1.32
        parts.append(Polygon([(x - ux * k - uy * w, y - uy * k + ux * w), (x - uy * e, y + ux * e), (x + uy * e, y - ux * e), (x - ux * k + uy * w, y - uy * k - ux * w)]))
    return unary_union(parts)


v = lambda x, y0=0, y1=H, w=V, **k: bar([(x, y0), (x, y1)], w, **k)
h = lambda x0, x1, y, w=T, flare=(False, True): bar([(x0, y), (x1, y)], w, flare)
TOP, MID = H - b, 360


def bowl(x0, x1, y0, y1, w=124):
    """Barriga da letra em cinco facetas."""
    c = (y1 - y0) * .3
    return bar([(x0, y1), (x1 - c * .8, y1), (x1, y1 - c), (x1, y0 + c), (x1 - c * .8, y0), (x0, y0)], w, (False, False))


def ring(w, y0=0, y1=H):
    x0, x1, lo, hi = a, w - a, y0 + b + 6, y1 - b - 6
    c, d = (x1 - x0) * .36, (hi - lo) * .2
    line = [(x0 + c, hi), (x1 - c, hi), (x1, hi - d), (x1, lo + d), (x1 - c, lo), (x0 + c, lo), (x0, lo + d), (x0, hi - d), (x0 + c, hi), (x1 - c, hi)]
    return bar(line, 128, (False, False))


R = {  # letra: (largura, traços)
    'A': (500, [bar([(66, 0), (236, H - 20)], V - 10, (True, False)), bar([(434, 0), (264, H - 20)], V, (True, False)), Polygon([(176, H), (330, H + 8), (312, 560), (190, 560)]), h(130, 370, 205, T, (False, False))]),
    'B': (455, [v(a + 8), bowl(a, 330, MID, TOP), bowl(a, 376, b, MID)]),
    'C': (440, [bar([(384, 560), (330, TOP - 6), (170, TOP - 6), (a, 540), (a, 160), (170, b + 6), (330, b + 6), (386, 140)], 128)]),
    'D': (480, [v(a + 8), bowl(a, 400, b, TOP, 134)]),
    'E': (415, [v(a + 8), h(a, 390, TOP), h(a, 345, MID), h(a, 400, b)]),
    'F': (400, [v(a + 8), h(a, 390, TOP), h(a, 340, 350)]),
    'G': (475, [bar([(404, 570), (340, TOP - 6), (170, TOP - 6), (a, 540), (a, 160), (170, b + 6), (330, b + 6), (400, 130), (400, 310)], 128, (True, False)), h(250, 458, 318, 96, (True, False))]),
    'H': (500, [v(a + 8), v(500 - a - 8), h(a, 430, MID, T, (False, False))]),
    'I': (200, [v(100)]),
    'J': (350, [bar([(262, H), (262, 170), (190, b + 8), (96, b + 8), (34, 150)], 132)]),
    'K': (490, [v(a + 8), bar([(120, 300), (418, H)], 128, (False, True)), bar([(216, 400), (424, 0)], V, (False, True))]),
    'L': (400, [v(a + 8), h(a, 390, b)]),
    'M': (640, [v(a + 6, w=130), v(640 - a - 6), bar([(96, H - 20), (320, 170)], 118, (False, False)), bar([(320, 170), (548, H - 20)], 118, (False, False)), Polygon([(256, 200), (384, 200), (322, 96)])]),
    'N': (520, [v(a, w=124), v(520 - a, w=124), bar([(92, H + 30), (428, -30)], 128, (False, False))]),
    'O': (510, [ring(510)]),
    'P': (440, [v(a + 8), bowl(a, 358, 296, TOP)]),
    'Q': (520, [ring(510), bar([(300, 210), (478, -60)], 112)]),
    'R': (475, [v(a + 8), bowl(a, 352, 316, TOP), bar([(230, 320), (412, 0)], V, (False, True))]),
    'S': (430, [bar([(376, 566), (320, TOP - 4), (130, TOP - 4), (74, 580), (74, 460), (140, MID + 24), (300, MID - 34), (358, 250), (358, 130), (300, b + 4), (110, b + 4), (44, 138)], 122)]),
    'T': (440, [v(220, 0, TOP, flare=(True, False)), h(14, 426, TOP, T, (True, True))]),
    'U': (490, [bar([(a + 6, H), (a + 6, 170), (168, b + 10), (322, b + 10), (484 - a, 170), (484 - a, H)], 134)]),
    'V': (490, [bar([(66, H), (236, 20)], V, (True, False)), bar([(424, H), (258, 20)], V - 14, (True, False)), Polygon([(184, 130), (312, 130), (296, 0), (194, -6)])]),
    'W': (700, [bar([(64, H), (194, 20)], 136, (True, False)), bar([(344, 560), (212, 20)], 116, (False, False)), bar([(356, 560), (486, 20)], 130, (False, False)), bar([(636, H), (506, 20)], 122, (True, False)), Polygon([(144, 110), (262, 110), (246, 0), (156, -4)]), Polygon([(438, 110), (556, 110), (542, 0), (450, -4)])]),
    'X': (490, [bar([(70, H), (420, 0)], V), bar([(420, H), (70, 0)], 122)]),
    'Y': (470, [bar([(62, H), (235, 320)], V, (True, False)), bar([(408, H), (235, 320)], 122, (True, False)), v(235, 0, 350, flare=(True, False))]),
    'Z': (435, [h(30, 400, TOP, T, (True, False)), bar([(362, H - 40), (76, 40)], 132, (False, False)), h(40, 408, b)]),
    '0': (480, [ring(480)]),
    '1': (290, [v(170), bar([(170, H - 40), (40, 540)], 112, (False, True))]),
    '2': (435, [bar([(52, 540), (110, TOP), (300, TOP), (360, 580), (360, 460), (90, 60)], 124, (True, False)), h(40, 412, b, T, (False, True))]),
    '3': (430, [bar([(50, 566), (110, TOP), (290, TOP), (346, 580), (346, 440), (280, MID), (180, MID)], 120), bar([(200, MID), (300, MID), (362, 270), (362, 130), (300, b), (110, b), (40, 138)], 120, (False, True))]),
    '4': (480, [v(340), bar([(300, H - 10), (66, 230), (66, 200)], 112, (True, False)), h(24, 462, 204, T, (True, True))]),
    '5': (435, [h(80, 390, TOP), v(120, 340, TOP, 128, flare=(False, False)), bar([(110, 400), (290, 400), (362, 320), (362, 140), (300, b), (110, b), (40, 138)], 122, (False, True))]),
    '6': (460, [bar([(384, 580), (330, TOP), (170, TOP), (74, 550), (74, 150), (150, b), (310, b), (386, 140), (386, 300), (310, 390), (90, 390)], 124, (True, False))]),
    '7': (420, [h(24, 390, TOP, T, (True, False)), bar([(348, H - 30), (150, 0)], V, (False, True))]),
    '8': (460, [bar([(150, MID + 14), (84, 460), (84, 580), (150, TOP), (310, TOP), (376, 580), (376, 460), (310, MID + 14), (150, MID + 14), (74, 270), (74, 130), (140, b), (320, b), (386, 130), (386, 270), (310, MID + 14)], 118, (False, False))]),
    '9': (460, [bar([(76, 120), (130, b), (290, b), (386, 150), (386, 550), (310, TOP), (150, TOP), (74, 560), (74, 400), (150, 310), (370, 310)], 124, (True, False))]),
}
dot = lambda x, y=0, s=150: Polygon([(x, y + 14), (x + s * .5, y - 6), (x + s, y + 20), (x + s - 8, y + s - 10), (x + s * .4, y + s + 4), (x - 4, y + s - 22)])
tail = lambda x: unary_union([dot(x), Polygon([(x + 50, 30), (x + 146, 30), (x + 60, -130), (x + 4, -110)])])
R |= {
    '.': (200, [dot(26)]), ',': (200, [tail(26)]), ':': (200, [dot(26), dot(26, 340)]), ';': (200, [tail(26), dot(26, 340)]),
    '!': (210, [v(104, 230, H, flare=(False, True)), dot(30)]), '?': (400, [bar([(46, 556), (100, TOP), (270, TOP), (336, 590), (336, 470), (200, 350), (200, 220)], 122), dot(124)]),
    '-': (300, [h(30, 270, 320, T, (True, True))]), '–': (440, [h(30, 410, 320, T, (True, True))]), '/': (380, [bar([(50, -40), (330, H + 40)], 104)]),
    '+': (440, [h(30, 410, 320, T, (True, True)), v(220, 130, 510, T)]), '&': (540, [bar([(500, 0), (120, 470), (120, 590), (180, TOP), (270, TOP), (326, 590), (326, 490), (80, 270), (80, 130), (150, b), (300, b), (470, 300)], 112)]),
    '(': (270, [bar([(220, 770), (96, 580), (96, 120), (220, -70)], 110)]), ')': (270, [bar([(50, 770), (174, 580), (174, 120), (50, -70)], 110)]),
    "'": (170, [bar([(86, H), (84, 470)], 104, (True, False))]), '"': (300, [bar([(86, H), (84, 470)], 100, (True, False)), bar([(214, H), (212, 470)], 100, (True, False))]),
    '·': (200, [dot(26, 280)]), '…': (560, [dot(26), dot(206), dot(386)]),
    '’': (170, [bar([(96, H), (64, 480)], 104, (True, False))]), 'º': (300, [ring(300, 360, H)]),
}
MARKS = {
    '\u0301': [Polygon([(-52, 742), (20, 736), (112, 900), (-18, 890)])],
    '\u0300': [Polygon([(52, 742), (-20, 736), (-112, 900), (18, 890)])],
    '\u0302': [bar([(-122, 752), (0, 872), (122, 752)], 78, (False, False))],
    '\u0303': [bar([(-140, 760), (-70, 838), (62, 768), (140, 850)], 74, (False, False))],
    '\u0308': [dot(-130, 752, 106), dot(24, 752, 106)],
}


def carve(shape, rnd):
    """Quebra as bordas em cortes curtos e irregulares."""
    def side(ring_):
        pts = list(ring_.coords)[:-1]
        out = []
        for (x, y), (nx, ny) in zip(pts, pts[1:] + pts[:1]):
            d = math.hypot(nx - x, ny - y)
            n = max(1, round(d / 170))
            for i in range(n):
                t = i / n + (rnd.uniform(-.1, .1) / n if i else 0)
                k = 7 if i else 5
                out.append((round(x + (nx - x) * t + rnd.uniform(-k, k)), round(y + (ny - y) * t + rnd.uniform(-k, k))))
        return out
    polys = getattr(shape, 'geoms', [shape])
    return [side(r) for p in polys for r in [orient(p, -1).exterior, *orient(p, -1).interiors] if Polygon(r).area > 260]


def draw(shape, rnd):
    pen = TTGlyphPen(None)
    for pts in carve(shape.simplify(3), rnd):
        pen.moveTo(pts[0])
        for p in pts[1:]:
            pen.lineTo(p)
        pen.closePath()
    return pen.glyph()


def main(out='src/assets/kabin-entalhada.woff2'):
    glyphs, widths, cmap = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}, {'.notdef': 400, 'space': 250}, {32: 'space', 160: 'space'}

    def add(char, width, shape):
        name = f'u{ord(char):04X}'
        glyphs[name] = draw(translate(shape, 26, 0), random.Random(ord(char) * 7919))
        widths[name] = width + 52
        cmap[ord(char)] = name

    trim = Polygon([(-200, -18), (1000, -18), (1000, H + 20), (-200, H + 20)])
    solid = {c: (w, unary_union([p.buffer(0) for p in parts])) for c, (w, parts) in R.items()}
    solid |= {c: (w, shape.intersection(trim)) for c, (w, shape) in solid.items() if c.isalpha() and c != 'Q'}
    for c, (w, shape) in solid.items():
        add(c, w, shape)
        if c.isalpha() and c != 'º':
            add(c.lower(), w, shape)
    for c in 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÑÇ':
        letter, mark = unicodedata.normalize('NFD', c)
        w, shape = solid[letter]
        extra = [Polygon([(w / 2 - 34, 20), (w / 2 + 44, 20), (w / 2 + 70, -70), (w / 2 - 20, -170), (w / 2 - 80, -140), (w / 2 - 6, -62)])] if c == 'Ç' else [translate(p, w / 2, 0) for p in MARKS[mark]]
        for variant in (c, c.lower()):
            add(variant, w, unary_union([shape, *extra]))
    cmap[0xAA] = cmap[0xBA]
    cmap[0x2014], cmap[0x2018] = cmap[0x2013], cmap[0x2019]

    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (widths[n], glyphs[n].xMin if glyphs[n].numberOfContours else 0) for n in glyphs})
    fb.setupHorizontalHeader(ascent=930, descent=-190)
    fb.setupNameTable({'familyName': 'Kabin Entalhada', 'styleName': 'Regular', 'version': 'Version 1.000'})
    fb.setupOS2(sTypoAscender=930, sTypoDescender=-190, usWinAscent=930, usWinDescent=190, sCapHeight=H, sxHeight=H)
    fb.setupPost()
    fb.font['head'].created = fb.font['head'].modified = 3_800_000_000
    pairs = {('A', 'V'): -60, ('V', 'A'): -60, ('L', 'T'): -70, ('T', 'A'): -60, ('A', 'T'): -60, ('L', 'V'): -60, ('A', 'Y'): -60, ('Y', 'A'): -60, ('L', 'Y'): -70, ('F', 'A'): -50, ('P', 'A'): -50, ('R', 'T'): -20, ('K', 'O'): -20, ('T', 'O'): -20, ('R', 'E'): 8}
    rules = ''.join(f'pos {cmap[ord(f(l))]} {cmap[ord(g(r))]} {k};' for (l, r), k in pairs.items() for f in (str.upper, str.lower) for g in (str.upper, str.lower))
    fb.addOpenTypeFeatures(f'feature kern {{ {rules} }} kern;')
    fb.font.flavor = 'woff2'
    fb.save(out)


main(*sys.argv[1:])
