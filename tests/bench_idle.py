# How much does the main thread work while a page only stands there (battery)? 4 seconds a page. Run: python3 tests/bench_idle.py [js to try on Home]
# A computer without a graphics chip copies every WebGL picture back (ReadPixels); a phone does not, so that waiting is taken out of "work".
import json, pathlib, sys
TRY = sys.argv[1] if len(sys.argv) > 1 else ''; sys.argv = sys.argv[:1]
exec(pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
STATES = [('home', "S.screen='home'"), ('home behind a window', "S.screen='home';S.info='earth'"), ('home scrolled down', "S.screen='home'"), ('history', "S.screen='insights'"), ('social', "S.screen='together'"), ('settings', "S.screen='me'")]
with sync_playwright() as p:
    errs = []; b, pg = new_page(p, errs); onboard(pg, 'fa'); J = pg.evaluate; J("BreathTest.D.accNo=BreathTest.D.starterHidden=true")
    for n, js in STATES[:1] if TRY else STATES:
        J("(js)=>{const S=BreathTest.S;S.info=null;new Function('S',js)(S);BreathTest.render()}", js); pg.wait_for_timeout(1200)
        if 'scrolled' in n: J("document.querySelector('.scr').scrollTop=1e5")
        if TRY: J(TRY)
        pg.wait_for_timeout(2500); b.start_tracing(page=pg, categories=['devtools.timeline', 'blink', 'cc', 'gpu', 'toplevel', 'disabled-by-default-devtools.timeline']); pg.wait_for_timeout(4000); T = json.loads(b.stop_tracing())['traceEvents']
        main = {(e['pid'], e['tid']) for e in T if e.get('name') == 'thread_name' and e['args']['name'] == 'CrRendererMain'}
        d = lambda *N: sum(e.get('dur', 0) for e in T if e.get('ph') == 'X' and e['name'] in N and (e['pid'], e['tid']) in main) / 4000
        print(f"{n:22} work {d('ThreadControllerImpl::RunTask') - d('GLES2::ReadPixels'):6.1f} ms of every second: script {d('FireAnimationFrame', 'TimerFire'):5.1f}, style and layout {d('Document::UpdateStyleAndLayout'):5.1f}, paint {d('LocalFrameView::RunPaintLifecyclePhase'):5.1f} | {sum(e['name'] == 'ProxyMain::BeginMainFrame' and e.get('ph') == 'X' for e in T) / 4:.0f} pictures a second")
    print(errs[:3]); b.close()
