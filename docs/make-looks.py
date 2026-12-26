# Pictures of the ready-made looks -> www/looks/<id>/*.webp. Run: python3 docs/make-looks.py <folder with the originals A-1 … B-3 as .webp/.png>
# Cuts, sizes and compresses; the six small things on white (…-6) become separate see-through pictures.
import pathlib, sys
import cv2, numpy as np
from PIL import Image, ImageFilter, ImageDraw
SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).parent.parent / 'www' / 'looks'
def src(n): return Image.open(next(p for p in SRC.iterdir() if p.stem == n)).convert('RGB')
def put(im, look, name, q=86, **k): d = OUT / look; d.mkdir(parents=True, exist_ok=True); im.save(d / (name + '.webp'), quality=q, method=6, **k)
def box(n, b, size=None): im = src(n).crop(b); return im.resize(size, Image.LANCZOS) if size else im
def things(n, look, names):
    im = src(n); W, H = im.size; pad = Image.new('RGB', (W + 2, H + 2), 'white'); pad.paste(im, (1, 1))
    f = pad.copy(); ImageDraw.floodfill(f, (0, 0), (255, 0, 255), thresh=14); a = np.array(f); inside = ~((a[..., 0] == 255) & (a[..., 1] == 0) & (a[..., 2] == 255))   # only white that touches the edge goes, petals stay
    n, lab, st, mid = cv2.connectedComponentsWithStats(cv2.dilate(inside.astype('uint8'), np.ones((9, 9))))
    for i, name in enumerate(names):   # each thing = the big piece in its sixth of the picture, whole, even where it reaches over the line
        k = max((j for j in range(1, n) if (int(mid[j][0] * 3 // (W + 2)), int(mid[j][1] * 2 // (H + 2))) == (i % 3, i // 3)), key=lambda j: st[j][4]); m = Image.fromarray(((inside & (lab == k)) * 255).astype('uint8'))
        if name != 'fly': m = m.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MinFilter(3))   # thin feelers would vanish
        c = pad.copy(); c.putalpha(m.filter(ImageFilter.GaussianBlur(.9))); x, y, w, h = st[k][:4]; c = c.crop((x, y, x + w, y + h)); s = max(c.size) + 2
        q = Image.new('RGBA', (s, s), (255, 255, 255, 0)); q.paste(c, ((s - c.width) // 2, (s - c.height) // 2)); put(q.resize((200, 200), Image.LANCZOS), look, name)
put(src('A-1'), 'laugh', 'home'); put(src('A-4'), 'laugh', 'eve'); put(src('A-2'), 'laugh', 'walk'); put(box('A-5', (0, 700, 756, 1125)), 'laugh', 'social'); put(src('A-5').resize((378, 672), Image.LANCZOS), 'laugh', 'back', 80)
put(box('A-3', (100, 260, 860, 860), (380, 300)), 'laugh', 'idea'); put(box('A-3', (690, 60, 930, 300), (200, 200)), 'laugh', 'go'); things('A-6', 'laugh', ['daisy', 'leaf', 'acorn', 'shoe', 'fly', 'drop'])
put(src('B-1'), 'grump', 'home'); put(src('B-2'), 'grump', 'walk'); put(box('B-3', (0, 20, 1200, 695)), 'grump', 'social'); put(box('B-3', (0, 0, 300, 533)).filter(ImageFilter.GaussianBlur(5)), 'grump', 'back', 80)
put(box('B-3', (695, 268, 945, 620), (250, 352)), 'grump', 'idea'); put(box('B-1', (430, 530, 630, 730)), 'grump', 'go')

# Seven looks from sheets of eight scenes (2026-12-26). Second folder = the chosen parts, enlarged four times (ESRGAN "thick" x4 of upscaler.js, MIT) as <id>-home|eve|walk|social|idea.png and mark-<id>.png (the companion, cut out).
if len(sys.argv) > 2:
    BIG = pathlib.Path(sys.argv[2]); big = lambda k, n: Image.open(BIG / f'{k}-{n}.png').convert('RGB')
    GO = {'bird': (92, 128, 142, 178), 'robo': (62, 160, 112, 210), 'scout': (92, 188, 142, 238), 'man': (60, 215, 110, 265), 'cabbage': (62, 236, 112, 286), 'rain': (190, 285, 240, 335), 'cats': (82, 205, 132, 255)}   # a piece of cloth, leaf or moss for the play button
    for k, b in GO.items():
        for n in ('home', 'eve'): im = big(k, n); put(im.resize((round(im.width * 1150 / im.height), 1150), Image.LANCZOS), k, n, 82)
        for n, w in (('walk', 1200), ('social', 1200)): im = big(k, n); put(im.resize((w, round(im.height * w / im.width)), Image.LANCZOS), k, n, 80)
        im = big(k, 'idea'); put(im.resize((im.width * 2 // 3, im.height * 2 // 3), Image.LANCZOS), k, 'idea', 82); h = big(k, 'home'); put(h.crop([v * 4 for v in b]), k, 'go')
        put(big(k, 'eve' if k in ('man', 'rain', 'cats') else 'home').resize((378, 430), Image.LANCZOS).filter(ImageFilter.GaussianBlur(5)), k, 'back', 78)
        m = BIG / f'mark-{k}.png'
        if m.exists(): put(Image.open(m), k, 'mark')
