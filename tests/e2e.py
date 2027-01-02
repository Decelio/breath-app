"""End-to-end UI checks for Breath. Run: python3 tests/e2e.py  (needs playwright + chromium)."""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'www' / 'index.html'
PROBLEMS = []
CHECK_JS = r"""
() => {
  const out = [], vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const app = document.getElementById('app');
  if (app.scrollWidth > app.clientWidth + 1) out.push('page wider than screen');
  document.querySelectorAll('#app .scr, #app .ov').forEach((s) => { if (s.scrollWidth > s.clientWidth + 2) out.push('horizontal overflow in ' + (s.className || s.tagName)); });
  const keys = new Set(Object.keys(window.I18N.en));
  for (const el of document.querySelectorAll('#app *')) {
    if (!vis(el)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    if (own) {
      if (/\bundefined\b|\bNaN\b|\[object Object\]/.test(own)) out.push('bad value: "' + own.slice(0, 60) + '"');
      if (keys.has(own) && !/^[A-Z]/.test(own) && own.length > 3 && window.I18N[document.documentElement.lang || 'en'][own] !== own) out.push('untranslated key shown: ' + own);
      if (/\{\w+\}/.test(own)) out.push('unfilled placeholder: "' + own.slice(0, 60) + '"');
      const s = getComputedStyle(el);
      if (s.overflow === 'visible' && s.whiteSpace === 'nowrap' && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) out.push('text cut: "' + own.slice(0, 40) + '"');
    }
    if ((el.tagName === 'BUTTON' || el.tagName === 'A') && !el.closest('.bmap')) {
      const r = el.getBoundingClientRect(); if (r.height < 34 || r.width < 34) out.push('small tap target (' + Math.round(r.width) + 'x' + Math.round(r.height) + '): ' + (el.getAttribute('aria-label') || el.textContent.trim()).slice(0, 30));
      if (!el.textContent.trim() && !el.getAttribute('aria-label') && !el.querySelector('img[alt]:not([alt=""])')) out.push('button without label: ' + (el.dataset.a || el.outerHTML.slice(0, 60)));
    }
  }
  return [...new Set(out)];
}
"""
def run(lang, theme, full):
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 360, 'height': 740}, permissions=['clipboard-read', 'clipboard-write'])
        pg = ctx.new_page(); errs = []
        pg.add_init_script("Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'',supabaseAnonKey:''}),writable:true})},get(){return undefined}});")   # offline mode even when config.js has real server keys
        pg.on('pageerror', lambda e: errs.append('JS error: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        pg.goto(ROOT.as_uri()); pg.wait_for_timeout(500)
        tag = f'[{lang}/{theme}]'
        def check(where):
            pg.wait_for_timeout(250)
            for x in pg.evaluate(CHECK_JS): PROBLEMS.append(f'{tag} {where}: {x}')
        def click(sel, nth=0):
            loc = pg.locator(sel)
            if loc.count() <= nth: PROBLEMS.append(f'{tag} missing control {sel}'); return False
            loc.nth(nth).click(); pg.wait_for_timeout(120); return True
        check('welcome')
        click('[data-a=ob-next]'); click(f'[data-a=lang][data-v={lang}]'); check('language step'); click('[data-a=ob-next]')
        pg.fill('#obName', 'Alessandra-Maria')  # long name on purpose
        for step in range(4):
            check(f'onboarding {step + 3}')
            if step == 0: click('[data-a=ob-set][data-v=u13]') if full and lang == 'fa' else click('[data-a=ob-set][data-v="25-34"]')
            yes = pg.locator('[data-a=ob-set][data-v=true]')
            if yes.count():
                yes.first.click(); pg.wait_for_timeout(150)
                if 'on' not in (pg.locator('[data-a=ob-set][data-v=true]').first.get_attribute('class') or ''): PROBLEMS.append(f'{tag} onboarding {step + 3}: "yes" option cannot be selected')
            click('[data-a=ob-next]')
        check('impact 1')
        for i in range(3): click('[data-a=impact-next]'); check(f'impact {i + 2}')
        click('[data-a=impact-next]'); pg.wait_for_timeout(2600)
        pass
        click('[data-a=nav][data-v=me]'); click('[data-a=me-sub][data-v=general]'); pg.evaluate(f"pickSkin('{'' if theme == 'nature' else theme}')"); check('settings'); click('[data-a=me-back]')
        click('[data-a=nav][data-v=home]'); check('home')
        if full:
            for kind in ['hike', 'bike']:
                click('nav [data-a=start]'); click(f'[data-a=trk-kind][data-v={kind}]'); check(f'track {kind} idle'); click('#tBtn'); pg.wait_for_timeout(6500); check(f'track {kind} running')
                click('#tBtn'); check(f'track {kind} paused'); click('#tFin'); pg.wait_for_timeout(2700); check(f'summary {kind}'); click('[data-a=nav][data-v=home]')
            check('home with activities'); click('[data-a=up-open]'); check('a little more than usual'); click('[data-a=up-other]'); check('another idea'); click('[data-a=up-x]'); pg.mouse.wheel(0, 3000); check('home bottom')
            click('[data-a=nav][data-v=insights]'); click('[data-a=detail]'); check('activity detail'); click('[data-a=detail-del]'); check('detail delete confirm'); click('[data-a=detail-close]')
            click('[data-a=nav][data-v=me]'); click('[data-a=me-sub][data-v=tools]'); check('tools'); click('[data-a=breathe]'); check('breathing'); click('[data-a=breathe-close]')
            click('[data-a=report]'); click('[data-a=report-cat][data-v=path]'); check('report'); click('[data-a=report-send]'); check('tools after report'); click('[data-a=nav][data-v=me]')
            click('nav [data-a=start]'); click('[data-a=voice]'); check('voice'); pg.fill('#vtIn', 'xyz'); click('[data-a=vt-go]'); check('voice unknown')
            pg.evaluate("document.querySelector('[data-a=trk-close]') && document.querySelector('[data-a=trk-close]').click()"); pg.wait_for_timeout(100); click('[data-a=nav][data-v=me]'); click('[data-a=impact]'); check('impact from me'); click('[data-a=impact-close]')
            for tab in ['ranks', 'patterns', 'mapTab']:
                click('[data-a=nav][data-v=home]'); click('[data-a=nav][data-v=insights]')
                if pg.locator('[data-a=ins][data-v=history]').count(): click('[data-a=ins][data-v=history]')
                click('[data-a=more]'); check('more'); click(f'[data-a=ins][data-v={tab}]'); check('insights ' + tab)
            click('[data-a=map-kind]', 1); check('map filtered'); click('[data-a=map-kind][data-v=all]')
            # 1.0.27: many activities together
            click('[data-a=mr-mode][data-v=heat]'); check('map how often'); click('[data-a=mr-r][data-v=own]'); check('map own range'); click('[data-a=mr-met][data-v=acts]'); pg.locator('[data-a=mr-bar]').last.click(); check('map bars')
            click('[data-a=ins][data-v=history]'); click('[data-a=h-sel]'); check('choose activities'); click('[data-a=h-day]'); click('[data-a=h-map]'); check('chosen on the map')
            # 1.0.17: history calendar, a day page, sharing a day/week (no cloud here: straight to the picture)
            click('[data-a=ins][data-v=history]'); check('history calendar'); click('.cal-d.now'); check('day page')
            click('.ov [data-a=day-open]'); check('previous day'); click('[data-a=day-close]')
            click('[data-a=cal-m][data-v="-1"]'); check('calendar last month')
            click('[data-a=nav][data-v=home]'); click('.garden .on'); check('day from home week'); click('[data-a=day-close]')
            click('[data-a=nav][data-v=together]'); check('together empty')
            click('[data-a=g-add]'); check('guardian form'); click('[data-a=gf-via][data-v=email]'); check('guardian form email')
            pg.fill('#gfName', 'Mum'); pg.fill('#gfEmail', 'mum@example.com'); click('[data-a=gf-save]'); check('together with guardian')
            click('[data-a=gd-k][data-v=me]'); click('#gsetGo'); check('guardian settings'); click('[data-a=g-add][data-k=s]'); pg.fill('#gfName', 'Luca'); click('[data-a=gf-save]')
            click('.scr [data-a=tog-tab][data-v=guard]'); click('[data-a=gd-k][data-v=i]'); check('somebody I support'); click('[data-a=s-cheer]'); check('cheer picker'); click('[data-a=cheerpick-close]')
            click('[data-a=gd-k][data-v=me]'); click('#gsetGo'); click('[data-a=ck-on]'); check('check-in on'); click('[data-a=g-rm]'); check('remove confirm'); click('[data-a=g-rm-yes]'); check('after remove'); click('.scr [data-a=tog-tab][data-v=guard]')
            click('.stabs [data-v=ranks]'); click('[data-a=ch-join]'); check('challenge joined')
            click('[data-a=nav][data-v=me]'); check('me')
            for up, subs in {'': ['badges', 'general', 'tracking', 'reminders', 'privacy', 'tools', 'data', 'help', 'acct'], 'acct': ['photos'], 'tools': ['reports', 'mutual'], 'help': ['guide', 'support', 'about']}.items():
                if pg.locator('[data-a=me-sub][data-v=acct]').count() == 0: continue
                if up: click(f'[data-a=me-sub][data-v={up}]')
                for sub in subs:
                    click(f'[data-a=me-sub][data-v={sub}]'); check('me/' + sub); click('[data-a=me-back]')
                    if up and pg.locator(f'[data-a=me-sub][data-v={sub}]').count() != 1 and sub != 'photos': PROBLEMS.append(f'{tag} back from {sub} does not lead to {up}')
                    if up and pg.locator('#setParts').count(): click(f'[data-a=me-sub][data-v={up}]')
                if up: click('[data-a=me-back]')
            click('[data-a=me-sub][data-v=general]')
            for part, L in [('general', ['playful']), ('reminders', ['notif', 'notif', 'autonotify', 'water']), ('tracking', ['autosave', 'fusion']), ('privacy', ['ghost', 'showlb'])]:
                if part != 'general': click(f'[data-a=me-sub][data-v={part}]')
                for a in L: click(f'[data-a={a}]')
                check('toggled ' + part); click('[data-a=me-back]')
            click('[data-a=me-sub][data-v=data]'); click('[data-a=delete]'); check('delete confirm')
        for e in sorted(set(errs)): PROBLEMS.append(f'{tag} {e}')
        b.close()
combos = [('en', 'nature', True), ('fa', 'nature', True), ('fa', 'dark', True), ('en', 'dark', True), ('it', 'nature', True), ('de', 'nature', True), ('nl', 'nature', True)]   # 1.0.51: the colour themes are gone, looks took their place
if len(sys.argv) > 1: combos = [c for c in combos if c[0] == sys.argv[1]]
for c in combos: run(*c)
for x in PROBLEMS: print(x)
print(f'{len(PROBLEMS)} UI problem(s)' if PROBLEMS else 'e2e checks passed')
sys.exit(1 if PROBLEMS else 0)
