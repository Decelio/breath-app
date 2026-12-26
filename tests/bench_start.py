# how long does Breath need to open with a long history on a slow phone (processor slowed 6 times)? Run: python3 tests/bench_start.py [number of activities] [profile]
# first = the first page is drawn, quiet = nothing long runs any more, busy = the sum of the long tasks, save = how often everything was written
import json, pathlib, statistics, sys
ARGS = sys.argv[1:]; N = int(ARGS[0]) if ARGS else 1400; sys.argv = sys.argv[:1]
exec(pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
FILL = """async (N) => { const T = BreathTest, D = T.D, day = 864e5, now = Date.now(); D.accNo = D.starterHidden = true; D.acts = []; D.stepHist = {};
  for (let i = N - 1; i >= 0; i--) { const ts = now - Math.floor(i / 2) * day - (i % 2 ? 9 : 3) * 36e5, pts = []; for (let j = 0; j < 180; j++) pts.push([+(45.05 + j * 1e-4 + (i % 9) * 1e-3).toFixed(5), +(7.66 + Math.sin(j / 9 + i) * 2e-3).toFixed(5), 1.4]);
    D.acts.push({ id: 'n' + i, kind: ['walk', 'walk', 'run', 'bike'][i % 4], km: 1.8 + (i % 7) * .4, secs: 1500 + i % 600, co2: .3, car: 'car', ts, end: ts + 15e5, steps: 2400, gps: true, auto: i % 2 === 0, pts }); }
  for (let i = 1; i <= N / 2; i++) D.stepHist[T.daysAgo(i)] = 3000 + (i * 137) % 6000; D.settings.auto = true; T.save(); }"""
with sync_playwright() as p:
    errs = []; b, pg = new_page(p, errs); onboard(pg, 'fa'); pg.evaluate(FILL, N); pg.reload(); pg.wait_for_timeout(6000)
    pg.add_init_script("""window.__L = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => __L.push([e.startTime, e.duration]))).observe({ entryTypes: ['longtask'] });
      window.__saves = 0; const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { __saves++; return s.call(this, k, v); };
      const o = new MutationObserver(() => { const a = document.getElementById('app'); if (a && a.children.length) { o.disconnect(); window.__first = performance.now(); } }); o.observe(document, { childList: true, subtree: true });""")
    cd = pg.context.new_cdp_session(pg); cd.send('Emulation.setCPUThrottlingRate', {'rate': 6}); R = []
    prof = 'profile' in ARGS
    for k in range(1 if prof else 7):
        if prof: cd.send('Profiler.enable'); cd.send('Profiler.setSamplingInterval', {'interval': 500}); cd.send('Profiler.start')
        pg.reload(); pg.wait_for_timeout(7000)
        if prof:
            P = cd.send('Profiler.stop')['profile']; ND = {n['id']: n for n in P['nodes']}; par = {c: n['id'] for n in P['nodes'] for c in n.get('children', [])}; own = {}; tot = {}
            for s, d in zip(P['samples'], P['timeDeltas']):
                f = ND[s]['callFrame']; nm = lambda f: f"{f['functionName'] or '-'} {f['url'].split('/')[-1]}:{f['lineNumber'] + 1}"; own[nm(f)] = own.get(nm(f), 0) + d; seen = set(); i = s
                while i in ND:
                    q = nm(ND[i]['callFrame'])
                    if q not in seen: seen.add(q); tot[q] = tot.get(q, 0) + d
                    i = par.get(i)
            for T, L in (('own', own), ('with what it calls', tot)):
                print(T); [print(f'  {v / 1000:8.0f} ms  {k}') for k, v in sorted(L.items(), key=lambda x: -x[1])[:45] if 'idle' not in k and 'root' not in k]
        R.append(pg.evaluate("[__first, Math.max(...__L.slice(0, 1).map(() => 0), ...__L.filter((x) => x[0] < 5500).map((x) => x[0] + x[1])), __L.filter((x) => x[0] < 5500).reduce((s, x) => s + x[1], 0), __saves, localStorage.getItem('" + pg.evaluate("Object.keys(localStorage).sort((a, b) => localStorage[b].length - localStorage[a].length)[0]") + "').length]"))
    m = [round(statistics.median(x)) for x in zip(*R)]; print(f'{N} activities: first {m[0]} ms, quiet {m[1]} ms, busy {m[2]} ms, save {m[3]} times, {m[4]} characters | first of each run', [round(r[0]) for r in R], errs[:3]); b.close()
