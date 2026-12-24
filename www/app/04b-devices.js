// sign in with e-mail (the account on a new phone), and one walk recorded by two phones (1.0.31)
// ---------- e-mail and password ----------
// S.acct = { mode: 'new' | 'in' | 'pass', mail, pass, busy, err, ok }: what is typed stays in memory only, the password is never stored on the phone
const ACC_ERR = { invalid_credentials: 'accBad', email_exists: 'accExists', user_already_exists: 'accExists', weak_password: 'accWeak', confirm: 'accConfirm', email_address_invalid: 'accMailBad', validation_failed: 'accMailBad', email_provider_disabled: 'accOff', anonymous_provider_disabled: 'accOff', over_request_rate_limit: 'accMany', over_email_send_rate_limit: 'accMany', email_address_not_authorized: 'accOff', same_password: 'accSame' };
const accErr = (e) => t(e.network ? 'accNet' : ACC_ERR[e.code] || (e.status === 429 ? 'accMany' : 'accFail'));
const okMail = (m) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);
function accRead() { const X = S.acct || (S.acct = { mode: 'new' }), m = document.getElementById('acMail'), p = document.getElementById('acPass'); if (m) X.mail = m.value.trim(); if (p) X.pass = p.value; return X; }
const accFields = (X, mail) => `${mail ? `<label class="col" style="gap:6px"><b>${t('accMail')}</b><input id="acMail" class="txt" type="email" dir="ltr" autocomplete="email" autocapitalize="none" maxlength="120" value="${esc(X.mail || '')}" placeholder="name@example.com"></label>` : ''}
  <label class="col" style="gap:6px"><b>${t(X.mode === 'pass' ? 'accNew' : 'accPass')}</b><span class="row" style="gap:8px"><input id="acPass" class="txt grow" type="${X.show ? 'text' : 'password'}" dir="ltr" autocomplete="${X.mode === 'in' ? 'current-password' : 'new-password'}" maxlength="72" value="${esc(X.pass || '')}"><button type="button" class="btn sm soft" data-a="acc-show">${t(X.show ? 'accHide' : 'accShow')}</button></span></label>${X.mode === 'in' ? '' : `<div class="mut" style="margin-top:-6px;font-size:13px">${t('accRule')}</div>`}`;
const accMsg = (X) => (X.err ? `<div class="tint c-sun" role="alert" style="font-weight:700">${X.err}</div>` : '');
// my account: add an e-mail, sign in with one, or change the password
function vAcct() { const X = S.acct || (S.acct = { mode: D.cloud.email ? 'pass' : 'new' }), has = D.cloud.email, seg = (m, l) => `<button role="tab" aria-selected="${X.mode === m}" class="${X.mode === m ? 'on' : ''}" data-a="acc-mode" data-v="${m}">${l}</button>`;
  if (has) return `${subHead(t('accT'), 'account')}<div class="card col c-green"><div class="row" style="gap:12px"><div class="icon">${ic('check', 22)}</div><div class="grow"><b dir="ltr" style="overflow-wrap:anywhere">${esc(has)}</b><div class="mut">${t('accHasH')}</div></div></div></div>
   ${X.mode === 'in' ? accIn(X) : `<div class="card col">${X.ok ? `<div class="tint c-green" style="font-weight:700">${t('accPassOk')}</div>` : ''}<b>${t('accChange')}</b>${accMsg(X)}${accFields(Object.assign(X, { mode: 'pass' }), false)}<button class="btn soft" data-a="acc-save" ${X.busy ? 'disabled' : ''}>${t('save')}</button><div class="mut" style="font-size:13px">${t('accForgotH')}</div></div>`}
   ${twoCard()}<button class="btn line" data-a="acc-mode" data-v="${X.mode === 'in' ? 'pass' : 'in'}">${t(X.mode === 'in' ? 'back' : 'accOther')}</button>`;
  return `${subHead(t('accT'), 'account')}<div class="seg" role="tablist">${seg('new', t('accSeg1'))}${seg('in', t('accSeg2'))}</div>
   ${X.mode === 'in' ? accIn(X) : `<div class="card col"><p style="margin:0;line-height:1.7">${t('accNewH')}</p>${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t('accYoung')}</div>` : ''}${accMsg(X)}${X.exists ? `<button class="btn soft" data-a="acc-mode" data-v="in">${t('accSeg2')}</button>` : ''}${accFields(X, true)}<button class="btn" data-a="acc-save" ${X.busy ? 'disabled' : ''}>${t(X.busy ? 'accBusy' : 'accSave')}</button></div>`}${twoCard()}`; }
const twoCard = () => `<div class="card row c-sky" style="align-items:flex-start;gap:12px"><div class="icon">${ic('phones', 22)}</div><div class="grow"><b>${t('twoT')}</b><div class="mut" style="line-height:1.6">${t('twoH')}</div></div></div>`;
const accIn = (X) => `<div class="card col"><p style="margin:0;line-height:1.7">${t(D.profile.onboarded && D.acts.length ? 'accInHave' : 'accInH')}</p>${accMsg(X)}${accFields(X, true)}<button class="btn" data-a="acc-in" ${X.busy ? 'disabled' : ''}>${t(X.busy ? 'accBusy' : 'accInBtn')}</button><div class="mut" style="font-size:13px;line-height:1.6">${t('accForgotH')}</div></div>`;
const vLogin = () => sheet('login-x', `<h3>${t('accInT')}</h3>${accIn(Object.assign(S.acct, { mode: 'in' }))}`);
async function accSave(quiet) { const X = accRead(), first = !D.cloud.email && X.mode !== 'pass', mail = first ? X.mail : '';
  X.err = ''; X.ok = false; X.exists = false; if (first && !okMail(mail || '')) X.err = t('accMailBad'); else if ((X.pass || '').length < 8) X.err = t('accWeak'); if (X.err) { render(true); return false; }
  X.busy = true; if (!quiet) render(true); try { await Cloud.setLogin(mail, X.pass); X.pass = ''; X.ok = true; if (first) toast(t('accDone')); else X.mode = 'pass'; X.busy = false; render(true); cloudSync(); return true; }
  catch (e) { X.err = accErr(e); X.exists = ACC_ERR[e.code] === 'accExists'; X.net = !['accMailBad', 'accWeak', 'accExists'].includes(ACC_ERR[e.code]); X.busy = false; render(true); return false; } }
async function accSignIn() { const X = accRead(); X.err = okMail(X.mail || '') ? (X.pass ? '' : t('accBad')) : t('accMailBad'); if (X.err) { render(true); return; } X.busy = true; render(true);
  try { await Cloud.signIn(X.mail, X.pass); const n = restoreMine(await Cloud.mine()), fresh = !D.profile.onboarded; D.profile.onboarded = true; D.profile.inviterDone = true; S.acct = null; S.login = null; S.friends = S.reqs = S.feedList = S.groups = S.chs = S.myPage = S.circle = null; save();
    if (fresh) { startAuto(true); go('home'); } else render(); toast(tf('accBack', { n: num(n) })); confetti(); scheduleReminders(false); await cloudSync(); setupPush(true); loadPeople(); checkServer(); }
  catch (e) { X.err = accErr(e); X.busy = false; render(true); } }
// what the server gives back: numbers of every activity, steps, name and picture. Routes never were there (they are in the backup file), the page of the activity says so.
function restoreMine(R) { const P = R.profile || {}, has = new Set(D.acts.map((a) => String(a.id))), on = new Set(R.acts.map((a) => String(a.client_id)));
  if (P.display_name && P.display_name.length > 2) D.profile.name = P.display_name.slice(0, 24); if (P.age_band) D.profile.age = P.age_band; if (P.goal_steps) D.profile.goalSteps = P.goal_steps; if (okAv(P.avatar) && !D.photos.length) { D.photos = [P.avatar]; D.gal = ['']; }
  const mineOnly = D.acts.filter((a) => !on.has(String(a.id)) && !D.cloud.queue.some((q) => q.client_id === String(a.id)));
  const add = R.acts.filter((a) => a.client_id && /^[\w-]{1,60}$/.test(a.client_id) && !has.has(a.client_id) && KIND_IDS.includes(a.kind)).map((a) => { const ts = Date.parse(a.started_at), o = { id: a.client_id, kind: a.kind, km: +a.km, secs: +a.seconds, co2: +a.km * CO2_PER_KM, ts, end: ts + a.seconds * 1000, gain: a.elevation_gain_m || 0, noMap: 'cloud' }; if (a.estimated) o.est = true; return o; });
  D.acts = D.acts.concat(add).sort((x, y) => x.ts - y.ts); mineOnly.forEach((a) => Cloud.queue(a));   // what this phone already had joins the account
  R.steps.forEach((s) => { if (s.day !== today()) D.stepHist[s.day] = Math.max(D.stepHist[s.day] || 0, s.steps); });
  D.points = Math.max(D.points || 0, Math.round(sum(D.acts, (a) => (a.est ? 0 : a.km * PTS_PER_KM[a.kind])))); save(); checkBadges(); return add.length; }

// ---------- two phones, one walk ----------
// Only with an account that has an e-mail (without one, two phones cannot be the same person). At the start: "your other phone is recording too".
// At the end both send their track, each joins the two (fusion.js) and comes to the same route; the server counts the time once.
async function twinPing(live) { const T = S.trk; if (!Cloud.enabled || !D.cloud.email || (live && !T)) return []; try { const L = (await Cloud.ping(T ? T.kind : '', live)) || []; if (live && L.length && S.trk === T && !T.twin) { T.twin = L[0].name || t('twoPhone'); if (T.state === 'run' && S.screen === 'track' && !S.plan) { S.twin = T.twin; render(true); } } return L; } catch (e) { return []; } }
const vTwin = () => sheet('twin-x', `<div class="row" style="gap:12px"><div class="icon">${ic('phones', 24)}</div><h3 class="grow">${t('twoNowT')}</h3></div><p style="margin:0;line-height:1.7">${tf('twoNowP', { n: `<b><bdi>${esc(S.twin)}</bdi></b>` })}</p><button class="btn" data-a="twin-x">${t('twoBoth')}</button><button class="btn soft" data-a="twin-stop">${t('twoStop')}</button>`);
async function twinDone(a, track, T) { if (!Cloud.enabled || !D.cloud.email) return; const L = await twinPing(false); if (!T.twin && !L.length) return; if (track.length < 10 || (a.sim && !window.BreathTest)) return;
  const p = Fusion.pack(track); if (!await Pics.putAll([['t' + a.id, p]])) return; D.twins = (D.twins || []).concat({ id: a.id, st: track[0][2], en: track[track.length - 1][2], sent: 0 }).slice(-12); save(); twinJoin(); }
let twinBusy = false;
async function twinJoin() { if (twinBusy || !Cloud.enabled || !D.cloud.email || !(D.twins || []).length) return; twinBusy = true;
  for (const w of D.twins.slice()) { const a = D.acts.find((x) => x.id === w.id), drop = () => { D.twins = D.twins.filter((x) => x !== w); Pics.putAll([['t' + w.id, null]]); save(); };
    if (!a || Date.now() - w.en > 46 * 36e5) { drop(); continue; }
    try { const own = (await Pics.getAll(['t' + w.id]))[0]; if (!own) { drop(); continue; } if (!w.sent) { await Cloud.trackPut(w.id, w.st, w.en, own); w.sent = 1; save(); }
      const o = await Cloud.trackTwin(w.st, w.en); if (!o) continue; const F = Fusion.fuse(Fusion.unpack(own), Fusion.unpack(o.data));
      if (F.same && await joinInto(a, F)) { a.two = 1; Cloud.patchAct(a.id, { km: +a.km.toFixed(3), seconds: Math.round(a.secs) }).catch(() => {}); toast(t('twoJoined')); } else if (!F.same) a.two = 2;
      drop(); if (!recording()) render(true); } catch (e) { break; } }   // no network: tried again at the next sync
  twinBusy = false; }
async function joinInto(a, F) { const P = F.pts.map((p, i) => { const q = F.pts[i - 1]; return [+p[0].toFixed(5), +p[1].toFixed(5), q && !p[4] ? +(Fusion.dist(q, p) / Math.max(1, (p[2] - q[2]) / 1000)).toFixed(1) : 0]; }), pts = simplify(P); if (pts.length < 2 || !await Pics.putAll([['r' + a.id, pts]])) return false;
  const was = a.km; a.rt = 1; unsaved(a, pts); a.km = F.m / 1000; a.secs = Math.max(a.secs, Math.round(F.secs)); a.co2 = a.km * CO2_PER_KM; const more = Math.round((a.km - was) * PTS_PER_KM[a.kind]); if (more > 0) addPoints(more); save(); return true; }
