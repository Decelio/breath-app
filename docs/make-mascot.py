# Cuts the walking sapling out of the logo picture and writes www/sapling.js (picture + the same face without eyes and mouth, as data).
# Needs isnet-general-use.onnx (github.com/danielgatis/rembg, release v0.0.0): python3 docs/make-mascot.py isnet.onnx
import cv2, numpy as np, onnxruntime as ort, base64, sys, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
im = cv2.imread(R + '/docs/logo-source.png', cv2.IMREAD_UNCHANGED); a = im[..., 3:] / 255.
b = (im[..., :3] * a + np.array([230, 170, 90]) * (1 - a)).astype(np.uint8)[30:730, 170:830]; h, w = b.shape[:2]
s = ort.InferenceSession(sys.argv[1]); i = cv2.resize(cv2.cvtColor(b, cv2.COLOR_BGR2RGB), (1024, 1024)).astype(np.float32)
i = i / i.max() - .5; o = s.run(None, {s.get_inputs()[0].name: i.transpose(2, 0, 1)[None]})[0][0, 0]; o = (o - o.min()) / (o.max() - o.min())
m = np.clip((cv2.resize(o, (w, h)) - .3) / .6, 0, 1)
n, l, st, _ = cv2.connectedComponentsWithStats((m > .2).astype(np.uint8)); m[l != 1 + np.argmax(st[1:, 4])] = 0
# the light rim of the sky: take the colour from just inside
inner = cv2.erode((m > .95).astype(np.uint8), np.ones((5, 5))); ring = ((m > 0) & (inner == 0)).astype(np.uint8)
band = (cv2.dilate((m > 0).astype(np.uint8), np.ones((25, 25))) & (1 - inner)).astype(np.uint8); src = b.copy(); src[(inner == 0) & (band == 0)] = (60, 150, 130)
clean = cv2.inpaint(src, band, 4, cv2.INPAINT_TELEA); f = cv2.GaussianBlur(ring.astype(np.float32), (0, 0), 1.2)[..., None] * .75; c = (b * (1 - f) + clean * f).astype(np.uint8); c[m < .5] = clean[m < .5]
# the face without eyes and mouth (crop X0,Y0,X1,Y1)
X0, Y0, X1, Y1 = 400, 248, 572, 330; p = np.where(inner[..., None] > 0, c, clean)[Y0:Y1, X0:X1].copy(); g = cv2.cvtColor(p, cv2.COLOR_BGR2GRAY).astype(int); bg = cv2.medianBlur(cv2.cvtColor(p, cv2.COLOR_BGR2GRAY), 61).astype(int)
k = ((bg - g) > 14).astype(np.uint8); k = cv2.dilate(k, np.ones((9, 9), np.uint8)); hi = cv2.dilate(((g - bg) > 22).astype(np.uint8), np.ones((3, 3), np.uint8)) & cv2.dilate(k, np.ones((9, 9), np.uint8)); k |= hi
base = cv2.GaussianBlur(cv2.inpaint(p, k, 9, cv2.INPAINT_TELEA), (0, 0), 3).astype(np.float32)
grain = c[330:330 + (Y1 - Y0) // 2, 420:420 + 120].astype(np.float32); grain -= cv2.GaussianBlur(grain, (0, 0), 4); grain = np.tile(np.vstack([grain, grain[::-1]]), (1, 2, 1))[:p.shape[0], :p.shape[1]]
kk = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 1.6)[..., None]; q = np.clip(p * (1 - kk) + (base + grain) * kk, 0, 255).astype(np.uint8)
al = (m * 255).astype(np.uint8); fade = np.zeros(p.shape[:2], np.float32); fade[6:-6, 6:] = 1; fade = cv2.GaussianBlur(fade, (0, 0), 2)
def out(bgr, alpha, qv):
    ok, d = cv2.imencode('.webp', np.dstack([bgr, alpha]), [cv2.IMWRITE_WEBP_QUALITY, qv]); print(len(d)); return 'data:image/webp;base64,' + base64.b64encode(d.tobytes()).decode()
A = out(c, al, 86); B = out(q, (al[Y0:Y1, X0:X1] * fade).astype(np.uint8), 88)
open(R + '/www/sapling.js', 'w').write('// Made by docs/make-mascot.py from the logo picture. w,h = size; face = [x, y, w, h] of the face without eyes and mouth.\nwindow.SAPLING = ' + '{ w: %d, h: %d, face: [%d, %d, %d, %d], img: "%s", blank: "%s" };\n' % (w, h, X0, Y0, X1 - X0, Y1 - Y0, A, B))
v = c.copy(); fm = (fade * 1)[..., None]; v[Y0:Y1, X0:X1] = q * fm + v[Y0:Y1, X0:X1] * (1 - fm)
M = m[..., None]; cv2.imwrite('/tmp/logo/face.png', np.hstack([(x * M + np.array(z) * (1 - M)).astype(np.uint8) for x, z in ((c, (60, 40, 30)), (v, (235, 240, 245)))]))
