// what every button does (table A), clicks and inputs
// ---------- actions ----------
const A = {
  'ob-next': async () => { obStore(); if (S.obEdit) { obFinish(); return; } if (OB[S.ob] === 'you' && Cloud.enabled) termsYes();
    if (OB[S.ob] === 'you' && Cloud.enabled && !D.cloud.email) { const X = accRead(); if (X.busy) return; if ((X.mail || X.pass) && !X.net) { if (!await accSave()) { const m = app.querySelector('[role=alert]'); if (m) m.scrollIntoView({ block: 'center' }); if (!(S.acct || {}).net) return; toast(t('accLater')); return; } } }
    if (S.ob < OB.length - 1) { S.ob++; render(); } else obFinish(); },
  'ob-back': () => { obStore(); accRead(); S.ob = Math.max(0, S.ob - 1); render(); },
  'ob-skip': () => { obStore(); if (S.ob === 0) obFinish(); else if (S.ob < OB.length - 1) { S.ob++; render(); } },
  'ob-set': (el) => { obStore(); if (OB[S.ob] === 'you') accRead(); D.profile[el.dataset.f] = el.dataset.n ? +el.dataset.v : el.dataset.v; if (el.dataset.f === 'offer' || el.dataset.f === 'want') D.profile[el.dataset.f] = el.dataset.v === 'y' || el.dataset.v === 'true'; save(); render(true); },
  lang: (el) => { D.lang = el.dataset.v; save(); render(true); scheduleReminders(false); },
  'perm-loc': async () => { if (!Geo) return; try { const p = await Geo.requestPermissions({ permissions: ['location'] }); S.permLoc = p.location === 'granted'; } catch (e) {} render(); },
  'perm-steps': async () => { const ok = await startSteps(); if (!ok && native) toast(t('steps_' + S.stepsState)); render(true); },
  'perm-notif': async () => { D.settings.remind = true; save(); S.permNotif = await scheduleReminders(true); render(); },
  'plan-open': (el) => planOpen(el.dataset.v), 'plan-x': () => planClose(), 'plan-find': () => planFind(), 'plan-go': () => planStart(),
  'plan-ok': () => { const P = S.plan; D.planOk = 2; save(); P.ask = false; render(true); if (P.mode === 'to' && !P.to) { planType(P.q); const q = document.getElementById('pQ'); if (q) q.focus(); } else planFind(); }, 'plan-no': () => { S.plan = null; render(true); },
  'plan-mode': (el) => { Object.assign(S.plan, { mode: el.dataset.v, err: '', list: null, to: null }); render(true); }, 'plan-mins': (el) => { S.plan.mins = +el.dataset.v; render(true); },
  'plan-kind': (el) => { const P = S.plan; if (P.kind === el.dataset.v) return; P.kind = el.dataset.v; if (P.list || P.busy) planFind(); else render(true); },
  'plan-to': (el) => { const P = S.plan, v = el.dataset.v, x = v[0] === 'r' ? P.res[+v.slice(1)] : D.places[+v.slice(1)]; if (!x) return; P.to = { la: x.la, lo: x.lo, n: x.n, sub: x.sub || '' }; planFind(); },
  'plan-sel': (el) => { S.plan.sel = +el.dataset.v; render(true); }, 'plan-gmaps': () => openLink(gmapsUrl(S.plan)), 'plan-drop': () => { if (S.trk) S.trk.plan = null; D.planNow = null; planQuiet(); save(); render(true); },
  nav: (el) => { if (el.dataset.v === 'together' && !SOC_TABS.includes(S.togTab)) { S.togTab = S.togTab === 'people' ? socUp() : S.togTab === 'pages' ? 'guard' : socUp(); } go(el.dataset.v); },
  start: (el) => { S.up = null; openTrack(el.dataset.v); },
  'trk-kind': (el) => { if (S.trk && !S.trk.start) { S.trk.kind = el.dataset.v; render(); } },
  'trk-go': () => { trkStart(); if (S.screen !== 'track') render(true); }, 'trk-fin': () => trkFinish(), 'trk-close': () => trkClose(), 'trk-cam': () => { if ((D.trkPh || []).length > 9) { toast(tf('picMax', { n: num(10) })); return; } camIn.click(); }, 'trk-open': () => go('track'),
  'share-act': () => openSa(S.sum.a.id),
  'film-go': (el) => filmMake(el.dataset.v), 'film-stop': () => { if (S.share && S.share.mk) { S.share.after = ''; S.share.mk.stop = true; } },
  'sh-close': () => { const s = S.share; if (s && s.mk) s.mk.stop = true; S.share = null; shareSeq++; render(true); if (s) setTimeout(() => Object.keys(Object.assign({}, s.img, s.vid)).forEach((k) => freeShare(s, k)), 500); },
  'sh-card': (el) => { const s = S.share, k = el.dataset.v; if (k === 'photo' && !s.photo) return pickPhoto('share'); if (k !== s.tpl) { s.tpl = k; shSnap(k); shState(); } },
  'sh-tool': (el) => { const s = S.share, k = el.dataset.v; if (k === 'photo') return pickPhoto('share'); s.tool = s.tool === k ? '' : k; render(true); shSnap(s.tpl); if (s.tool === 'text') { const i = document.getElementById('shTitle'); if (i) i.focus(); } },
  'sh-title': () => { const v = (document.getElementById('shTitle') || {}).value || ''; S.share.title = v; S.share.tool = ''; const a = findAct(S.share.base); if (a && !a.virt && v.trim()) { a.title = v.trim(); save(); } shRedo(); },
  'map-me': () => { if (window.BMap) BMap.recenter(); },
  'map-big': () => { S.mapBig = !S.mapBig; render(true); },
  'gps-fix': (el) => gpsFix(el.dataset.v),
  'steps-page': async () => { go('me'); S.meSub = 'steps'; S.stepDiag = null; render(); await loadStepDiag(); }, 'steps-copy': async () => { try { await navigator.clipboard.writeText(stepReport()); toast(t('copied')); } catch (e) { shareText(stepReport()); } },
  'gps-page': () => { S.detail = null; S.sum = S.screen === 'summary' ? S.sum : null; go('me'); S.meSub = 'gps'; render(); loadGpsState(); },
  'gps-test': () => gpsTestGo(), 'gps-copy': async () => { try { await navigator.clipboard.writeText(gpsReport()); toast(t('copied')); } catch (e) { shareText(gpsReport()); } },
  'mapcard-x': () => { D.mapCardOff = today(); save(); render(true); },
  'act-photo': (el) => { S.actPh = el.dataset.v; pickPhoto('act'); },
  'act-photo-x': async (el) => { const a = D.acts.find((q) => q.id === el.dataset.v); if (!a) return; const k = a.photos.splice(+el.dataset.i, 1)[0]; save(); Pics.del(k); S.actPics = null; S.view = null; render(true); },
  'car-set': (el) => { const a = D.acts.find((q) => q.id === el.dataset.id); setCar(a, el.dataset.v); haptic('success'); if (S.trAsk) { if (a.car === 'car') toast(tf('carOk_car', { g: co2Txt(a.co2) })); if (!askAll().length) S.trAsk = null; } render(true); }, 'car-all': (el) => { const L = askAll(); L.forEach((a) => setCar(a, el.dataset.v)); S.trAsk = null; haptic('success'); toast(el.dataset.v === 'car' ? tf('carOk_car', { g: co2Txt(sum(L, (a) => a.co2 || 0)) }) : t('saved')); render(true); }, 'tr-ask': () => { S.trAsk = true; render(true); }, 'tr-x': () => { S.trAsk = null; render(true); },
  'daily-open': () => { S.info = null; dailyOpen(); }, 'daily-x': () => { S.daily = null; render(true); }, 'daily-go': (el) => { S.daily = null; dailyGo(el.dataset.v || ''); }, 'daily-ok': () => { D.planOk = 2; save(); S.daily.ask = false; render(true); }, 'daily-w': (el) => { Object.assign(S.daily, { w: el.dataset.v, q: '', res: null }); render(true); const q = document.getElementById('dQ'); if (q) { q.value = ''; q.focus(); } }, 'daily-pick': (el) => dailyPick(el.dataset.v),
  'daily-day': (el) => { const d = +el.dataset.v, L = dailyDays(); D.daily.days = L.includes(d) ? L.filter((x) => x !== d) : L.concat(d); save(); render(true); }, 'daily-del': () => { D.daily = null; save(); S.daily = null; render(true); toast(t('dlGone')); },
  'stat-yes': () => statSet(true), 'stat-no': () => { D.stNo = true; save(); render(true); }, 'stat-sw': () => statSet(!(D.stat && D.stat.on)),
  'act-commute': () => { const a = D.acts.find((q) => q.id === S.detail); if (a) { a.commute = !a.commute; save(); if (Cloud.enabled) Cloud.queue(a); render(true); } },
  'hl-kg': () => setKg(),
  'act-name': () => { S.actName = !S.actName; render(true); const i = document.getElementById('actName'); if (i) i.focus(); },
  'act-name-ok': () => { const a = D.acts.find((q) => q.id === S.detail), v = ((document.getElementById('actName') || {}).value || '').trim(); if (a) { a.title = v; save(); } S.actName = false; render(true); },
  'vf-say': (el) => { if (Voice) Voice.cancel().catch(() => {}); if (TTS) TTS.stop().catch(() => {}); doVoice({ do: el.dataset.v }, el.dataset.v); },
  'vf-google': () => { Voice.googleSettings().catch(() => {}); },
  'vf-check': async () => { const r = await voiceReport(); try { await navigator.clipboard.writeText(r); toast(t('copied')); } catch (e) { shareText(r); } },
  'bg-go': () => { S.bgAsk = false; render(true); autoGpsOn().then(loadDet).then(() => { if (S.meSub === 'steps') render(true); }); }, 'bg-x': () => { S.bgAsk = false; render(true); },
  view: (el) => openView(el.dataset.g, +el.dataset.i), 'view-x': () => { S.view = null; render(true); },
  'crop-x': () => cropEnd(null), 'crop-ok': () => cropEnd(cropCut()), 'crop-ar': (el) => { S.crop.ar = +el.dataset.v; S.crop.z = 1; S.crop.x = S.crop.y = 0; render(true); },
  'post-photo-crop': async (el) => { keepBody(); const P = S.posting, u0 = P.photos[+el.dataset.v], O = P.orig = P.orig || new Map(), o = O.get(u0) || u0, u = await cropAsk(o, 0.8, [0.8, 1, 1.5]), i = P.photos.indexOf(u0); if (u && S.posting === P && i >= 0) { O.set(u, o); P.photos[i] = u; P.touch = true; } render(true); },
  'post-map': () => { keepBody(); S.posting.noMap = !S.posting.noMap; S.posting.touch = true; render(true); },
  'feed-again': (el) => { if (el.dataset.v) loadGroupTab(); else loadFeed(); }, 'chats-again': () => { S.dmchats = null; render(true); Chat.loadChats(); },
  'map-3d': () => { D.settings.map3d = !D.settings.map3d; save(); if (D.settings.map3d) toast(t('map3dH')); render(true); },
  'map-look': () => { if (D.settings.map3d && !(BMap.cur && BMap.cur.key === 'track')) { D.settings.map3d = false; save(); render(true); return; } const k = Object.keys(MAP_ST), n = k[(k.indexOf(D.settings.mapLook || 'std') + 1) % k.length]; D.settings.mapLook = n; save(); toast(t('ms_' + n)); render(true); },
  'sh-photo': () => pickPhoto('share'),
  'sh-map': (el) => { S.share.map = el.dataset.v; shRedo(); },
  'sh-fmt': () => { S.share.fmt = S.share.fmt === 'story' ? 'post' : 'story'; shRedo(['map', 'live', 'fly', 'city', 'map3', 'night', 'poster', 'photo', 'meadow']); },
  'sh-col': (el) => { S.share.col = el.dataset.v; shRedo(); },
  'sh-gift': () => { S.share.gift = !S.share.gift; shRedo(); },
  'sh-st': (el) => { const s = S.share; s.st[el.dataset.v] = !s.st[el.dataset.v]; shRedo(); },
  'nr-go': (el) => { const v = el.dataset.v; if (v === 'on') { S.bgAsk = true; render(true); return; } S.share = null; shareSeq++; S.detail = null; S.day = null; go('me'); A['me-sub']({ dataset: { v: v === 'hid' ? 'settings' : 'gps' } }); },
  'sh-zone': () => { const a = findAct(S.share.id); if (!a || !a.pts || !a.pts.length) return; zones().push({ la: a.pts[0][0], lo: a.pts[0][1], r: ZONE_R }); save(); toast(t('zoneAdded')); shRedo(); },
  'sh-to': (el) => { const v = el.dataset.v, s = S.share; if (v === 'page') return A['post-new']({ dataset: { v: s.id } }); if (v === 'chat') return A['send-act']({ dataset: { v: s.id } }); if (!filmThen(v)) sendShare(v); },
  score: () => { S.scoreOpen = !S.scoreOpen; render(true); },
  breathe: () => { S.breathe = true; S.bt = 0; render(true); },
  'breathe-close': () => { S.breathe = false; render(true); },
  report: () => openReport(), 'report-close': () => { S.report = null; render(true); },
  photo: () => { const n = document.getElementById('rNote'); if (n && S.report) S.report.note = n.value; photoIn.click(); },
  'report-cat': (el) => { const n = document.getElementById('rNote'); if (n) S.report.note = n.value; S.report.cat = el.dataset.v; render(true); },
  'report-send': () => sendReport(),
  more: (el) => { S.more = el.dataset.v; render(true); }, 'up-open': () => { S.up = true; render(true); }, 'up-x': () => { S.up = null; render(true); }, 'up-other': () => { S.upN = (S.upN || 0) + 1; render(true); }, 'more-x': () => { S.more = null; render(true); },
  ins: (el) => { S.more = null; S.insTab = el.dataset.v; render(); if (S.insTab === 'ranks' && Cloud.enabled) loadRk(); },
  range: (el) => { S.range = el.dataset.v; render(true); if (Cloud.enabled) loadBoard(); },
  'rank-kind': (el) => { S.rankKind = el.dataset.v; render(true); if (Cloud.enabled) loadBoard(); },
  'hist-kind': (el) => { S.histKind = el.dataset.v; render(true); },
  'hist-more': () => { S.histDays += 60; render(true); },
  'day-open': (el) => { S.day = el.dataset.v; render(true); loadHides(); },
  'day-close': () => { S.day = null; render(true); },
  'cal-m': (el) => { S.calM = Math.min(0, (S.calM || 0) + (+el.dataset.v)); render(true); },
  consent: async () => { D.settings.shareGuardian = true; save(); try { await cloudSync(); } catch (e) {} render(true); },
  'share-code': () => shareText(tf('codeShare', { code: D.cloud.code, link: joinLink('s') })),
  info: (el) => { S.info = el.dataset.v; render(true); }, 'info-close': () => { S.info = null; render(true); }, noop: () => {},
  'id-edit': () => { S.idEdit = !S.idEdit; S.idMsg = ''; render(true); },
  'id-save': async () => { const v = (document.getElementById('idInput') || {}).value || ''; try { await Cloud.setHandle(v); S.idEdit = false; toast(t('idSaved')); }
    catch (e) { const m = String(e.message); S.idMsg = m.includes('taken') ? t('idTaken') : m.includes('name_reserved') ? t('idRes') : m.includes('format') ? t('idRules') : t('cloudErr'); } render(true); },
  'id-share': () => shareText(tf('idShareText', { id: '@' + (D.cloud.handle || ''), url: getUrl() })),
  'pgs-find': () => loadPages(),
  'pgs-follow': async (el) => { const x = (Array.isArray(S.pagesL) ? S.pagesL : [])[+el.dataset.v]; if (!x || x.busy) return; const on = !x.i_follow, set = (v) => { x.i_follow = v; x.followers = Math.max(0, +x.followers + (v ? 1 : -1)); }; x.busy = true; set(on); render(true); haptic('light');
    try { await (x.sort === 'group' ? Cloud.groupFollow(x.id, on) : Cloud.personFollow(x.id, on)); loadFeed(); } catch (e) { set(!on); gErr(e); } x.busy = false; render(true); },
  'ppl-search': async () => { S.pplQ = ((document.getElementById('pplQ') || {}).value || '').trim(); if (S.pplQ.length < 2) { S.found = null; render(true); return; }
    if (eggWord(EGG_FIND, S.pplQ)) egg(11);
    S.pplBusy = true; render(true);
    try { S.found = await Cloud.search(S.pplQ); } catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } S.pplBusy = false; render(true); const q = document.getElementById('pplQ'); if (q) q.value = S.pplQ; },
  'cloud-new-q': () => { S.newSure = true; render(true); },
  'cloud-new': async () => { S.newSure = false; Cloud.startOver(); await handIn(); S.friends = S.reqs = S.feedList = S.groups = S.chs = null; await cloudSync(); loadPeople(); checkServer(); setupPush(true); toast(t('done')); },
  'ppl-open': (el) => { openPerson(el.dataset.v, el.dataset.n); },
  'av-zoom': (el) => { S.avZoom = { i: +(el.dataset.v || 0) }; render(true); const b = document.getElementById('avCar'); if (b) { const x = b.children[S.avZoom.i]; if (x) x.scrollIntoView({ inline: 'start', block: 'nearest' }); } },
  'av-zoom-close': () => { S.avZoom = null; render(true); },
  'p-day': (el) => { S.pDay = S.pDay === el.dataset.v ? null : el.dataset.v; render(true); },
  'prof-more': () => { S.personMore = !S.personMore; render(true); },
  'p-open': () => { S.pOpen = !S.pOpen; render(true); },
  'bell': () => openBell(),
  'bell-close': () => closeBell(),
  'push-check': () => pushCheck(),
  'open-notif-settings': () => openSettings('notifications'),
  'open-app-settings': () => openSettings('app'),
  'push-copy': async () => { try { await navigator.clipboard.writeText(JSON.stringify(S.pushDiag, null, 1)); toast(t('copied')); } catch (e) { toast(t('cloudErr')); } },
  'notif-go': (el) => { const n = (S.notifs || [])[+el.dataset.v]; if (n) notifGo(n); },
  'dm-open': (el) => openDm(el.dataset.v, el.dataset.n),
  'dm-close': () => closeDm(),
  'nudge-care': async (el) => { const id = el.dataset.v, w = el.dataset.w; try { await Cloud.nudgeCare(id, w); S.nudged2 = id + w; toast(t('nudgeSent')); haptic('success'); } catch (e) { toast(t(String(e.message).includes('too_many') ? 'nudgeWait' : 'cloudErr')); } render(true); },
  'nudge': async (el) => { const id = el.dataset.v; try { await Cloud.nudge(id); S.nudged = id; toast(t('nudgeSent')); haptic('success'); }
    catch (e) { toast(t(String(e.message).includes('too_many') ? 'nudgeWait' : String(e.message).includes('not_guardian') ? 'cloudErr' : e.network ? 'netErr' : 'cloudErr')); } render(true); },
  'chx-with': async (el) => { const id = el.dataset.v; S.person = null; S.chNew = { type: 'together', grp: '', inv: [id] }; render(true); if (!Array.isArray(S.friends)) await loadPeople(); render(true); },
  'vis-photo': () => { D.settings.vis = Object.assign({}, D.settings.vis, { photo: profVis().photo === 'friends' ? 'nobody' : 'friends' }); save(); render(true); cloudSync(); },
  'vis-stats': () => { D.settings.vis = Object.assign({}, D.settings.vis, { stats: profVis().stats === 'friends' ? 'nobody' : 'friends' }); save(); render(true); cloudSync(); },
  'vis-phone': () => { const on = (D.settings.vis || {}).phone === 'friends'; D.settings.vis = Object.assign({}, D.settings.vis, { phone: on ? 'nobody' : 'friends' }); save(); render(true); cloudSync(); },
  'phone-save': () => { const v = phoneTxt((document.getElementById('phoneIn') || {}).value);
    if (v && !/^\+?[0-9 ()-]{6,24}$/.test(v)) { toast(t('phoneBad')); return; } D.profile.phone = v; save(); toast(t('phoneSaved')); render(true); cloudSync(); if (D.settings.phoneFind) conMe(!!v); },
  'ppl-close': () => { S.person = null; S.prof = null; S.profPosts = null; S.profActs = null; S.avZoom = false; render(true); },
  'ppl-req-guardme': (el) => peopleReq(el.dataset.v, 'guard_me'),
  'ppl-req-guardyou': (el) => peopleReq(el.dataset.v, 'guard_you'),
  'req-yes': async (el) => { try { await Cloud.answer(el.dataset.v, true); if (el.dataset.g) await Cloud.request(el.dataset.g, 'guard_me').catch(() => {}); toast(t(el.dataset.g ? 'bothOk' : 'reqAccepted')); haptic('success'); } catch (e) { toast(t(String(e.message).includes('circle_full') ? 'circleFull' : 'cloudErr')); } S.person = null; refreshPeople(); },
  'req-no': async (el) => { try { await Cloud.answer(el.dataset.v, false); } catch (e) {} refreshPeople(); },
  'req-cancel': async (el) => { try { await Cloud.cancelReq(el.dataset.v); } catch (e) {} refreshPeople(); },
  'ppl-block-ask': (el) => { S.blockAsk = el.dataset.v; render(true); },
  'ppl-block': async (el) => { try { await Cloud.block(el.dataset.v); toast(t('blocked')); } catch (e) { toast(t('cloudErr')); } S.person = null; S.found = (S.found || []).filter((x) => x.user_id !== el.dataset.v); refreshPeople(); },
  'post-menu': (el) => { S.postMenu = S.postMenu === el.dataset.v ? null : el.dataset.v; render(true); },
  'post-del': async (el) => { const p = findPost(el.dataset.v), ph = p && p.photo; try { await Cloud.postDelete(el.dataset.v); if (ph) Cloud.postsRemoved().catch((e) => { if (e.status === 404) Cloud.postMediaDelete(ph).catch(() => {}); }); toast(t('goneToast')); } catch (e) { toast(t('cloudErr')); } S.postMenu = null; S.post = null; if (Array.isArray(S.mePosts)) S.mePosts = S.mePosts.filter((x) => x.id !== el.dataset.v); if (Array.isArray(S.profPosts)) S.profPosts = S.profPosts.filter((x) => x.id !== el.dataset.v); render(true); loadFeed(); if (S.group) loadGroupTab(); if (S.gp) gpOpen(S.gp.id); },
  'post-vis': async (el) => { const v = el.dataset.w; try { await Cloud.postVisibility(el.dataset.v, v); eachPost(el.dataset.v, (x) => { x.visibility = v; }); toast(t('vis_' + v)); } catch (e) { toast(t('cloudErr')); } S.postMenu = null; render(true); },
  'post-report': (el) => { S.postMenu = null; S.rep = { target: 'post', id: el.dataset.v }; render(true); },
  'grp-report': (el) => { S.rep = { target: 'group', id: el.dataset.v }; render(true); },
  'prof-report': (el) => { S.rep = { target: 'profile', id: el.dataset.v }; render(true); },
  'rep-x': () => { S.rep = null; render(true); },
  'rep-go': async (el) => { const r = S.rep; S.rep = null; render(true); try { await Cloud.reportContent(r.target, r.id, el.dataset.v); toast(t('reportThanks')); } catch (e) { toast(t('cloudErr')); } },
  'post-re': async (el) => { S.posting = { ro: el.dataset.v, grp: '', body: '', vis: 'friends', photos: [] }; render(true); await postingReady(); },
  'post-pick': (el) => { keepBody(); if (el.dataset.off) { toast(t('visNeedPage')); return; } S.posting.vis = el.dataset.v; S.posting.grp = ''; render(true); },
  'post-photo': () => { keepBody(); pickPhoto('post'); },
  'post-photo-x': (el) => { keepBody(); const P = S.posting, i = +el.dataset.v; P.photos.splice(i, 1); if (i < (P.ra || 0)) P.ra--; P.touch = true; S.stSel = null; render(true); },
  'pg-zoom': (el) => gridZoom(+el.dataset.v), 'my-page': () => { const from = { s: S.screen, m: S.meSub, tg: S.togTab }; S.person = null; S.info = null; if (S.screen !== 'together') go('together', true); S.soc = 'me'; S.meBack = from; A['tog-tab']({ my: 1, dataset: { v: 'feed' } }); },
  'mini-small': () => { S.miniS = true; haptic('light'); render(true); }, 'mini-big': () => { S.miniS = false; haptic('light'); render(true); },
  'page-edit': () => { const g = S.myPage || {}; S.pageEdit = { pub: !!g.public, bio: g.bio || '', name: D.profile.name || '', h: D.cloud.handle || '' }; render(true); },
  'page-edit-x': () => { S.pageEdit = null; render(true); },
  'page-pub': () => { pageKeep(); S.pageEdit.pub = !S.pageEdit.pub; render(true); },
  'page-photos': () => { S.pageEdit = null; S.person = null; go('me'); S.meSub = 'photos'; render(); },
  'page-save': async () => { const E = S.pageEdit; pageKeep(); if (!E.name.trim()) { toast(t('pgNameNo')); return; } if (E.name.trim() !== D.profile.name && Cloud.enabled && !E.busy) { E.busy = true; const free = await Cloud.nameFree(E.name.trim(), 'person').catch(() => true); E.busy = false; if (free === false) { toast(t('pgNameRes')); return; } } D.profile.name = E.name.trim().slice(0, 24); save(); E.busy = true; render(true);
    const h = (E.h || '').trim().replace(/^@/, '').toLowerCase(); if (h && h !== D.cloud.handle) { try { await Cloud.setHandle(h); D.cloud.handle = h; save(); } catch (e) { const m = String(e.message); E.busy = false; E.hm = t(m.includes('taken') ? 'idTaken' : m.includes('name_reserved') ? 'idRes' : m.includes('format') ? 'idRules' : 'cloudErr'); render(true); return; } } E.hm = '';
    try { await cloudSync(); await Cloud.pageSave(E.pub, E.bio); S.pageEdit = null; toast(t('pageSaved')); if (S.person === D.cloud.uid) await openPerson(D.cloud.uid, D.profile.name); else await loadMe(); }
    catch (e) { E.busy = false; toast(t(String(e.message).includes('suspended') ? 'suspendedT' : String(e.message).includes('adults') ? 'pageNoAge' : 'cloudErr')); render(true); } },
  'page-share': () => shareText(tf('pageShareText', { id: '@' + (D.cloud.handle || ''), link: JOIN_URL + '?t=p&h=' + encodeURIComponent(D.cloud.handle || '') + '&l=' + D.lang })),
  // "friend and Guardian": added as a friend, and asked to look after my garden; my activities open only when they say yes
  'pg-guard': async (el) => { const id = el.dataset.v; if (S.fwBusy) return; S.fwBusy = true; haptic('light');
    try { const v = await Cloud.personFollow(id, true); if (S.page && S.page.user_id === id) S.page.rel = v; await Cloud.request(id, 'guard_me'); toast(t('bothOk')); haptic('success'); }
    catch (e) { const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('not_found') ? 'reqNotFound' : e.network ? 'netErr' : 'cloudErr')); } S.fwBusy = false; if (S.person === id) openPerson(id, S.personName); refreshPeople(); },
  'pg-follow': async (el) => { const id = el.dataset.v, r = el.dataset.r || relOf(id), on = r === 'none'; if (S.fwBusy) return;
    if (r === 'friend' && !el.dataset.yes && S.person !== id) { openPerson(id, ''); S.unfriendAsk = id; render(true); return; } if (r === 'friend' && !el.dataset.yes) { S.unfriendAsk = id; render(true); return; }   // leaving a friend closes things for both: asked once
    S.fwBusy = true; S.unfriendAsk = null; haptic('light'); const mark = (v) => { const g = S.page && S.page.user_id === id ? S.page : null, was = g && g.rel; if (g) { const c = (x) => (x === 'friend' || x === 'follow' ? 1 : 0); if (g.friends != null) g.friends = Math.max(0, +g.friends + c(v) - c(was || 'none')); if (g.followers != null) g.followers = Math.max(0, +g.followers + c(v) - c(was || (g.i_follow ? 'follow' : 'none'))); g.rel = v; g.i_follow = !!c(v); } const f = (Array.isArray(S.found) ? S.found : []).find((x) => x.user_id === id); if (f) f.relation = v; };
    try { const v = await Cloud.personFollow(id, on); mark(v); toast(tf({ friend: 'fwOkFriend', follow: 'fwOk', sent: 'reqSentToast', none: 'fwOff' }[v] || 'done', { name: '' })); if (v === 'friend') haptic('success'); }
    catch (e) { const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : /not_found|not_public/.test(m) ? 'reqNotFound' : e.network ? 'netErr' : 'cloudErr')); }
    S.fwBusy = false; render(true); if (S.person === id) openPerson(id, S.personName); loadFeed(); refreshPeople(); }, 'unf-no': () => { S.unfriendAsk = null; render(true); },
  'fl-open': async (el) => { const w = el.dataset.v; S.fList = { which: w, list: null }; render(true); let L = []; try { L = await Cloud.followList(w); } catch (e) { toast(t('cloudErr')); } if (S.fList && S.fList.which === w) { S.fList.list = L || []; render(true); } },
  'fl-x': () => { S.fList = null; render(true); },
  'fl-rm': async (el) => { try { await Cloud.personFollow(el.dataset.v, false); await Cloud.followerRemove(el.dataset.v); S.fList.list = S.fList.list.filter((x) => x.user_id !== el.dataset.v); if (S.page) { S.page.followers = Math.max(0, S.page.followers - 1); if (S.page.friends) S.page.friends--; } refreshPeople(); } catch (e) { toast(t('cloudErr')); } render(true); },
  'mod-note-x': () => { S.modNote = null; render(true); },
  'mod-keep': (el) => modDo(+el.dataset.v, 'keep', null),
  'mod-ask': (el) => { S.modAsk = { i: +el.dataset.v, act: el.dataset.w }; render(true); },
  'mod-no': () => { S.modAsk = null; render(true); },
  'mod-yes': () => { const w = ((document.getElementById('modWhy') || {}).value || '').trim(); if (!w) { toast(t('modWhy')); return; } modDo(S.modAsk.i, S.modAsk.act, w); },
  'post-cheer': async (el) => { const p = findPost(el.dataset.v); if (!p) return; const on = !p.cheered, set = (v) => eachPost(p.id, (x) => { if (!!x.cheered !== v) { x.cheered = v; x.cheers = Math.max(0, +x.cheers + (v ? 1 : -1)); } }); set(on); render(true); haptic('light');
    try { await Cloud.cheerPost(p.id); } catch (e) { set(!on); toast(t('cloudErr')); render(true); } },
  'post-open': (el) => openPost(el.dataset.v),
  'post-close': () => { S.post = null; S.onePost = null; S.comments = null; S.cmtTo = null; render(true); },
  'cmt-send': async () => { const i = document.getElementById('cmtIn'), v = (i && i.value || '').trim(), to = S.cmtTo; if (!v || !S.post) return; i.value = ''; S.cmtTo = null;
    if (Array.isArray(S.comments)) { S.comments = S.comments.concat({ id: 'tmp', author: D.cloud.uid, name: D.profile.name || t('you'), body: v, created_at: new Date().toISOString(), mine: true, parent: to && (to.p || to.id) }); if (to) (S.cmtOpen || (S.cmtOpen = {}))[to.p || to.id] = true; render(true); }
    try { await Cloud.comment(S.post, v, to && to.id); S.comments = await Cloud.comments(S.post); eachPost(S.post, (p) => { p.comments = S.comments.length; p.last_comment = { name: D.profile.name || t('you'), body: v }; }); haptic('light'); }
    catch (e) { if (Array.isArray(S.comments)) S.comments = S.comments.filter((c) => c.id !== 'tmp'); toast(t(String(e.message).includes('too_many') ? 'tooManyTries' : 'cloudErr')); } render(true); },
  'cmt-emo': (el) => { const i = document.getElementById('cmtIn'); if (i) { i.value += el.dataset.v; i.focus(); } },
  'cmt-reply': (el) => { const c = (S.comments || []).find((x) => x.id === el.dataset.v); S.cmtTo = { id: el.dataset.v, n: el.dataset.n, p: c && c.parent }; render(true); const i = document.getElementById('cmtIn'); if (!i) return; if (c && c.parent && c.handle && !c.mine && !i.value.trim()) i.value = '@' + c.handle + ' '; i.focus(); },
  'cmt-more': (el) => { const o = S.cmtOpen || (S.cmtOpen = {}); o[el.dataset.v] = !o[el.dataset.v]; render(true); },
  'cmt-unreply': () => { S.cmtTo = null; render(true); },
  'cmt-like': async (el) => { const c = (S.comments || []).find((x) => x.id === el.dataset.v); if (!c) return; const fl = () => { c.liked = !c.liked; c.likes = Math.max(0, +c.likes + (c.liked ? 1 : -1)); render(true); }; fl(); haptic('light'); try { await Cloud.commentLike(c.id); } catch (e) { fl(); toast(t('cloudErr')); } },
  'post-likers': async (el) => { S.likers = { id: el.dataset.v, list: null }; render(true); let L = []; try { L = await Cloud.postLikers(el.dataset.v) || []; } catch (e) { toast(t('cloudErr')); } if (S.likers) { S.likers.list = L; render(true); loadFaces(L.map((x) => x.user_id)); } },
  'likers-x': () => { S.likers = null; render(true); },
  'post-send-to': (el) => { const p = findPost(el.dataset.v), o = p && p.orig && !p.orig.gone ? p.orig : p; if (!o) return; const X = o.extra || {}; shareCard(X.n > 1 ? { t: 'sum', n: X.title || tf('cardActsN', { n: num(X.n) }), km: +o.km, c: +o.co2_kg || 0, m: X.n, d: Date.parse(o.created_at) } : { t: 'act', k: o.kind, km: +o.km, s: o.seconds || 0, c: +o.co2_kg || 0, d: Date.parse(o.created_at) }); },
  'more-posts': (el) => morePosts(el.dataset.v),
  'cmt-del': async (el) => { try { await Cloud.commentDelete(el.dataset.v); S.comments = await Cloud.comments(S.post); } catch (e) { toast(t('cloudErr')); } render(true); },
  'cmt-report': (el) => { S.rep = { target: 'comment', id: el.dataset.v }; render(true); },
  'post-new': async (el) => { const mv = S.share ? MV_OF[S.share.tpl] || '' : ''; S.stSel = null; { const a = el.dataset.v && findAct(el.dataset.v), k = a && draftKey({ id: a.id, grp: el.grp || S.group || '' }); if (k && drafts2().some((x) => x.k === k)) { if (S.share) { S.share = null; shareSeq++; } return draftOpen(k, mv); } } const own = S.share && S.share.tpl === 'photo' && !isYoung() ? S.share.photo : null; if (S.share) { S.share = null; shareSeq++; } const P = S.posting = { id: el.dataset.v, grp: el.grp || S.group || '', body: '', vis: D.settings.postVis || 'friends', photos: own ? [own] : [], noMap: false, ra: 0, mv }; render(true);
    const a = findAct(P.id); if (a && !isYoung()) { const L = await actPhotos(a); if (S.posting === P && L.length) { const b = L.map((x) => x.big).filter((u) => u !== own); P.photos = P.photos.concat(b).slice(0, 6); keepBody(); render(true); } } await postingReady(); },
  'posting-close': () => postLeave(),
  'post-send': async () => { const P = S.posting, a = P.ro ? null : findAct(P.id); keepBody(); if (!a && !P.ro && !P.photos.length && !P.body.trim()) { toast(t('postEmpty')); return; } const sel = document.getElementById('postTo'); { const v = ((sel && sel.value) || (P.page ? P.grp + '|page' : '')).split('|'); P.grp = v[0]; P.page = v[1] === 'page'; } P.busy = true; render(true);
    try { const photos = []; if (P.photos.length) P.ar = await ratioOf(P.photos[0]); for (const u of P.photos) photos.push(await Cloud.uploadPost(await (await fetch(u)).blob()));
      const base = { group_id: P.grp || null, visibility: P.grp ? 'friends' : P.vis, body: P.body.trim(), ...(P.page ? { as_page: true } : {}) };
      await Cloud.post(P.ro ? Object.assign(base, { reshare_of: P.ro }) : !a ? Object.assign(base, { photos, ...(photos.length ? { extra: { ar: P.ar || 0.8 } } : {}) }) : Object.assign(base, { photos, extra: { gain: a.gain || 0, steps: a.steps || 0, ...(a.list ? { n: a.n, title: a.title, from: a.from, to: a.to, items: Object.entries(a.by).map(([kind, km]) => ({ kind, km: +km.toFixed(2) })), ...(postSk(a) ? { sk: postSk(a) } : {}) } : {}), ...(a.part ? { part: true } : {}), ...(!a.list && a.title ? { name: a.title.slice(0, 40) } : {}), ...(P.noMap || isYoung() ? { nomap: 1 } : P.mv ? { mv: P.mv } : {}), ...(photos.length ? { ar: P.ar || 0.8, ra: P.ra || 0 } : {}) }, kind: a.kind, km: +a.km.toFixed(3), seconds: Math.round(a.secs), co2_kg: +(a.co2 || 0).toFixed(3), estimated: !!a.est, commute: !!a.commute, route: postRoute(a) }));
      if (P.dk) draftDrop(P.dk);
      if (!P.grp && !P.ro) { D.settings.postVis = P.vis; save(); }
      S.posting = null; S.detail = null; S.day = null; S.post = null; S.person = null; S.feedEnd = false; toast(t(P.ro ? 'resharedT' : 'posted')); haptic('success'); if (P.page) { if (S.gp) gpOpen(P.grp); else render(true); loadFeed(); return; } go('together'); S.togTab = P.grp ? 'chats' : 'feed'; if (P.grp) { S.group = P.grp; S.gTab = 'feed'; loadGroupTab(); } loadFeed(); }
    catch (e) { P.busy = false; const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('suspended') ? 'suspendedT' : m.includes('page_not_public') ? 'visNeedPage' : 'cloudErr')); render(true); } },
  'ginv-yes': async (el) => { try { await Cloud.groupAnswer(el.dataset.v, true); toast(t('reqAccepted')); } catch (e) { toast(t('cloudErr')); } loadGroups(); },
  'ginv-no': async (el) => { try { await Cloud.groupAnswer(el.dataset.v, false); } catch (e) {} loadGroups(); },
  'g-new': () => { S.gNew = !S.gNew; render(true); },
  'g-create': async () => { const name = ((document.getElementById('gName') || {}).value || '').trim(); if (name.length < 2) { toast(t('groupName')); return; }
    try { const id = await Cloud.groupCreate(name, (document.getElementById('gAbout') || {}).value || '', (document.getElementById('gVis') || {}).value || 'invite'); S.gNew = false; await loadGroups(); S.group = id; S.gTab = 'members'; loadGroupTab(); toast(t('groupMade')); }
    catch (e) { toast(t(String(e.message).includes('too_many') ? 'tooManyTries' : String(e.message).includes('name_reserved') ? 'gNameRes' : 'cloudErr')); } render(true); },
  'g-code-look': () => lookGroupCode((document.getElementById('gCode') || {}).value || ''),
  'g-link-share': () => { const c = S.gLink && S.gLink[S.group]; const g = (S.groups || []).find((x) => x.id === S.group); if (c) Chat.share(tf('gLinkShareText', { g: g ? g.name : '', url: groupLinkUrl(c) })); },
  'g-link-copy': async () => { const c = S.gLink && S.gLink[S.group]; try { await navigator.clipboard.writeText(groupLinkUrl(c)); toast(t('copied')); } catch (e) { toast(t('cloudErr')); } },
  'g-link-new': async () => { try { const c = await Cloud.groupLinkNew(S.group); S.gLink = Object.assign({}, S.gLink, { [S.group]: c }); toast(t('gLinkRenewed')); } catch (e) { toast(t('cloudErr')); } render(true); },
  'g-search': async () => { const q = ((document.getElementById('gQ') || {}).value || '').trim(); if (looksLikeCode(q) && (await lookGroupCode(q, !/[?&]c=/.test(q))) !== false) return; if (q.length < 2) return; try { S.gFound = await Cloud.groupSearch(q); } catch (e) { toast(t('cloudErr')); } render(true); },
  'g-join': async (el) => { try { await Cloud.groupJoin(el.dataset.v); toast(t('reqAccepted')); S.gFound = (S.gFound || []).map((g) => g.id === el.dataset.v ? Object.assign({}, g, { joined: true }) : g); } catch (e) { toast(t('cloudErr')); } loadGroups(); },
  'g-open': (el) => { const g = [].concat(S.gchats || [], S.groups || []).find((x) => x.id === el.dataset.v); Chat.open('g', el.dataset.v, g ? g.name : '', { sub: g ? tf('nMembers', { n: num(+g.members) }) : '' }); },
  'g-chat': () => { const g = (S.groups || []).find((x) => x.id === S.group); S.group = null; Chat.open('g', g.id, g.name, { sub: tf('nMembers', { n: num(+g.members) }) }); },
  'g-close': () => { S.group = null; chatPoll(false); render(true); loadGroups(); },
  'g-tab': (el) => { S.gTab = el.dataset.v; render(true); loadGroupTab(); },
  'chat-send': async () => { const i = document.getElementById('chatIn'), v = (i && i.value || '').trim(); if (!v || !S.group) return; i.value = '';
    try { await Cloud.send(S.group, v); } catch (e) { toast(t(String(e.message).includes('too_many') ? 'tooManyTries' : 'cloudErr')); } loadGroupTab(); },
  'msg-del': async (el) => { try { await Cloud.messageDelete(el.dataset.v); } catch (e) { toast(t('cloudErr')); } loadGroupTab(); },
  'msg-report': async (el) => { try { await Cloud.reportContent('message', el.dataset.v); toast(t('reportThanks')); } catch (e) { toast(t('cloudErr')); } },
  'g-invite': async (el) => { try { await Cloud.groupInvite(S.group, el.dataset.v); toast(t('invited')); } catch (e) { toast(t('cloudErr')); } },
  'g-kick': async (el) => { try { await Cloud.groupRemove(S.group, el.dataset.v); } catch (e) { toast(t('cloudErr')); } loadGroupTab(); },
  'g-admin': async (el) => { try { await Cloud.groupSetAdmin(S.group, el.dataset.v, el.dataset.k === '1'); } catch (e) { toast(t('cloudErr')); } loadGroupTab(); },
  'g-leave-ask': () => { S.gLeaveAsk = true; render(true); },
  'g-leave': async () => { try { await Cloud.groupLeave(S.group); toast(t('gLeft')); } catch (e) { toast(t('cloudErr')); } S.group = null; chatPoll(false); loadGroups(); },
  'chx-new': async (el) => { S.chNew = { type: 'together', grp: el.dataset.v || '', inv: [] }; S.group = null; chatPoll(false); render(true);
    if (!Array.isArray(S.friends)) await loadPeople(); if (!Array.isArray(S.groups)) await loadGroups(); render(true); },
  'chn-type': (el) => { const N = S.chNew; N.title = (document.getElementById('chTitle') || {}).value || ''; N.kind = (document.getElementById('chKind') || {}).value || ''; N.inv = [...document.querySelectorAll('.chF:checked')].map((x) => x.value); N.type = el.dataset.v; render(true); },
  'chn-close': () => { S.chNew = null; render(true); },
  'rem-open': (el) => { const c = findCh(el.dataset.v); if (c) openRemind(c, false); },
  'rem-t': (el) => { const m = +el.dataset.v, R = S.remFor; R.offs = R.offs.includes(m) ? R.offs.filter((x) => x !== m) : R.offs.concat(m); render(true); },
  'rem-close': () => { S.remFor = null; render(true); },
  'rem-save': async () => { const R = S.remFor; const r = await setReminders(R.c, R.offs); S.remFor = null;
    toast(t({ ok: 'remSaved', off: 'remOff', past: 'remPast', denied: 'notifDenied', web: 'remSaved', err: 'cloudErr' }[r])); render(true); },
  'cal-add': (el) => { const c = findCh(el.dataset.v) || (S.remFor && S.remFor.c); if (c) addToCalendar(c); },
  'chn-go': async () => { const N = S.chNew, v = (id) => (document.getElementById(id) || {}).value || '';
    const o = { type: N.type, title: v('chTitle').trim(), kind: v('chKind'), group_id: v('chGroup'), invitees: [...document.querySelectorAll('.chF:checked')].map((x) => x.value) };
    if (o.title.length < 2) { toast(t('chName')); return; }
    if (N.type === 'together') { const w = v('chWhen'); if (!w) { toast(t('chWhen')); return; } if (new Date(w).getTime() < Date.now() + 5 * 6e4) { toast(t('chPast')); return; } o.meet_at = new Date(w).toISOString(); o.meet_place = v('chPlace').trim(); o.ends_at = new Date(new Date(w).getTime() + 864e5).toISOString(); }
    else { o.goal_km = Math.max(1, Math.min(10000, +v('chGoal') || 0)); const e = v('chEnd'); if (!e || !o.goal_km) { toast(t('chGoal')); return; } if (new Date(e + 'T23:59:00').getTime() < Date.now()) { toast(t('chPast')); return; } o.ends_at = new Date(e + 'T23:59:00').toISOString(); }
    N.busy = true; render(true);
    try { const nid = await Cloud.challengeCreate(o); D.chJoinedOnce = true; save(); S.chNew = null; toast(t('chMade')); haptic('success'); confetti(); go('together'); S.togTab = 'ranks'; S.chs = null; await loadChallenges(); const c = findCh(nid); if (c && c.type === 'together') openRemind(c, true); }
    catch (e) { N.busy = false; const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('challenges_check') ? 'chTooLong' : m.includes('past_date') ? 'chPast' : 'cloudErr')); render(true); } },
  'chx-yes': async (el) => { const id = el.dataset.v; try { await Cloud.challengeAnswer(id, true); D.chJoinedOnce = true; save(); toast(t('reqAccepted')); haptic('success'); } catch (e) { toast(t('cloudErr')); } await loadChallenges(); const c = findCh(id); if (c && c.my_status !== 'invited' && chWhen(c) > Date.now()) openRemind(c, true); },
  'chx-no': async (el) => { try { await Cloud.challengeAnswer(el.dataset.v, false); } catch (e) {} loadChallenges(); },
  'chx-del': async (el) => { const c = findCh(el.dataset.v); if (c) setReminders(c, []).catch(() => {}); try { await Cloud.challengeDelete(el.dataset.v); } catch (e) { toast(t('cloudErr')); } loadChallenges(); },
  'chx-open': async (el) => { S.chBoard = 'loading'; render(true); try { S.chBoard = await Cloud.challengeBoard(el.dataset.v); } catch (e) { S.chBoard = null; toast(t('cloudErr')); } render(true); },
  'chb-close': () => { S.chBoard = null; render(true); },
  'join-yes': () => acceptJoin(), 'join-no': () => { S.joinAsk = null; render(true); },
  'race-share': () => { const r = (S.week || []).slice().sort((a, b) => b.steps - a.steps), i = r.findIndex((x) => x.is_me); shareText(tf('raceShareText', { n: num(myWeekSteps()), p: num(i >= 0 ? i + 1 : 1) })); },
  redeem: async (el) => { const id = +el.dataset.v; try { const code = await Cloud.redeem(id); D.codes = D.codes || {}; D.codes[id] = code; save(); haptic('success'); confetti(); }
    catch (e) { toast(t(String(e.message).includes('not_enough_km') ? 'rewardNotYet' : String(e.message).includes('used_up') ? 'rewardGone' : 'netError')); } render(true); },
  invite: async () => { D.invitedOnce = true; save(); if (Cloud.enabled && !D.cloud.code) { try { await cloudSync(); } catch (e) {} } shareText(D.cloud.code ? tf('inviteFirst', { url: getUrl(), link: joinLink('g'), id: '@' + (D.cloud.handle || '') }) : tf('inviteText', { url: getUrl() })); },
  join: async () => { const c = codeFrom((document.getElementById('joinCode') || {}).value); if (c.length < 4) return;
    try { const name = await Cloud.join(c); S.joinMsg = tf('joined', { n: name }); haptic('success'); S.circle = await Cloud.circle(); }
    catch (e) { const m = String(e.message); S.joinMsg = m.includes('own_code') ? t('ownCode') : m.includes('not_found') ? t('codeNotFound') : m.includes('too_many') ? t('tooManyTries') : m.includes('circle_full') ? t('circleFull') : t('cloudErr'); } render(true); },
  'live-rm-yes': async (el) => { const id = el.dataset.v; S.person = null; S.personMore = false; S.friends = (Array.isArray(S.friends) ? S.friends : []).map((x) => x.user_id === id ? Object.assign({}, x, { guards_me: false, i_guard: false }) : x); try { await Cloud.leave(id); S.circle = (S.circle || []).filter((x) => x.user_id !== id); if (D.prom) { D.prom.G = promG().filter((x) => x.id !== id); save(); } S.week = (S.week || []).filter((x) => x.user_id !== id); toast(t('followerRemoved')); } catch (e) { toast(t('cloudErr')); } render(true); },
  'new-code': async () => { try { await Cloud.newCode(); toast(t('codeRotated')); haptic('success'); } catch (e) { toast(t('cloudErr')); } render(true); },
  'cheer-open': (el) => { S.cheerFor = { id: el.dataset.v, name: el.dataset.n }; render(true); },
  'cheer-close': () => { S.cheerFor = null; render(true); },
  'cheer-send': async (el) => { const f = S.cheerFor; S.cheerFor = null; try { await Cloud.cheer(f.id, +el.dataset.v); cheered(); toast(tf('cheerSent', { n: f.name })); haptic('success'); } catch (e) { toast(t(String(e.message).includes('cheer_limit') ? 'cheerLimit' : 'cloudErr')); } render(true); },
  'gp-open': (el) => { S.group = null; S.gRank = null; chatPoll(false); gpOpen(el.dataset.v); }, 'gp-x': () => { S.gp = null; render(true); },
  'gp-edit': () => { const d = S.gp.d; S.gpEdit = { page: d.page || true, about: d.about || '', city: d.city || '', country: d.country || '', avatar: d.avatar || '' }; render(true); }, 'gpe-x': () => { S.gpEdit = null; render(true); }, 'gpe-page': () => { keepGp(); S.gpEdit.page = !S.gpEdit.page; render(true); }, 'gpe-photo': () => { keepGp(); pickPhoto('gp'); },
  'gpe-save': async () => { keepGp(); const E = S.gpEdit; E.busy = true; render(true); try { await Cloud.groupPageSave({ gid: S.gp.id, page: !!E.page, about: E.about || null, city: E.city || null, country: E.country || null, avatar: E.avatar || null }); S.gpEdit = null; toast(t('saved')); loadGroups(); gpOpen(S.gp.id); } catch (e) { E.busy = false; gErr(e); render(true); } },
  'gp-follow': async () => { const d = S.gp.d, on = !d.i_follow; try { await Cloud.groupFollow(d.id, on); d.i_follow = on; d.followers = Math.max(0, +d.followers + (on ? 1 : -1)); haptic('light'); loadFeed(); } catch (e) { gErr(e); } render(true); },
  'gp-join': async () => { try { await Cloud.groupJoin(S.gp.id); toast(t('joinedCh')); loadGroups(); gpOpen(S.gp.id); } catch (e) { gErr(e); } },
  'gp-post': async () => { S.posting = { id: '', grp: S.gp.id, page: true, body: '', vis: 'friends', photos: [] }; render(true); await postingReady(); },
  'gp-share': async () => { const d = S.gp.d; let link = 'https://decelio.com/breath.html'; if (d.role) { try { link = groupLinkUrl(await Cloud.groupLink(d.id)); } catch (e) {} } shareText(tf('gpShare', { n: d.name, k: num(+d.month_km, 0) }) + '\n' + link); },
  'city-go': () => cityGo(), 'city-set': (el) => { keepGp(); const E = cityHost(), c = E.found[+el.dataset.v]; E.city = c.city; E.country = c.country; E.found = null; render(true); }, 'city-x': () => { keepGp(); const E = cityHost(); E.city = E.country = ''; render(true); },
  'place-open': () => { S.placeAsk = Object.assign({}, D.place || {}); render(true); }, 'place-x': () => { S.placeAsk = null; render(true); },
  'place-save': async () => { const E = S.placeAsk; try { await Cloud.setPlace(E.city, E.country); D.place = { city: E.city, country: E.country }; save(); S.placeAsk = null; toast(t('saved')); loadRk(); } catch (e) { gErr(e); } render(true); }, 'place-off': async () => { try { await Cloud.setPlace(null, null); D.place = null; save(); S.placeAsk = null; RK().area = 'world'; loadRk(); } catch (e) { gErr(e); } render(true); },
  'duel-new': async () => { S.chNew = null; if (!Array.isArray(S.groups)) await loadGroups(); const m = (S.groups || []).filter((g) => g.role !== 'member'); if (!m.length) { toast(t('gpNotAdmin')); return; } S.duel = { mine: S.gp && S.gp.d && S.gp.d.role ? S.gp.id : m[0].id, kind: '', days: 7, q: '' }; render(true); }, 'duel-x': () => { S.duel = null; render(true); }, 'duel-un': () => { keepGp(); S.duel.other = null; render(true); },
  'duel-set': (el) => { keepGp(); const f = el.dataset.f; S.duel[f] = f === 'days' ? +el.dataset.v : el.dataset.v; render(true); }, 'duel-find': async () => { keepGp(); const E = S.duel; if ((E.q || '').trim().length < 2) return; try { E.found = ((await Cloud.groupFind(E.q.trim())) || []).filter((g) => g.id !== E.mine); } catch (e) { gErr(e); } render(true); }, 'duel-pick': (el) => { keepGp(); S.duel.other = S.duel.found[+el.dataset.v]; render(true); },
  'duel-send': async () => { keepGp(); const E = S.duel; E.busy = true; render(true); try { await Cloud.duelNew({ mine: E.mine, other: E.other.id, title: (E.title || '').trim() || null, kind: E.kind || null, days: E.days }); S.duel = null; toast(t('duSent')); haptic('success'); loadDuels(); if (S.gp) gpOpen(S.gp.id); } catch (e) { E.busy = false; gErr(e); } render(true); },
  'duel-yes': (el) => duelDo(() => Cloud.duelAnswer(el.dataset.v, true), 'duStarted'), 'duel-no': (el) => duelDo(() => Cloud.duelAnswer(el.dataset.v, false)), 'duel-cancel': (el) => duelDo(() => Cloud.duelCancel(el.dataset.v)),
  'rk-tab': (el) => { RK().tab = el.dataset.v; RK().L = null; render(true); loadRk(); }, 'rk-range': (el) => { S.range = el.dataset.v; loadRk(); }, 'rk-total': (el) => { RK().total = el.dataset.v === '1'; loadRk(); }, 'rk-area': (el) => { RK().area = el.dataset.v; loadRk(); }, 'rk-open': (el) => { RK().tab = el.dataset.v; S.insTab = 'ranks'; go('insights'); },
  'g-tog': (el) => { S.gOpen = S.gOpen === el.dataset.v ? '' : el.dataset.v; render(true); },
  acct: () => { S.acct = null; go('me'); S.meSub = 'acct'; render(); }, 'acc-no': () => { D.accNo = true; save(); render(true); }, 'acc-mode': (el) => { const X = accRead(); S.acct = { mode: el.dataset.v, mail: X.mail, pass: '' }; render(true); }, 'acc-show': () => { const X = accRead(); X.show = !X.show; render(true); },
  'acc-save': () => accSave(), 'acc-in': () => accSignIn(), 'acc-mail': () => accMail(), 'acc-code': () => accCode(), 'login-open': () => { const X = accRead(); S.acct = { mode: 'in', mail: X.mail }; S.login = true; render(true); }, 'login-x': () => { S.login = null; S.acct = { mode: 'new', mail: accRead().mail }; render(true); },
  'twin-x': () => { S.twin = null; render(true); }, 'twin-stop': () => { S.twin = null; dropTrack(); },
  'h-old': () => { S.hOld = S.hOld ? 0 : 7; render(true); }, 'h-older': () => { S.hOld += 14; render(true); },
  nlvl: (el) => { const v = el.dataset.v, SE = D.settings; SE.nlvl = v; if (v === 'calm') { SE.water = false; SE.moveOn = false; SE.autoNotify = false; } save(); render(true); scheduleReminders(false); syncNotify(); },
  'gd-go': (el) => { S.info = null; if (el.dataset.v === 'g') guardGo(); else { guardGo(); A['g-add']({ dataset: { k: 's' } }); } },
  'edit-ob': () => { S.obEdit = true; S.ob = 2; go('ob'); },
  voice: () => listen(),
  'vt-go': () => { const v = (document.getElementById('vtIn') || {}).value || ''; S.voiceText = false; render(true); handleVoice(v); },
  'vt-ex': (el) => { S.voiceText = false; render(true); handleVoice(el.dataset.v); },
  'vt-close': () => { S.voiceText = false; render(true); },
  'later-x': () => { S.later = null; render(true); }, 'later-set': () => { S.later = null; A['care-set'](); }, 'later-walk': () => { S.later = null; openTrack('walk'); }, 'later-drank': () => { S.later = null; A['water-add'](); render(true); },
  'later-go': async (el) => { const id = S.later, k = laterKind(id), v = el.dataset.v, Sy = plug('BreathSystem'); S.later = null;
    if (v === 'off') { if (k === 'move') D.settings.moveOn = false; else if (k === 'walk') D.settings.remind = false; else if (k === 'soil') D.settings.soilNote = false; else D.settings.water = false; save(); await scheduleReminders(false); }
    else if (Sy && Sy.snoozeReminder) { const e = new Date(); e.setHours(24, 0, 0, 0); await Sy.snoozeReminder(v === 'day' ? { id, until: e.getTime() } : { id, mins: +v, title: t('lt_' + k), body: t('lt_' + k + 'P') }).catch(() => {}); }
    toast(t(v === 'off' ? 'ltOffOk' : v === 'day' ? 'ltDayOk' : 'ltOk')); render(true); },
  life: () => { S.why = null; S.later = null; S.life = 1; render(true); }, 'life-x': () => { S.life = null; render(true); }, 'dry-ok': () => { D.dryOk = daysAgo(1); save(); render(true); },
  'life-set': (el) => { const v = +el.dataset.v; setRest(v, dryRun()); D.dryOk = daysAgo(1); updateSoil(); S.life = null; toast(t(v ? 'restHome' : 'lifeDone')); render(true); },
  'det-add': async (el) => { const g = (detPieces() || { L: [] }).L.find((x) => String(x.st) === el.dataset.v); if (!g || detTaken(g)) return; saveDetected({ id: 'a' + g.st, kind: g.k === 'vehicle' ? 'bike' : g.k, ts: g.st, secs: (g.en - g.st) / 1000 }); checkMissions(); checkBadges(); toast(t('detectedSaved')); haptic('success'); render(true); },
  'det-bike': (el) => A['det-add'](el), 'det-on': async () => { D.settings.auto = true; save(); const ok = await startAuto(true); if (!ok) toast(t('autoDenied')); await loadDet(); render(true); },
  'h-lost': () => { S.meSub = 'steps'; S.stepDiag = null; go('me'); S.meSub = 'steps'; render(); loadStepDiag(); },
  'h-open': (el) => { const k = el.dataset.v; S.hOpen = Object.assign({}, S.hOpen, { [k]: !(S.hOpen || {})[k] }); render(true); },
  'in-save': (el) => { const f = D.inbox.find((x) => x.id === el.dataset.v); if (!f) return; D.inbox = D.inbox.filter((x) => x !== f); saveDetected(f); checkMissions(); checkBadges(); toast(t('detectedSaved')); haptic('success'); render(true); },
  'in-drop': (el) => { D.inbox = D.inbox.filter((x) => x.id !== el.dataset.v); D.autoDel = (D.autoDel || []).concat(el.dataset.v).slice(-60); save(); render(true); },
  'in-all': () => { D.inbox.splice(0).forEach(saveDetected); checkMissions(); checkBadges(); save(); toast(t('detectedSaved')); render(true); },
  'goal-set': (el) => { D.profile.goalSteps = +el.dataset.v; setTimeout(pushWidget, 0); D.goalHint = el.dataset.w; save(); toast(t('goalUpdated')); render(true); },
  'goal-keep': (el) => { D.goalHint = el.dataset.w; save(); render(true); },
  milestone: () => { const s2 = S.sum; sendTo(D.guardians[0], tf('milestoneText', { what: s2.levelUp ? t('lv' + s2.levelUp) : s2.fresh.map((b) => t('b_' + b)).join(', ') })); },
  'g-add': (el) => { S.gFound = null; S.gfQ = ''; S.gForm = { k: el.dataset.k || 'g', name: '', rel: 'friend', via: 'whatsapp', phone: '', email: '', photo: null }; render(true); },
  'g-edit': (el) => { const list = el.dataset.k === 's' ? D.supported : D.guardians, g = list.find((x) => x.id === el.dataset.v); if (g) { S.gForm = Object.assign({ k: el.dataset.k }, g); render(true); } },
  'g-send': (el) => { const g = D.guardians.find((x) => x.id === el.dataset.v); if (g) sendTo(g, weekSummary()); },
  'send-all': () => { const g = D.guardians[0]; if (D.guardians.length === 1) sendTo(g, weekSummary()); else shareText(weekSummary()); },
  's-cheer': (el) => { const x = D.supported.find((q) => q.id === el.dataset.v); if (x) { S.cheerPick = x; render(true); } },
  'cheer-pick': (el) => { const x = S.cheerPick; S.cheerPick = null; render(true); sendTo(x, tf('cheerMsg' + el.dataset.v, { n: x.name })); cheered(); },
  'cheerpick-close': () => { S.cheerPick = null; render(true); },
  'gf-close': () => { S.gForm = null; render(true); },
  'gf-photo': () => { gfStore(); oneIn.click(); },
  'gf-rel': (el) => { gfStore(); S.gForm.rel = el.dataset.v; render(true); },
  'gf-via': (el) => { gfStore(); S.gForm.via = el.dataset.v; render(true); },
  'gf-search': async () => { S.gfQ = ((document.getElementById('gfQ') || {}).value || '').trim(); if (S.gfQ.length < 2) { S.gFound = null; render(true); return; }
    try { S.gFound = await Cloud.search(S.gfQ); } catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } render(true); const q = document.getElementById('gfQ'); if (q) q.value = S.gfQ; },
  'gf-contact': () => { S.gForm.contact = true; render(true); },
  'gf-save': () => { gfStore(); const F = S.gForm; if (!F.name.trim()) { toast(t('gNameNeeded')); return; } const list = F.k === 's' ? D.supported : D.guardians;
    const rec = { id: F.id || Date.now().toString(36), name: F.name.trim().slice(0, 30), rel: F.rel, via: F.via, phone: F.phone, email: F.email, photo: F.photo };
    const i = list.findIndex((x) => x.id === rec.id); if (i >= 0) list[i] = rec; else list.push(rec); if (F.k !== 's') D.profile.want = true; else D.profile.offer = true;
    S.gForm = null; save(); scheduleReminders(false); toast(t('saved')); haptic('success'); render(true); },
  'gf-del': () => { const F = S.gForm; if (F.k === 's') D.supported = D.supported.filter((x) => x.id !== F.id); else D.guardians = D.guardians.filter((x) => x.id !== F.id); S.gForm = null; save(); render(true); },
  'ck-on': async () => { D.settings.checkin.on = !D.settings.checkin.on; save(); const ok = await scheduleReminders(true); if (D.settings.checkin.on && !ok && native) toast(t('notifDenied')); render(true); },
  'ms-on': () => { D.settings.milestoneShare = !D.settings.milestoneShare; save(); render(true); },
  'g-rm': (el) => { S.rmAsk = el.dataset.v; render(true); },
  'g-rm-no': () => { S.rmAsk = null; render(true); },
  'g-rm-yes': (el) => { const id = el.dataset.v; if (el.dataset.k === 's') D.supported = D.supported.filter((x) => x.id !== id); else D.guardians = D.guardians.filter((x) => x.id !== id);
    S.rmAsk = null; save(); scheduleReminders(false); toast(t('removed')); render(true); },
  'sp-kind': (el) => { const m = document.getElementById('spMsg'); if (m) S.spMsg = m.value; S.spKind = el.dataset.v; render(true); },
  'sp-info': () => { const m = document.getElementById('spMsg'); if (m) S.spMsg = m.value; S.spInfo = S.spInfo === false; render(true); },
  'sp-send': () => { const m = document.getElementById('spMsg'); S.spMsg = m ? m.value : '';
    if (!S.spMsg.trim()) { toast(t('msgNeeded')); return; }
    const body = S.spMsg + (S.spInfo !== false ? '\n\n---\n' + deviceInfo() : '');
    openLink('mailto:contact@decelio.com?subject=' + encodeURIComponent('Breath ' + t('sp_' + (S.spKind || 'idea'))) + '&body=' + encodeURIComponent(body))
      .then((ok) => { if (!ok) shareText(body); toast(t('thanksFeedback')); S.spMsg = ''; render(true); }); },
  'sp-logs': () => { shareText(deviceInfo() + '\n' + JSON.stringify({ acts: D.acts.length, steps: stepsToday(), auto: S.autoOn, motion: !!S.motionOn, cloud: Cloud.enabled, gps: S.trk ? S.trk.gps : null, stepsState: S.stepsState }, null, 1)); },
  notif: async () => { D.settings.notif = !D.settings.notif; save(); if (D.settings.notif) setupPush(true); else if (Push && D.cloud.pushTok) { Cloud.pushUnregister(D.cloud.pushTok).catch(() => {}); Push.unregister().catch(() => {}); } const ok = await scheduleReminders(true); if (D.settings.notif && !ok && native) toast(t('notifDenied')); render(true); },
  tree: () => { D.settings.ttOff = !D.settings.ttOff; save(); render(true); },
  autonotify: () => { D.settings.autoNotify = !D.settings.autoNotify; save(); scheduleReminders(false); render(true); },
  fusion: () => { D.settings.fusion = !D.settings.fusion; save(); if (!D.settings.fusion && MotionP && S.motionOn) { MotionP.stop().catch(() => {}); S.motionOn = false; S.motion = null; } else if (D.settings.fusion && S.trk) startMotion(); render(true); },
  'hw-no': () => { D.hwNo = Date.now() + 14 * 864e5; save(); render(true); },
  hc: async () => { S.hcHelp = false; await connectHealth(); render(true); },
  'hc-open': (el) => { if (Sys && Sys.openWatchApp) Sys.openWatchApp({ id: el.dataset.v || '' }).catch(() => toast(t('shNoApp'))); }, 'hc-shop': () => openLink('https://play.google.com/store/apps/details?id=com.sec.android.app.shealth'),
  'hc-help': async () => { S.hcAvail = await healthAvailable(); await watchLook(); S.hcHelp = true; render(true); if (D.settings.health) { await syncDaily(); if (S.hcHelp) render(true); } },
  'hc-close': () => { S.hcHelp = false; render(true); },
  'hc-get': () => { S.hcHelp = false; render(true); openLink('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'); },
  'hc-no': () => { D.hcDismissed = true; save(); render(true); },
  'me-sub': (el) => { S.meSub = el.dataset.v; if (S.meSub === 'stat') loadStat(); if (S.meSub === 'admin') loadAdm(); if (S.meSub === 'mod') { S.modQ = null; S.modAsk = null; loadMod(); } S.confirmDel = false; render(); const sc = app.querySelector('.scr'); if (sc) sc.scrollTop = 0; },
  'me-back': () => { S.meSub = null; render(); },
  'ph-add': () => multiIn.click(),
  'ph-main': (el) => { const i = +el.dataset.v; D.photos.unshift(D.photos.splice(i, 1)[0]); D.gal.unshift(D.gal.splice(i, 1)[0]); toast(t('mainSet')); photosChanged(); },
  'ph-del': (el) => { const i = +el.dataset.v; D.photos.splice(i, 1); const old = D.gal.splice(i, 1)[0]; photosChanged().then(() => { if (old) Cloud.postMediaDelete(old).catch(() => {}); }); },
  auto: async () => { D.settings.auto = !D.settings.auto; save(); if (D.settings.auto) { const ok = await startAuto(true); if (!ok && native) toast(t('autoDenied')); } else if (AutoDet) { AutoDet.stop().catch(() => {}); S.autoOn = false; } render(true); },
  'ob-autosave': () => { D.settings.autoSave = !D.settings.autoSave; save(); render(true); },
  'st-hide': () => { if (D.acts.length && D.invitedOnce && D.chJoinedOnce && D.guideSeen) D.starterCelebrated = true; else D.starterHidden = true; save(); render(true); },
  'st-ch': () => { go('together'); S.togTab = 'ranks'; render(true); },
  'st-guide': () => { go('me'); S.meSub = 'guide'; render(true); },
  'ls-stop': () => { if (Voice) Voice.stop().catch(() => {}); },
  'vf-close': () => voiceClose(),
  'vf-retry': () => listen(),
  'vf-window': async () => { vStopTimers(); voiceSet({ st: 'listen', text: '' }); try { await Voice.window({ lang: LOC() }); } catch (e) { voiceSet({ st: 'error', code: 'service' }); } },
  'vf-ex': (el) => { const x = t(el.dataset.v); voiceSet({ st: 'answer', text: x, reply: '' }); handleVoice(x); },
  'vf-type': () => { voiceClose(); S.voiceText = true; render(true); },
  'auto-seen': () => { S.autoSavedN = 0; S.insTab = 'history'; go('insights'); },
  autosave: () => { D.settings.autoSave = !D.settings.autoSave; save(); render(true); },
  autogps: () => { if (!AutoDet) return; if (D.settings.autoGps && S.gpsOk !== false) { D.settings.autoGps = false; save(); AutoDet.setGps({ on: false }).catch(() => {}); render(true); return; } S.bgAsk = true; render(true); },
  autopause: () => { D.settings.autopause = !D.settings.autopause; save(); render(true); },
  voiceupd: () => { D.settings.voiceUpdates = !D.settings.voiceUpdates; save(); render(true); },
  'sug-yes': () => { const T = S.trk; if (T && T.sug) { T.kind = T.sug; T.sug = null; T.sugDone = true; if (T.kf) T.kf.q = Q[T.kind]; render(); toast(tf('switched', { k: t(T.kind) })); } },
  'sug-no': () => { const T = S.trk; if (T) { T.sug = null; T.sugDone = true; } const el = document.getElementById('tSug'); if (el) el.style.display = 'none'; },
  impact: () => { S.slide = 0; S.impactFirst = false; go('impact'); },
  'impact-next': () => { if (S.slide < 3) { S.slide++; render(); } else { S.impactFirst = false; go('home'); } },
  'impact-close': () => { S.impactFirst = false; go('home'); },
  detail: (el) => { S.detail = el.dataset.v; S.confirmDelAct = false; render(true); },
  'detail-close': () => { S.detail = null; S.actName = false; S.mapBig = false; S.actPics = null; render(true); },
  'detail-share': () => openSa(S.detail),
  'send-act': (el) => { const a = findAct(el.dataset.v); if (!a) return; const id = a.id, c = wayCard(a, S.share ? S.share.tpl : ''); S.share = null; shareSeq++; shareCard(c, () => openShare(id)); },
  'share-day': (el) => { const k = el.dataset.v, L = onDay(k); if (!L.length) { const c = dayCard(k); if (Cloud.enabled && D.cloud.uid) shareCard(c, () => shareOutSummary(c)); else shareOutSummary(c); return; }
    openSa(combineActs(L, L.length > 1 ? new Date(k + 'T12:00:00').toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }) : '').id); },
  'share-week': () => { const L = rangeActs('week'); if (!L.length) { toast(t('histNone')); return; } openSa(combineActs(L, t('cardWeekTitle')).id); },
  'h-met': (el) => { S.hMet = el.dataset.v; render(true); }, 'h-bar': (el) => { S.hBar = S.hBar === el.dataset.v ? '' : el.dataset.v; render(true); },
  'h-sel': () => { S.hSel = S.hSel ? null : {}; S.hDay = {}; S.hBar = ''; render(true); },
  'h-tog': (el) => { const v = el.dataset.v; if (S.hSel[v]) delete S.hSel[v]; else S.hSel[v] = 1; render(true); },
  'h-day': (el) => { const L = onDay(el.dataset.v).filter((a) => (S.histKind === 'all' || a.kind === S.histKind)), on = L.length ? L.every((a) => S.hSel[a.id]) : !!(S.hDay || {})[el.dataset.v]; S.hDay = S.hDay || {}; if (on) delete S.hDay[el.dataset.v]; else S.hDay[el.dataset.v] = 1; L.forEach((a) => { if (on) delete S.hSel[a.id]; else S.hSel[a.id] = 1; }); render(true); },
  'h-map': () => { if (!Object.keys(S.hSel).length) return; Object.assign(MR(), { ids: S.hSel, r: 'sel', bar: -1, mode: '' }); S.hSel = null; S.insTab = 'mapTab'; render(); },
  'mr-r': (el) => { const m = MR(), v = el.dataset.v; if (v === 'own' && !m.from) { m.from = daysAgo(30); m.to = today(); } m.r = v; m.bar = -1; render(true); },
  'mr-mode': (el) => { MR().mode = el.dataset.v; render(true); }, 'mr-met': (el) => { MR().met = el.dataset.v; render(true); }, 'mr-bar': (el) => { const m = MR(), v = +el.dataset.v; m.bar = m.bar === v ? -1 : v; render(true); },
  'mr-share': () => { const L = multiActs().L; if (L.length) openSa(combineActs(L).id); },
  'h-share': () => { const L = D.acts.filter((a) => S.hSel[a.id]); if (!L.length) { toast(t('selHint')); return; } S.hSel = null; openSa(combineActs(L).id); },
  'new-post': (el) => { S.pick = { sel: {}, grp: el.dataset.v || '' }; S.person = null; render(true); },
  'pk-close': () => { S.pick = null; render(true); },
  'pk-tog': (el) => { const v = el.dataset.v; if (S.pick.sel[v]) delete S.pick.sel[v]; else S.pick.sel[v] = 1; render(true); },
  'pk-range': (el) => { const L = rangeActs(el.dataset.v); if (!L.length) { toast(t('histNone')); return; } S.pick.sel = {}; L.forEach((a) => { S.pick.sel[a.id] = 1; }); S.pick.title = el.dataset.v; render(true); },
  'pk-free': () => { const g = S.pick.grp; S.pick = null; A['post-new']({ dataset: { v: '' }, grp: g }); },
  'pk-next': () => { const P = S.pick, L = D.acts.filter((a) => P.sel[a.id]); if (!L.length) { toast(t('selHint')); return; } const T = P.title && L.length === rangeActs(P.title).length ? { today: t('today'), week: t('cardWeekTitle'), month: t('monthTitle') }[P.title] : ''; S.pick = null; A['post-new']({ dataset: { v: combineActs(L, L.length > 1 ? T : '').id }, grp: P.grp }); },
  'ch-share': (el) => { const c = (Array.isArray(S.chs) ? S.chs : []).concat(Array.isArray(S.gChs) ? S.gChs : []).find((x) => x.id === el.dataset.v) || {}; const card = { t: 'ch', id: el.dataset.v, n: c.title || '', d: Date.parse(c.meet_at || c.ends_at || '') || Date.now(), k: c.kind || '' };
    shareCard(card, () => shareText(cardText(card) + ' 🌿 decelio.com/breath.html')); },

  'detail-del': () => { if (!S.confirmDelAct) { S.confirmDelAct = true; render(true); return; } const id = S.detail; S.detail = null; dropActs([id]); render(true); },
  'map-kind': (el) => { S.mapKind = el.dataset.v; MR().bar = -1; render(true); },
  'ask-cheer': () => shareText(tf('askCheerText', { name: D.profile.name || '' })),
  'be-guardian': async () => { D.profile.offer = true; save();
    if (Cloud.enabled) { try { await cloudSync(); } catch (e) {} if (D.cloud.code) { shareText(tf('beGuardianLink', { link: joinLink('g') })); return; } }
    shareText(tf('beGuardianText', { url: getUrl() })); },
  'ch-join': () => { const n = new Date(), ym = n.getFullYear() + '-' + n.getMonth(); D.chJoined = D.chJoined || {}; D.chJoined[ym] = !D.chJoined[ym]; save(); if (D.chJoined[ym]) { toast(t('chJoinedToast')); haptic('success'); } render(true); },
  skin: (el) => { if (skinCur() !== el.dataset.v) { S.skTry = { id: el.dataset.v }; render(true); } }, 'skin-yes': () => { const X = S.skTry; S.skTry = null; if (X) pickSkin(X.id); }, 'skt-x': () => { S.skTry = null; render(true); }, 'look-move': () => { D.settings.skinStill = !D.settings.skinStill; save(); render(true); }, 'look-name': () => lookName2(), 'look-nav': (el) => lookSet('nav', el.dataset.v), 'look-del': () => lookDel(), 'look-mot': (el) => lookSet('mot', el.dataset.v), 'look-still': () => lookSet('still', !(skinNow() || {}).still), 'look-reset': () => lookReset(), 'look-flip': () => { const x = myLook(D.settings.skin); if (x) { x.ed = Object.assign({}, x.ed, { m: !(x.ed || {}).m }); save(); render(true); } },
  playful: () => { D.settings.playful = !playful(); save(); render(true); },
  remind: async () => { D.settings.remind = !D.settings.remind; save(); const ok = await scheduleReminders(true); if (D.settings.remind && !ok && native) toast(t('notifDenied')); render(true); },
  'mall': async () => { if (isYoung()) { toast(t('atAllYoung')); return; } const on = D.settings.mentionAll === false; D.settings.mentionAll = on; save(); render(true); try { await Cloud.setMentionAll(on); } catch (e) { D.settings.mentionAll = !on; save(); render(true); toast(t('cloudErr')); } },
  'rr': async () => { const on = D.settings.readReceipts === false; D.settings.readReceipts = on; save(); render(true); try { await Cloud.setReceipts(on); } catch (e) { D.settings.readReceipts = !on; save(); render(true); toast(t('cloudErr')); } },
  'water-add': () => { D.care = { d: today(), w: careWater() + 1 }; save(); haptic('light'); if (careWater() === 8) { toast(t('waterDone')); confetti(); } render(true); },
  'care-set': () => { go('me'); S.meSub = 'settings'; render(); setTimeout(() => { const e = document.getElementById('hlCard'); if (e) e.scrollIntoView({ block: 'start' }); }, 80); },
  why: (el) => { S.why = el.dataset.v; render(true); },
  'why-x': () => { S.why = null; render(true); },
  'why-go': (el) => { const v = el.dataset.v; S.why = null; S.detail = null; S.day = null; S.person = null; S.sum = S.screen === 'summary' ? S.sum : null; if (v === 'care') return A['care-set'](); if (v === 'impact') { S.slide = 3; return go('impact'); } if (v === 'mutual') { go('me'); S.meSub = 'mutual'; return render(); } S.insTab = v === 'health' ? 'health' : 'history'; go('insights'); render(); },
  mut: (el) => { S.mut = el.dataset.v; render(true); },
  'mut-open': () => { go('me'); S.meSub = 'mutual'; render(); },
  'ins-opt': async () => { const on = !D.settings.insights; D.settings.insights = on; save(); render(true); try { await Cloud.setInsights(on); toast(t(on ? 'insOn' : 'insOff')); } catch (e) { D.settings.insights = !on; save(); toast(t('cloudErr')); render(true); } },
  'm-go': (el) => { const v = el.dataset.v; S.more = null; if (v === 'breathe' || v === 'report') return A[v](el); if (v === 'cheer') { S.togTab = 'guard'; return A.nav({ dataset: { v: 'together' } }); } if (v === 'half' || v === 'goal') { S.why = 'steps'; return render(true); } A.start({ dataset: { v: v === 'bike' ? 'bike' : 'walk' } }); },
  'move-on': async () => { D.settings.moveOn = !D.settings.moveOn; save(); const ok = await scheduleReminders(true); if (D.settings.moveOn && !ok && native) toast(t('notifDenied')); render(true); },
  water: async () => { D.settings.water = !D.settings.water; save(); const ok = await scheduleReminders(true); if (D.settings.water && !ok && native) toast(t('notifDenied')); render(true); },
  saver: () => { D.settings.saver = !D.settings.saver; save(); render(true); },
  showlb: () => { D.settings.showLb = !showLb(); save(); cloudSync(); render(true); },
  searchable: () => { D.settings.searchable = D.settings.searchable === false; save(); render(true); cloudSync(); },
  ghost: () => { if (isYoung()) { toast(t('ghostYoung')); return; } D.settings.ghost = !D.settings.ghost; save(); render(true); },
  'zone-here': async () => { if (!Geo) { toast(t('zoneLocFail')); return; }
    try { let p = await Geo.checkPermissions(); if (p.location !== 'granted') p = await Geo.requestPermissions({ permissions: ['location'] }); if (p.location !== 'granted') throw new Error('perm');
      const pos = await Geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 }); zones().push({ la: +pos.coords.latitude.toFixed(5), lo: +pos.coords.longitude.toFixed(5), r: ZONE_R }); save(); toast(t('zoneAdded')); }
    catch (e) { toast(t('zoneLocFail')); } render(true); },
  'zone-rm': (el) => { zones().splice(+el.dataset.v, 1); save(); render(true); },
  export: async () => { try { await shareFile('Breath-' + fileDay() + '.json', backupText(), 'application/json'); } catch (e) { toast(t('mediaErr')); } },
  restore: () => backIn.click(),
  gpx: async () => { const a = findAct(S.detail); if (a) try { await shareFile('Breath-' + dk(a.ts) + '-' + a.kind + '.gpx', gpxText(a), 'application/gpx+xml'); } catch (e) { toast(t('mediaErr')); } },
  'rest-off': () => { setRest(0); toast(t('restOver')); render(true); },
  delete: () => { S.confirmDel = true; render(true); },
  // the server first: if it cannot be reached, nothing is deleted here either, so the wish is never half done without a word
  'delete-yes': async () => { if (S.deleting) return; S.deleting = true; render(true);
    if (Cloud.server && D.cloud.uid) { D.cloud.purge = 1; try { for (const p of await Cloud.myMedia()) await Cloud.postMediaDelete(p).catch(() => {}); if (D.stat) await Cloud.statStop(D.stat.sid).catch(() => {}); await Cloud.deleteMe(); } catch (e) { if (!e.signedOut) { delete D.cloud.purge; S.deleting = false; toast(t('delFail')); render(true); return; } } }
    await Pics.clear(); try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); }
};
function pageKeep() { const E = S.pageEdit, b = document.getElementById('pgBio'), n = document.getElementById('pgName'); if (E && b) E.bio = b.value; if (E && n) E.name = n.value; const i = document.getElementById('pgId'); if (E && i) E.h = i.value; }   // a drawing in between must not wipe what was typed
function obStore() { const n = document.getElementById('obName'); if (n) { D.profile.name = n.value.trim().slice(0, 24); save(); }
  const v = document.getElementById('obInv'); if (v) { D.profile.inviter = codeFrom(v.value).length === 8 && !/^[@a-z]/.test(v.value.trim()) ? codeFrom(v.value) : digits(v.value).trim().slice(0, 40); save(); } }
// whoever invited me becomes my friend and first Guardian (after the first sync, once)
async function linkInviter() {
  const v = (D.profile.inviter || '').trim(); if (!v || D.profile.inviterDone || !Cloud.enabled) return;
  try { const n = await Cloud.acceptInviter(v); D.profile.inviterDone = true; save(); if (S.joinAsk && S.joinAsk.k === 'g') S.joinAsk = null; toast(tf('inviterOk', { n })); haptic('success'); }
  catch (e) { const m = String(e.message); if (m.includes('not_found') || m.includes('own_code')) { D.profile.inviterDone = true; save(); toast(t('inviterNotFound')); } }
}
async function obFinish() { const first = !D.profile.onboarded; D.profile.onboarded = true; S.obEdit = false; save(); if (first) { S.impactFirst = true; S.slide = 0; go('impact'); startAuto(true); } else go('home'); confetti(); haptic('success'); scheduleReminders(false); cloudSync().then(() => { linkInviter(); setupPush(true); }); }
// a tap beside an open window closes it, exactly like the phone's back button; what somebody has written asks for a second tap
let besideT = 0;
app.addEventListener('click', (e) => { const o = e.target;
  if (o.classList && o.classList.contains('ov') && o.style.justifyContent === 'flex-end') { e.stopImmediatePropagation();
    if (!o.dataset.ask && [...o.querySelectorAll('textarea,input.txt')].some((x) => x.type !== 'search' && x.value.trim() && x.value !== x.dataset.was) && Date.now() - besideT > 4000) { besideT = Date.now(); toast(t('besideAsk')); return; }
    besideT = 0; goBack(); } }, true);
app.addEventListener('focusin', (e) => { const x = e.target; if (/^(TEXTAREA|INPUT)$/.test(x.tagName) && x.dataset.was == null) x.dataset.was = x.value; });
app.addEventListener('click', (e) => { const a = e.target.closest('a[href^="https://"]'); if (a && native) { e.preventDefault(); openLink(a.href); return; }
  const h3 = e.target.closest('h3'), ib2 = h3 && !e.target.closest('[data-a]') && h3.parentElement && h3.parentElement.querySelector(':scope > .ibtn'); if (ib2) { A.info(ib2); return; }
  const el = e.target.closest('[data-a]'); if (!el || el.tagName === 'SELECT') return;
  if (el.dataset.a.startsWith('sees-')) { const k = el.dataset.a.slice(5); D.settings.sees[k] = !D.settings.sees[k]; if (k === 'garden') D.settings.seesG = 1; save(); render(true); if (k === 'garden') syncGuardFull(); else cloudSync(); return; }
  if (SURE[el.dataset.a]) { S.sure = { a: el.dataset.a, d: Object.assign({}, el.dataset) }; render(true); return; }
  const f = A[el.dataset.a]; if (f) f(el); });
app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'vtIn') A['vt-go'](); if (e.key === 'Enter' && e.target.id === 'gfQ') A['gf-search'](); if (e.key === 'Enter' && e.target.id === 'pplQ') A['ppl-search'](); if (e.key === 'Enter' && e.target.id === 'pgsQ') loadPages(); if (e.key === 'Enter' && e.target.id === 'socQ') socFind(); if (e.key === 'Enter' && e.target.id === 'rkQ') rkFind(); if (e.key === 'Enter' && e.target.id === 'chatIn') A['chat-send'](); if (e.key === 'Enter' && e.target.id === 'cmtIn') A['cmt-send'](); if (e.key === 'Enter' && e.target.id === 'gQ') A['g-search'](); if (e.key === 'Enter' && e.target.id === 'cityQ') cityGo(); if (e.key === 'Enter' && e.target.id === 'duQ') A['duel-find'](); if (e.key === 'Enter' && e.target.dataset && e.target.dataset.a === 'detail') A.detail(e.target); });
function gfStore() { const F = S.gForm; if (!F) return; const g = (id) => { const el = document.getElementById(id); return el ? el.value : undefined; };
  if (g('gfName') !== undefined) F.name = g('gfName'); if (g('gfPhone') !== undefined) F.phone = g('gfPhone'); if (g('gfEmail') !== undefined) F.email = g('gfEmail'); }
app.addEventListener('change', (e) => { const el = e.target, a = el.dataset.a;
  if (a === 'remind-at') { D.settings.remindAt = el.value; save(); scheduleReminders(true); }
  if (a === 'duel-mine') { keepGp(); S.duel.mine = el.value; }
  if (a === 'cal-set') { D.settings.cal = el.value; S.calM = 0; save(); render(true); } if (a === 'goal-sel') { D.profile.goalSteps = +el.value; setTimeout(pushWidget, 0); save(); render(true); } if (a === 'sex-sel') { D.profile.sex = el.value; save(); }
  const hl = { 'hl-wake': 'wakeH', 'hl-sleep': 'sleepH', 'hl-move': 'moveMins', 'hl-water': 'waterEvery' }[a];
  if (hl) { D.settings[hl] = +el.value; save(); scheduleReminders(true); render(true); }
  if (a === 'lang-sel') { D.lang = el.value; save(); render(true); scheduleReminders(false); pushWidget(); }
  if (a === 'ck-day') { D.settings.checkin.day = +el.value; save(); scheduleReminders(true); }
  if (a === 'ck-time') { D.settings.checkin.time = el.value; save(); scheduleReminders(true); }
  if (a === 'quiet') { D.settings.quiet = +el.value; save(); scheduleReminders(true); }
  if (a === 'soil-min') { D.settings.soilMin = +el.value; updateSoil(); scheduleReminders(false); render(true); }
  if (a === 'rest-set') { setRest(+el.value); render(true); }
  if (a === 'hide-m') { D.settings.hideM = +el.value; save(); }
  if (el.dataset.mr && el.value) { const m = MR(); m[el.dataset.mr] = el.value; m.bar = -1; render(true); } });
