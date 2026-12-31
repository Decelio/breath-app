# The month (and the week) a person reads in the calendar is the one every sum uses: map, bars, voice, the challenge of the month, hiding days; and a shared day says the kilometres of its page. Run: python3 tests/e2e_month.py
# Persian: 1 January 2027 is 11 Dey 1405. The clock stands on days where the two calendars disagree most.
import pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'www' / 'index.html'; PROBLEMS = []
ok = lambda c, m: None if c else PROBLEMS.append(m)
# the month of a day, asked from the browser itself and not from the code under test
HEAD = """(o) => { const T = BreathTest, S = T.S, D = T.D; D.lang = o.lang; D.settings.cal = o.cal; D.profile.onboarded = true; D.profile.age = '25-34'; Object.assign(S, { day: null, detail: null, hd: null, mr: null, mapKind: 'all', calM: 0 });
  const F = new Intl.DateTimeFormat('en-u-nu-latn-ca-' + (o.lang === 'fa' && o.cal !== 'greg' ? 'persian' : 'gregory'), { year: 'numeric', month: 'numeric' }), mon = (x) => F.formatToParts(new Date(x)).filter((p) => ['month', 'year', 'relatedYear'].includes(p.type)).map((p) => p.value).join('/');
  const n = new Date(), noon = (i) => new Date(n.getFullYear(), n.getMonth(), n.getDate() - i, 0, 5).getTime(), run = []; for (let i = 0; i < 400; i++) { const m = mon(noon(i)); if (!run.length || run[run.length - 1] !== m) run.push(m); }
  D.acts = [...Array(400)].map((_, i) => ({ id: 'a' + i, kind: i % 9 ? 'walk' : 'bike', km: 1, secs: 900, ts: noon(i), co2: 0, car: 'no' })).filter((a) => a.ts <= Date.now()).reverse(); D.stepHist = {};
  const inMonths = (k) => D.acts.filter((a) => run.slice(0, k).includes(mon(a.ts))).length, """
LOOK = HEAD + """ count = (p) => { const [a, b] = T.voiceRange(p); return D.acts.filter((x) => x.ts >= a && x.ts < b).length; }, map = (r) => { MR().r = r; return multiActs().L.length; };
  const out = { map: [map('month'), map('m3')], voice: [count('month'), count('lastmonth')], ten: monKm(), want: [inMonths(1), inMonths(3), inMonths(2) - inMonths(1)] };
  // bars of a long time: every bar holds the ways of one month and is called after it
  MR().r = 'all'; let M = multiData(), B = Routes.bins(M.L, M.from, M.to, () => 1, typeof calBins === 'object' ? calBins : undefined); out.unit = B.unit; out.mixed = B.bins.filter((b) => new Set(b.parts.map(([id]) => mon(D.acts.find((a) => a.id === id).ts)).concat(mon(b.from + 432e5))).size > 1).length; out.all = B.bins.reduce((s, b) => s + b.sum, 0) === D.acts.length;
  S.screen = 'insights'; S.insTab = 'mapTab'; T.render(); const bars = [...document.querySelectorAll('[data-a=mr-bar]')].map((e) => e.getAttribute('aria-label')); out.doubled = bars.length - new Set(bars.map((x) => x.split(':')[0])).size; out.screen = bars.length === run.length && bars.every((x, i) => x.startsWith(monthName(new Date(B.bins[i].from)) + ':'));
  MR().r = 'm3'; T.render(); M = multiData(); B = Routes.bins(M.L, M.from, M.to, () => 1, typeof calBins === 'object' ? calBins : undefined); out.week = B.unit === 'week' ? new Date(B.bins[0].from).getDay() : -1; out.weekWant = o.lang === 'fa' && o.cal !== 'greg' ? 6 : 1;
  // months follow each other without a gap, back and one ahead
  out.gap = []; for (let k = -14; k < 1; k++) { const a = monthOf(k), b = monthOf(k + 1), e = new Date(a.first.getFullYear(), a.first.getMonth(), a.first.getDate() + a.n, 12); if (dk(e) !== dk(b.first)) out.gap.push(k); if (mon(a.first) === mon(b.first)) out.gap.push('same ' + k); }
  // hiding days: opened on today = this month; one back, one ahead
  D.cloud.uid = D.cloud.uid || 'me'; const name = () => { const q = document.createElement('div'); q.innerHTML = hideCal(); return q.querySelector('b').textContent; }, open = (k) => { A['hide-open']({ dataset: { v: k } }); return name(); };
  const now = open(today()); A['hide-m']({ dataset: { v: '-1' } }); const back = name(); A['hide-m']({ dataset: { v: '1' } }); const again = name(); A['hide-m']({ dataset: { v: '1' } }); const next = name(); S.hd = null;
  out.hide = [now === monthName(monthOf(0).first), back === monthName(monthOf(-1).first), again === now, next !== now && next !== back];
  return out; }"""
DAY = HEAD + """ k = daysAgo(1); D.acts = [{ id: 'r', kind: 'bike', km: 4, secs: 900, ts: noon(1), co2: 0, car: 'no' }, { id: 'w', kind: 'walk', km: 2.2, secs: 1700, ts: noon(1), co2: 0, car: 'no' }]; D.stepHist = { [k]: 8000, [daysAgo(2)]: 8000 };
  const card = (d) => { const c = dayCard(d), w = dayWay(d); return [c.km, +w.km.toFixed(2), cardText(c).includes(num(w.km, 1))]; }; return [card(k), card(daysAgo(2))]; }"""
# signed in twice on one day: the steps of the morning stay
TWICE = """() => { const D = BreathTest.D, at = (n) => ({ profile: {}, acts: [], steps: [{ day: today(), steps: n }] }); stepsToday = () => (D.steps.date === today() ? D.steps.today : 0); D.steps = { date: today(), today: 0 }; D.stepPlus = null; D.stepHist = {}; D.goalDays = {}; D.settings.health = false;
  restoreMine(at(5000)); onSteps(3000, 3000, today()); const a = stepsToday(); restoreMine(at(8100)); const b = stepsToday(); onSteps(3010, 3010, today()); const c = stepsToday(); restoreMine(at(7000)); onSteps(3020, 3020, today()); return [a, b, c, stepsToday()]; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for zone in ['Europe/Rome', 'Asia/Tehran', 'America/New_York']:
        cx = b.new_context(viewport={'width': 360, 'height': 740}, timezone_id=zone); pg = cx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script("Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'',supabaseAnonKey:''}),writable:true})},get(){return undefined}});")
        for at in ['2026-12-31T22:59:30Z', '2027-01-01T09:00:00Z', '2027-01-20T12:00:00Z', '2027-01-21T12:00:00Z', '2027-03-20T12:00:00Z', '2027-03-21T12:00:00Z', '2027-03-31T12:00:00Z', '2027-10-31T12:00:00Z', '2025-03-20T12:00:00Z', '2025-03-21T12:00:00Z']:
            pg.clock.set_fixed_time(at); pg.goto(ROOT.as_uri()); pg.wait_for_timeout(200)
            for lang, cal in [('fa', ''), ('fa', 'greg'), ('en', '')]:
                tag = f'[{lang} {cal or "own"} {zone} {at[:16]}]'; r = pg.evaluate(LOOK, {'lang': lang, 'cal': cal}); W = r['want']
                ok(r['map'] == W[:2], f"{tag} the map: this month and 3 months hold {r['map']} ways, the calendar {W[:2]}")
                ok(r['voice'] == [W[0], W[2]], f"{tag} the voice: this and last month hold {r['voice']}, the calendar {[W[0], W[2]]}")
                ok(r['ten'] == W[0], f"{tag} the challenge of the month counts {r['ten']} km, the calendar {W[0]}")
                ok(r['unit'] == 'month' and r['mixed'] == 0 and r['all'], f"{tag} {r['mixed']} bars hold ways of two months"); ok(r['doubled'] == 0 and r['screen'], f"{tag} {r['doubled']} bars have the name of another one")
                ok(r['week'] == r['weekWant'], f"{tag} the weeks of the bars begin on day {r['week']}, those of the calendar on {r['weekWant']}")
                ok(not r['gap'], f"{tag} months with a gap: {r['gap']}"); ok(all(r['hide']), f"{tag} hiding days: opened, back, again, ahead = {r['hide']}")
        pg.clock.set_fixed_time('2027-01-01T09:00:00Z')
        for lang in ['fa', 'en', 'it']:
            for km, page, said in pg.evaluate(DAY, {'lang': lang, 'cal': ''}): ok(km == page and said, f'[{lang}] a shared day says {km} km, its page {page}')
        r = pg.evaluate(TWICE); ok(r == [8000, 8100, 8110, 8120], f'signed in again on the same day: {r}')
        ok(not errs, f'{zone} errors {errs[:3]}'); cx.close()
    b.close()
print('\n'.join(PROBLEMS) or 'month checks passed'); sys.exit(1 if PROBLEMS else 0)
