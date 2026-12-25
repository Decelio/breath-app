# The picture of Home on the site (website/img/app-home*.webp), drawn by the app itself. Run after Home changes.
import io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for l, n in [('en', 'Sara'), ('fa', 'سارا')]:
        g = b.new_page(viewport={'width': 360, 'height': 727}, device_scale_factor=1.5); g.goto((R / 'www/index.html').as_uri()); g.wait_for_timeout(300)
        g.evaluate("""([l, n]) => { const T = BreathTest, D = T.D, now = Date.now(); D.lang = l; Object.assign(D.profile, { onboarded: true, name: n, age: '25-34' }); D.points = 900; D.starterHidden = D.accNo = D.stNo = true; D.planOk = 2;
          D.acts = [0, 1, 2, 4, 6, 8, 9, 11, 13].map((d, i) => ({ id: 's' + i, kind: 'walk', km: d ? 2.1 : 2.4, secs: 1600, ts: now - d * 864e5 - 6e5, pts: [], steps: 2600, car: 'car', co2: (d ? 2.1 : 2.4) * .17 }));
          for (let i = 1; i < 9; i++) D.stepHist[T.daysAgo(i)] = [7200, 5100, 9800, 6400, 8100][i % 5]; T.S.screen = 'home'; T.save(); T.render(); }""", [l, n]); g.wait_for_timeout(1500); g.evaluate("document.querySelectorAll('.hchips span').forEach((x) => { x.textContent = x.textContent.split(' · ')[0]; })")
        im = Image.open(io.BytesIO(g.screenshot())).convert('RGB'); im.resize((540, 1090), Image.LANCZOS).save(R / f'website/img/app-home{"-fa" if l == "fa" else ""}.webp', quality=86); im.save(f'/tmp/sh-{l}.png')
