"""Play Store phone screenshots (1080x2160) for each language. Run: python3 tests/store_shots.py"""
import pathlib, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'store' / 'screenshots'
def go(pg, sel, wait=400):
    loc = pg.locator(sel)
    if loc.count(): loc.first.click(); pg.wait_for_timeout(wait)
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ['en', 'fa', 'it', 'de', 'nl']:
        pg = b.new_page(viewport={'width': 360, 'height': 720}, device_scale_factor=3)
        pg.add_init_script("Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'',supabaseAnonKey:''}),writable:true})},get(){return undefined}});")
        pg.goto((ROOT / 'www' / 'index.html').as_uri()); pg.wait_for_timeout(400)
        go(pg, '[data-a=ob-next]'); go(pg, f'[data-a=lang][data-v={lang}]'); go(pg, '[data-a=ob-next]'); pg.fill('#obName', {'fa': 'سارا', 'it': 'Giulia', 'de': 'Lena', 'nl': 'Sanne'}.get(lang, 'Emma'))
        for s in range(8):
            if s == 2: go(pg, '[data-a=ob-set][data-v="25-34"]', 80)
            go(pg, '[data-a=ob-next]', 80)
        for i in range(4): go(pg, '[data-a=impact-next]', 80)
        pg.wait_for_timeout(2800)
        # realistic demo history: a week of activities
        pg.evaluate("""(() => { const d = JSON.parse(localStorage.getItem('breath.v1')); const now = Date.now();
          const k = ['walk','bike','run','walk','hike','walk','bike']; d.acts = k.map((kind, i) => ({ id: 'd' + i, kind, ts: now - (i + 1) * 864e5 + 3600e3 * 2, km: [3.2, 11.5, 5.1, 2.4, 8.7, 4.0, 14.2][i], secs: [2400, 2700, 1800, 1700, 9000, 3000, 3200][i], co2: [3.2, 11.5, 5.1, 2.4, 8.7, 4.0, 14.2][i] * 0.17, pts: [], gain: 40, steps: 4000 }));
          d.points = 640; for (let i = 1; i < 8; i++) { const y = new Date(now - i * 864e5); d.stepHist[y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0')] = [8200, 6400, 11300, 7100, 9800, 5300, 7600][i - 1]; }
          localStorage.setItem('breath.v1', JSON.stringify(d)); })()""")
        pg.reload(); pg.wait_for_timeout(1500)
        shots = [('1-home', '[data-a=nav][data-v=home]'), ('2-stats', '[data-a=nav][data-v=insights]'), ('3-together', '[data-a=nav][data-v=together]'), ('4-me', '[data-a=nav][data-v=me]')]
        for name, sel in shots:
            go(pg, sel, 900); pg.evaluate('window.scrollTo(0,0); document.querySelectorAll(".scr").forEach(e => e.scrollTop = 0)')
            if name == '3-together': pg.evaluate("document.querySelector('.scr .card.c-green') && document.querySelector('.scr .card.c-green').scrollIntoView({block:'center'})")
            pg.wait_for_timeout(300); pg.screenshot(path=str(OUT / f'{lang}-{name}.png'))
        pg.close()
    b.close()
print('screenshots:', len(list(OUT.glob('*.png'))))
