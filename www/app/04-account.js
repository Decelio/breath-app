// cloud account, profile, what friends may see
// ---------- cloud ----------
function cloudName() { const n = (D.profile.name || '').trim(); if (!n) return isYoung() ? 'B.' : t('friend'); return isYoung() ? n[0].toUpperCase() + '.' : n.slice(0, 24); }
// ---------- profile: what friends may see (1.0.10) ----------
if (D.avatar > 0 && D.photos[D.avatar]) { D.photos.unshift(D.photos.splice(D.avatar, 1)[0]); }
D.avatar = 0; if (!Array.isArray(D.gal) || D.gal.length !== D.photos.length) D.gal = D.photos.map(() => '');   // the main photo is always the first one; D.gal = its copy on the server
const mainPhoto = () => D.photos[0] || '';
const photoKey = () => { const m = mainPhoto(); return m ? 'q256:' + m.length + ':' + m.slice(-24) : 'none'; };
function profVis() { const v = D.settings.vis || {};
  return { photo: v.photo === 'nobody' ? 'nobody' : 'friends', stats: v.stats === 'nobody' ? 'nobody' : 'friends', phone: !isYoung() && v.phone === 'friends' && D.profile.phone ? 'friends' : 'nobody' }; }
// a small square copy (256 px) of the main photo is all that ever leaves the phone
function smallAvatar(src) { return new Promise((res) => { if (!src) return res(''); const img = new Image();
  img.onload = () => { const z = 256, c = document.createElement('canvas'), m = Math.min(img.width, img.height); c.width = c.height = z;
    c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, z, z); let q = 0.85, u = c.toDataURL('image/jpeg', q); while (u.length > 88000 && q > 0.4) { q -= 0.12; u = c.toDataURL('image/jpeg', q); } res(u); };
  img.onerror = () => res(''); img.src = src; }); }
const okAv = (src) => typeof src === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src);
function avHtml(src, name, cls, bg) { return okAv(src) ? `<img class="av ${cls || ''}" src="${src}" alt="">` : `<div class="av ${cls || ''}" style="background:${bg || 'var(--pink)'}">${esc((name || '?')[0])}</div>`; }
async function cloudSync() {
  if (!Cloud.enabled) { if (Cloud.server) await handIn(); return; } if (!D.profile.onboarded) return;
  const pk = photoKey();
  try {
    await Cloud.syncProfile({ display_name: cloudName(), age_band: D.profile.age || null, goal_steps: D.profile.goalSteps, show_on_board: showLb(), offers_support: !!D.profile.offer, wants_support: !!D.profile.want,
      shares_circle: !!D.settings.shareGuardian, share_km: D.settings.sees.km !== false, share_last: D.settings.sees.last !== false, searchable: D.settings.searchable !== false, lang: D.lang, vis: profVis(), phone: isYoung() ? '' : (D.profile.phone || ''),
      ...(D.cloud.photoSent !== pk ? { avatar: await smallAvatar(mainPhoto()) } : {}) });
    if (D.cloud.photoSent !== pk) { D.cloud.photoSent = pk; save(); }
    termsSend(); await Cloud.flush(); await syncReports(); syncGallery(); syncNotify(); syncGuardFull(); twinJoin(); statPing(); Cloud.flushCars().catch(() => {}); Cloud.flushDels().catch(() => {});
    const days = {}; for (let i = 0; i < 7; i++) { const k = daysAgo(i); if (D.stepHist[k] != null) days[k] = D.stepHist[k]; } if (native || Object.keys(days).length) await Cloud.pushSteps(days).catch(() => {}); await handIn(); await healDays();
  } catch (e) { /* stays queued, retried next time */ }
}
// What the server has is compared with this phone, at most every six hours: an activity of the last 14 days that never arrived is sent again (1.0.58: a Guardian saw 0 on days with walks).
// Each one is tried once more only: the server may have left it out on purpose (the same walk from a second phone).
async function healDays(now) { const C = D.cloud; if (!Cloud.enabled || !C.uid || (!now && Date.now() - (C.healAt || 0) < 6 * 36e5)) return 0; let n = 0;
  try { const R = await Cloud.mineDays(15), on = new Set(R.acts.map((a) => String(a.client_id))), wait = new Set(C.queue.map((q) => q.client_id)), gone = new Set(C.dels || []), tried = new Set(C.healed || []);
    for (const a of D.acts) { const id = String(a.id); if (a.sim || a.list || a.ts < Date.now() - 14 * 864e5 || on.has(id) || wait.has(id) || gone.has(id) || tried.has(id) || tinyAct(a)) continue; Cloud.queue(a); tried.add(id); n++; }
    C.healed = [...tried].slice(-200); C.healAt = Date.now(); S.srv = R; guardFullFrom(R.full); save(); if (n) await Cloud.flush(); } catch (e) { /* next time */ } return n; }
// The phone hands in steps, and rides it noticed, also while Breath is closed (HandIn.java): it gets a key for just that, one for each account.
async function handIn() { if (!native || IOS || !Sys || !Sys.setHandIn) return; const C = D.cloud;
  try { if (!C.uid || !Cloud.enabled) { await Sys.setHandIn({}); return; }
    if (!C.bg || C.bg.uid !== C.uid || Date.now() - (C.bg.at || 0) > 7 * 864e5) { const k = await Cloud.bgKey(); C.bg = { uid: C.uid, k, at: Date.now() }; save(); }   // a new one each week
    await Sys.setHandIn(Object.assign(Cloud.where(), { key: C.bg.k, seen: D.autoSeen || 0, ways: !!(D.settings.auto && D.settings.autoSave) })); } catch (e) { /* an older server: steps go when the app opens, as before */ } }
// My page's gallery: larger copies of my photos, seen by the people who may see my photo. Under-18s only share the small one.
let galBusy = false;
async function syncGallery() { if (!Cloud.enabled || !D.cloud.uid || galBusy || !D.profile.onboarded) return; if (D.galHold) { delete D.galHold; await restorePics(); if (D.galHold) return; } galBusy = true;
  try { const show = !isYoung() && profVis().photo === 'friends'; if (show) for (let i = 0; i < D.photos.length; i++) if (!D.gal[i]) { const src = D.photos[i], path = await Cloud.uploadPost(await (await fetch(await Pics.get(strKey(src)) || src)).blob()), k = D.photos.indexOf(src); if (k >= 0) { D.gal[k] = path; save(); } }
    const L = show ? D.gal.filter(Boolean) : [], sig = L.join(); if (D.galSent !== sig) { await Cloud.pagePhotos(L); D.galSent = sig; save(); if (S.myPage) S.myPage.photos = L; } } catch (e) { /* tried again at the next sync */ } galBusy = false; }
async function photosChanged() { save(); render(true); await cloudSync(); await syncGallery(); if (S.person === D.cloud.uid) openPerson(D.cloud.uid, D.profile.name); else if (S.screen === 'together') loadMe(); }
async function syncReports() {
  if (!Cloud.enabled) return;
  for (const r of D.reports) {
    if (!r.cloudId) { try { r.cloudId = await Cloud.report(r); save(); } catch (e) { return; } }
  }
  try { const st = await Cloud.reportStatus(); (st || []).forEach((x) => { const r = D.reports.find((q) => q.cloudId === x.id); if (r) r.status = x.status; }); save(); } catch (e) {}
}
