# Out of a flat picture and its depth: <name>.webp (the picture), <name>-b.webp (what lies behind the near things, painted in) and <name>-d.webp (R depth in front, B depth behind, without loss). The picture carries the soft edge of the near things as alpha..
# Depth = Depth Anything V2 small (Apache 2.0), run once on this side; nothing of it is sent to the visitor. Run: python3 layers.py <folder with name.png, name.npy, name-2x.png> <out>
import sys, pathlib, numpy as np, cv2
I, O = map(pathlib.Path, sys.argv[1:3]); W, H = 1344, 756; WHO = dict(rain=(765, 150, 1018, 660), spring=(320, 165, 652, 690), autumn=(284, 380, 518, 676), winter=(708, 392, 914, 642))
def k(r): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
def fill(x, hole):   # from the far side inwards: a mean of ever wider surroundings of what is known
    w = (1 - hole).astype('f4')[..., None]; x = x.astype('f4'); P = [(x * w, w)]
    while min(P[-1][0].shape[:2]) > 3: P.append(tuple((lambda q: q if q.ndim == 3 else q[..., None])(cv2.resize(q, (max(1, q.shape[1] // 2), max(1, q.shape[0] // 2)), interpolation=cv2.INTER_AREA)) for q in P[-1]))
    y = P[-1][0] / np.maximum(P[-1][1], 1e-4)
    for c, q in reversed(P[:-1]): y = cv2.resize(y, (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR); y = y if y.ndim == 3 else y[..., None]; a = np.clip(q * 3, 0, 1); y = y * (1 - a) + c / np.maximum(q, 1e-4) * a
    return np.where(hole[..., None] > 0, y, x)
for n in sys.argv[3:] or ['summer', 'autumn', 'rain', 'winter', 'spring']:
    im = cv2.imread(str(I / f'{n}.png')); d = np.load(I / f'{n}.npy')
    for _ in range(2):   # a soft step between near and far becomes a sharp one
        lo, hi = cv2.erode(d, k(3)), cv2.dilate(d, k(3)); jump = hi - lo > .045; d = np.where(jump, np.where(hi - d < (d - lo) * 1.15, hi, lo), d)
    if n in WHO:   # one runner = one even depth, without the steps that the sharpening leaves along the rim
        x0, y0, x1, y1 = WHO[n]; q = d[y0:y1, x0:x1]; body = np.zeros((H, W), 'u1'); body[y0:y1, x0:x1] = q > np.percentile(q, 50 if n in ('rain', 'spring') else 75) - .07; body[y0:y1, x0:x1] &= q > np.minimum(q[:, :1], q[:, -1:]) + .035; body = cv2.morphologyEx(body, cv2.MORPH_CLOSE, k(2)); _, lab, st, _ = cv2.connectedComponentsWithStats(body); body = (np.isin(lab, [i for i in range(1, len(st)) if st[i, 4] > 4000]) & (lab > 0)).astype('u1') if n != 'spring' else (lab == 1 + int(np.argmax(st[1:, 4]))).astype('u1'); w = body.astype('f4'); blur = lambda x: cv2.GaussianBlur(x, (0, 0), 16)
        d = np.where(body > 0, blur(np.minimum(d, 1) * w) / np.maximum(blur(w), 1e-3), d)
    lo = cv2.erode(d, k(1)); cut = (d - lo > .035).astype('u1')
    low = cv2.erode(d, k(13)); near = ((cv2.dilate(cut, k(13)) > 0) & (d - low > .05)).astype('u1'); 
    if n in WHO: near |= body   # the runners as a whole, so that no piece of them is used to fill the gap
    near = cv2.dilate(near, k(4))
    bd = np.minimum(fill(d[..., None], near)[..., 0], d); bc = im.copy(); cv2.xphoto.inpaint(im, (1 - near) * 255, bc, cv2.xphoto.INPAINT_SHIFTMAP)   # with pieces of the same picture (opencv-contrib)
    top = im if im.shape[1] > 1900 else cv2.resize(im, (2016, 1134), interpolation=cv2.INTER_LANCZOS4); top = np.clip(top + .55 * (top.astype('f4') - cv2.GaussianBlur(top.astype('f4'), (0, 0), 1.4)), 0, 255).astype('u1')
    wide = cv2.dilate(d, k(5)); reach = (wide - d > .05) & (wide - d > d - cv2.erode(d, k(5))); fr = np.where(reach, wide, d); m = cv2.GaussianBlur((~reach).astype('f4'), (0, 0), .9); m = np.clip((m - .42) / .5, 0, 1)   # the near thing reaches five points further, a soft edge in the picture says where it really ends
    keep = cv2.GaussianBlur((1 - m), (0, 0), .8)[..., None]; keep = np.clip(keep * 1.6, 0, 1); rim = cv2.dilate(body, k(8))[..., None] if n in WHO else 0; keep = keep * (1 - rim); bc = np.clip(bc * (1 - keep) + im * keep, 0, 255).astype('u1'); bd = np.where(reach & (np.squeeze(rim) < 1), d, bd)   # where the front is cut, the back shows the very same picture, so nothing is seen of the cut
    rgba = lambda w, h: cv2.merge([*cv2.split(cv2.resize(top, (w, h), interpolation=cv2.INTER_AREA)), (cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR) * 255).astype('u1')])
    from PIL import Image
    for name, x, q in [('', rgba(2016, 1134), 82), ('-m', rgba(1600, 900), 78)]: Image.fromarray(x[:, :, [2, 1, 0, 3]]).save(O / f'{n}{name}.webp', quality=q, alpha_quality=80, method=6, exact=True)
    cv2.imwrite(str(O / f'{n}-b.webp'), bc, [cv2.IMWRITE_WEBP_QUALITY, 78])
    if n in ('summer', 'autumn'): cv2.imwrite(str(O / f'{n}-f.webp'), cv2.resize(top, (1280, 720), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 72])   # flat, for the page before the camera is there
    f = lambda x: (np.clip(x, 0, 1) * 255).astype('u1'); cv2.imwrite(str(O / f'{n}-d.webp'), cv2.merge([f(fr), f(bd), f(bd)][::-1]), [cv2.IMWRITE_WEBP_QUALITY, 101])
    print(n, {x.name: x.stat().st_size // 1024 for x in O.glob(f'{n}*')}, 'behind', round(float(near.mean()), 2))
    cv2.imwrite(f'/tmp/m/{n}-back.jpg', cv2.resize(bc, (672, 378)))
