# Makes every icon from the owner's picture (docs/logo-source.png). Run: python3 docs/make-logo.py
import cv2, numpy as np, os, re, glob
from PIL import Image, ImageDraw, ImageFont
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.chdir(R)
im = cv2.imread('docs/logo-source.png', cv2.IMREAD_UNCHANGED); P = 220
im = cv2.copyMakeBorder(im, P, P, P, P, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0)).astype(np.float32)
a = np.clip((im[..., 3:] / 255 - .05) / .9, 0, 1); a = cv2.erode(a, np.ones((9, 9)))[..., None]; a = cv2.GaussianBlur(a, (0, 0), 5)[..., None]
c = im[..., :3] * a; fill = np.zeros_like(c); have = np.zeros_like(a)          # fill the see-through corners with the colours next to them
for s in (12, 30, 80, 200):
    k = 8; sm = lambda x: cv2.resize(cv2.GaussianBlur(cv2.resize(x, None, fx=1/k, fy=1/k, interpolation=cv2.INTER_AREA), (0, 0), s / k), (x.shape[1], x.shape[0]))
    w = sm(a[..., 0])[..., None]; col = sm(c) / np.maximum(w, 1e-4); g = np.clip(w * 4, 0, 1) if s < 200 else np.ones_like(w); fill += col * g * (1 - have); have += g * (1 - have)
full = Image.fromarray(cv2.cvtColor(np.clip(c + fill * (1 - a), 0, 255).astype(np.uint8), cv2.COLOR_BGR2RGB))
def crop(cx, cy, side, px): cx += P; cy += P; return full.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)).resize((px, px), Image.LANCZOS)
def rnd(i, r):
    n = i.size[0]; m = Image.new('L', (n * 4, n * 4)); ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), r * n * 4, fill=255); i = i.convert('RGBA'); i.putalpha(m.resize((n, n), Image.LANCZOS)); return i
icon = lambda px: crop(500, 400, 760, px)            # the walking sapling alone: readable when small
adaptive = lambda px: crop(500, 400, 1140, px)       # 108dp, the middle 72dp is what a phone shows
whole = lambda px: crop(627, 627, 1254, px)
res = 'android/app/src/main/res/'
for d in glob.glob(res + 'mipmap-*dpi'):
    f = lambda n: d + '/' + n
    n = Image.open(f('ic_launcher.png')).size[0]; b = Image.open(f('ic_launcher_background.png')).size[0]; b = max(b, round(n * 108 / 48))
    rnd(icon(n), .2).save(f('ic_launcher.png')); rnd(icon(n), .5).save(f('ic_launcher_round.png'))
    adaptive(b).save(f('ic_launcher_background.png')); Image.new('RGBA', (b, b)).save(f('ic_launcher_foreground.png'))
x = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background" />\n    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n    <monochrome>\n        <inset android:drawable="@drawable/ic_stat_breath" android:inset="30%" />\n    </monochrome>\n</adaptive-icon>\n'
for n in ('ic_launcher', 'ic_launcher_round'): open(res + 'mipmap-anydpi-v26/' + n + '.xml', 'w').write(x)
for p in glob.glob(res + 'drawable*/splash.png') + ['assets/splash.png', 'assets/splash-dark.png']:
    w, h = Image.open(p).size; s = Image.new('RGB', (w, h), '#163E2C'); n = int(min(w, h) * .62); i = rnd(whole(n), .16); s.paste(i, ((w - n) // 2, (h - n) // 2), i); s.save(p)
for p, n, r in [('www/icon-192.png', 192, .22), ('website/img/breath-icon.png', 256, .22), ('website/img/breath-favicon.png', 64, .22), ('website/app-icon-180.png', 180, 0), ('www/logo.png', 384, .22), ('store/icon-512.png', 512, 0), ('assets/icon-only.png', 1024, 0)]:
    (rnd(icon(n), r) if r else icon(n)).save(p)
adaptive(1024).save('assets/icon-background.png'); Image.new('RGBA', (1024, 1024)).save('assets/icon-foreground.png')
rnd(whole(720), .1).convert('RGBA').save('www/breath-logo.webp', quality=86)
def wide(w, h, path):
    k = max(w, h * 1.0) / 1254; bg = full.crop((P, P + 120, P + 1254, P + 120 + int(1254 * h / w))).resize((w // 8, h // 8)).resize((w, h), Image.BICUBIC)
    v = cv2.GaussianBlur(np.array(bg), (0, 0), 18); s = Image.fromarray((v * .72).astype(np.uint8)); n = h - 60; i = rnd(whole(n), .1); s.paste(i, ((w - n) // 2, 30), i); s.save(path)
wide(1200, 630, 'website/img/og-breath.png')
wide(1024, 500, 'store/feature-graphic-1024x500.png')
