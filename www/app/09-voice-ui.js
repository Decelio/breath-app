// voice commands inside the app
// ---------- voice ----------
async function speak(text) { if (!text) return; if (TTS && D.settings.voiceUpdates !== false) { try { await TTS.speak({ text: String(text).replace(/CO₂/g, 'CO2').replace(/[🌿🌱💚🌸≈]/gu, ''), lang: LOC(), rate: 1.0 }); } catch (e) {} } }
// Breath listens like other assistants: words appear as you speak, the end is noticed by itself, the answer comes in the same sheet and is spoken,
// and after a question it listens once more ("and yesterday?"). VoicePlugin.java finds a speech service that hears; voice.js understands.
let voiceOn = null, vQuiet = null, vMax = null, vAsk = 0;
const vStopTimers = () => { clearTimeout(vQuiet); clearTimeout(vMax); };
function voiceSet(o) { S.voice = o ? Object.assign({}, S.voice || {}, o) : null; render(true); }
// o: { more: listen again for a follow-up, stay: keep the sheet, btns: [[label, words]] }
function answer(text, o) { o = o === true ? { stay: true } : o || {}; const v = S.voice; if (!v) { toast(text); speak(text); return; } v.st = 'answer'; v.reply = text; v.btns = o.btns || null; render(true);
  speak(text).then(() => { if (S.voice !== v || v.st !== 'answer') return; if (o.more && Voice && vAsk++ < 4) setTimeout(() => { if (S.voice === v && v.st === 'answer') listen(true); }, TTS && D.settings.voiceUpdates !== false ? 250 : 1800); else if (!o.stay) setTimeout(() => { if (S.voice === v && v.st === 'answer') voiceClose(); }, 1300); }); }
async function listen(again) {
  if (!Voice) { S.voiceText = true; render(true); return; }
  if (!again) { vAsk = 0; VoiceBrain.forget(); S.vAskWhat = null; if (Array.isArray(S.friends) === false && Cloud.enabled) loadPeople().catch(() => {}); if (!Array.isArray(S.groups) && Cloud.enabled) loadGroups(); }
  try { const r = Sys ? await Sys.requestMic() : { mic: 'granted' }; if (r.mic !== 'granted') { voiceSet({ st: 'error', code: 'perm', text: '' }); return; } } catch (e) { /* older shell: the service asks */ }
  if (TTS) await Promise.race([TTS.stop().catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
  if (!voiceOn) voiceOn = Voice.addListener('voice', onVoice);
  const keep = again && S.voice ? S.voice.reply : ''; S.voice = null; voiceSet({ st: 'listen', text: '', reply: '', more: !!again, prev: keep }); haptic('light'); vStopTimers(); vMax = setTimeout(() => Voice.stop().catch(() => {}), 20000);
  try { await Voice.start({ lang: LOC() }); } catch (e) { if (S.voice && S.voice.st === 'listen') voiceSet({ st: 'error', code: 'service', text: '' }); }
}
function onVoice(e) {
  const v = S.voice; if (!v || (v.st !== 'listen' && v.st !== 'window')) return;
  if (e.type === 'level') { const el = document.getElementById('vLvl'); if (el) el.style.transform = 'scale(' + (1 + Math.max(0, Math.min(10, e.level)) / 22).toFixed(2) + ')'; return; }
  if (e.type === 'ready') { v.ready = true; const el = document.getElementById('lsH'); if (el) el.textContent = t('listening'); return; }
  if (e.type === 'window') { v.st = 'window'; vStopTimers(); return; }
  if (e.type === 'partial') { v.text = e.text; const el = document.getElementById('lsT'); if (el) el.textContent = e.text;
    clearTimeout(vQuiet); vQuiet = setTimeout(() => { Voice.stop().catch(() => {}); vQuiet = setTimeout(() => { if (S.voice === v && v.st === 'listen' && v.text) { Voice.cancel().catch(() => {}); voiceHeard(v.text); } }, 2500); }, 1500); return; }   // no new words for a moment: that was the end; some services never send the final text
  if (e.type === 'final') { vStopTimers(); haptic('light'); voiceHeard(e.text, e.all); return; }
  if (e.type === 'error') { vStopTimers(); if (v.text) voiceHeard(v.text); else if (v.more) voiceClose(); else voiceSet({ st: 'error', code: e.text || 'quiet' }); } }
const voicePeople = () => (Array.isArray(S.friends) ? S.friends : []).map((f) => ({ id: f.user_id, name: f.name, k: 'dm' })).concat((Array.isArray(S.groups) ? S.groups : []).map((g) => ({ id: g.id, name: g.name, k: 'g' })));
const voiceCtx = () => ({ rec: recording() ? (S.trk.state === 'run' ? 'run' : 'pause') : '', people: voicePeople(), ask: S.vAskWhat });
function voiceHeard(text, all) { const b = VoiceBrain.best([text].concat(all || []), voiceCtx()); if (!S.voice) S.voice = {}; voiceSet({ st: 'answer', text: b ? b.x : text, reply: '', btns: null }); doVoice(b ? b.r : { do: '' }, b ? b.x : text); }
function handleVoice(raw) { const b = VoiceBrain.best([raw], voiceCtx()); doVoice(b ? b.r : { do: '' }, raw); }
function voiceClose() { vStopTimers(); S.vAskWhat = null; if (Voice) Voice.cancel().catch(() => {}); if (TTS) TTS.stop().catch(() => {}); voiceSet(null); }
function vListening() { const v = S.voice; if (!v || v.st === 'window') return '';
  const mic = `<button class="vmic${v.st === 'listen' ? ' on' : ''}" data-a="${v.st === 'listen' ? 'ls-stop' : 'vf-retry'}" aria-label="${t(v.st === 'listen' ? 'vcDone' : 'vcAgain')}"><i id="vLvl"></i>${ic('mic', 36)}</button>`, E = { perm: 'vcPerm', gperm: 'vcGperm', net: 'vcNet', quiet: 'vcQuiet' }[v.code] || 'vcService';
  const ex = recording() ? ['vExR1', 'vExR2', 'vExR3'] : ['vEx1', 'vEx2', 'vEx3', 'vEx4'];
  const body = v.st === 'listen' ? `${v.prev ? `<div class="mut" dir="auto">${esc(v.prev)}</div>` : ''}<b id="lsH" style="font-size:18px">${t(v.ready ? 'listening' : 'vcWarm')}</b><div id="lsT" class="vtx" dir="auto">${esc(v.text)}</div>${mic}<div class="mut">${t(v.more ? 'vcMore' : 'vcAuto')}</div>`
    : v.st === 'answer' ? `<div class="vtx" dir="auto">“${esc(v.text)}”</div><div class="row" style="gap:12px;text-align:start;width:100%">${Nafi('happy', 60, level())}<b class="grow" style="font-size:17px;line-height:1.5;white-space:pre-wrap" dir="auto">${esc(v.reply || '…')}</b></div>${v.btns ? `<div class="row" style="width:100%;gap:8px">${v.btns.map(([l, w], i) => `<button class="btn grow ${i ? 'soft' : ''}" data-a="vf-say" data-v="${esc(w)}">${esc(l)}</button>`).join('')}</div>` : ''}${mic}`
    : `<b style="font-size:17px">${t(E)}</b>${v.code === 'perm' ? `<button class="btn" data-a="open-app-settings">${t('openSettings')}</button>` : v.code === 'gperm' ? `<button class="btn" data-a="vf-google">${t('openSettings')}</button>` : mic}${v.code === 'perm' || v.code === 'none' ? '' : `<button class="btn soft" data-a="vf-window">${t('vcWindow')}</button>`}<button class="lnk" data-a="vf-check">${t('vcCheck')}</button>`;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="vf-close"><div class="card col c-teal" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:14px;align-items:center;text-align:center">${body}
    ${v.btns ? '' : `<div class="row wrap" style="gap:8px;justify-content:center">${ex.map((k) => `<button class="chip" data-a="vf-ex" data-v="${k}">${t(k)}</button>`).join('')}</div>`}
    <div class="row" style="width:100%;gap:8px"><button class="btn line grow" data-a="vf-type">${ic('keyboard', 18)}${t('voiceType')}</button><button class="btn line grow" data-a="vf-close">${t('close')}</button></div></div></div>`; }
// ---- what each wish does ----
const V_OPEN = { settings: () => { go('me'); S.meSub = 'settings'; render(); }, bell: () => openBell(), guardian: () => { go('together'); S.togTab = 'people'; render(true); }, friend: () => { go('together'); S.togTab = 'people'; render(true); }, challenge: () => { go('together'); S.togTab = 'challenges'; render(true); }, group: () => { go('together'); S.togTab = 'groups'; render(true); },
  chat: () => { go('together'); S.togTab = 'chats'; render(true); }, feed: () => { go('together'); S.togTab = 'feed'; render(true); }, page: () => { if (Cloud.enabled) A['my-page'](); }, photo: () => { go('me'); S.meSub = 'photos'; render(); }, map: () => { S.insTab = 'mapTab'; go('insights'); }, history: () => { S.insTab = 'history'; go('insights'); }, rank: () => { S.insTab = 'ranks'; go('insights'); }, reward: () => { S.slide = 3; go('impact'); }, home: () => go('home') };
function voiceRange(per) { const d0 = new Date(); d0.setHours(0, 0, 0, 0); const D1 = 864e5, n = d0.getTime(), m = (k) => new Date(d0.getFullYear(), d0.getMonth() + k, 1).getTime(); return { today: [n, n + D1], yesterday: [n - D1, n], dby: [n - 2 * D1, n - D1], week: [n - 6 * D1, n + D1], lastweek: [n - 13 * D1, n - 6 * D1], month: [m(0), m(1)], lastmonth: [m(-1), m(0)], all: [0, n + D1] }[per] || [n, n + D1]; }
function voiceStat(r) {
  const P = r.per || 'today', [a, b] = voiceRange(P), L = D.acts.filter((x) => x.ts >= a && x.ts < b && (!r.kind || x.kind === r.kind)), when = t('vp_' + P), km = sum(L, (x) => x.km), what = r.kind ? t(r.kind) : t('vsAny'), e = L.some((x) => x.est) ? t('vsAbout') + ' ' : '';
  if (r.m === 'score') return tf('vScore', { n: num(earth().score) }); if (r.m === 'streak') return tf('ta_streak', { n: num(streak()) }); if (r.m === 'points') return tf('vsPoints', { n: num(D.points || 0) });
  if (r.m === 'goal') return tf('ta_steps', { n: num(stepsToday()), goal: num(D.profile.goalSteps || 6000), left: num(Math.max(0, (D.profile.goalSteps || 6000) - stepsToday())) });
  if (r.m === 'water') return P === 'today' ? tf('vWater', { n: num(careWater()) }) : t('vsWaterToday');
  if (r.m === 'steps') { let n = 0; if (P === 'today') { const g = D.profile.goalSteps || 6000, s = stepsToday(); return tf('vsSteps', { w: when, n: num(s) }) + ' ' + (s >= g ? t('vsGoalOk') : tf('vsGoalLeft', { n: num(g - s) })); } for (let d = Math.max(a, Date.now() - 400 * 864e5) + 432e5; d < b; d += 864e5) { const k = dk(d); n += k === today() ? stepsToday() : (D.stepHist && D.stepHist[k]) || 0; } return tf('vsSteps', { w: when, n: num(n) }); }
  if (!L.length && r.m !== 'co2') return tf('vsNone', { w: when, k: what });
  if (r.m === 'co2') { const g = sum(L, (x) => x.co2 || 0); return tf('vsCo2', { w: when, g: g >= 1 ? num(g, 1) + ' ' + t('vsKg') : num(Math.round(g * 1000)) + ' ' + t('vsG') }); }
  const secs = sum(L, (x) => x.secs || 0); if (r.m === 'dur') return tf('vsDur', { w: when, k: what, n: num(Math.round(secs / 60)) });
  if (r.m === 'pace') return tf('vsPace', { w: when, k: what, v: num(km / Math.max(1, secs) * 3600, 1) });
  return tf('vsKm', { w: when, k: what, km: e + num(km, 1), n: num(L.length) }); }
function doVoice(r, raw) {
  const T = S.trk, ask = S.vAskWhat; S.vAskWhat = null;
  switch (r.do) {
    case 'yes': if (ask) { const send = ask.k === 'dm' ? Cloud.dmPost(ask.id, ask.body) : Cloud.groupPost(ask.id, ask.body); send.then(() => answer(tf('vmSent', { n: ask.name }))).catch(() => answer(t('cloudErr'), true)); } return;
    case 'no': return answer(t('vmNo')); case 'close': return voiceClose();
    case 'finish': answer(t('vFinish')); trkFinish(); return; case 'pause': trkStart(); return answer(t('vPause')); case 'resume': trkStart(); return answer(t('vResume'));
    case 'live': return answer(tf('vsLive', { km: num(trkMeters() / 1000, 1), n: num(Math.round(trkSecs() / 60)) }));
    case 'start': if (T && !recording()) { T.kind = r.kind; trkStart(); render(true); return answer(tf('vStart', { k: t(r.kind) })); } if (T) return answer(t('vsBusy')); answer(tf('vStart', { k: t(r.kind) })); openTrack(r.kind).then(() => setTimeout(() => { if (S.trk && S.trk.state === 'idle') trkStart(); }, 1500)); return;
    case 'stat': return answer(voiceStat(r), { more: true });
    case 'water': { D.care = D.care && D.care.d === today() ? D.care : { d: today(), w: 0 }; for (let i = 1; i < r.n; i++) D.care.w++; A['water-add'](); return answer(tf('vWater', { n: num(careWater()) })); }
    case 'goal': D.profile.goalSteps = Math.max(1000, Math.min(40000, Math.round(r.n / 100) * 100)); save(); return answer(tf('vsGoalSet', { n: num(D.profile.goalSteps) }));
    case 'remind': D.settings.water = r.to; save(); scheduleReminders(true); return answer(t(r.to ? 'vsWaterOn' : 'vsWaterOff'));
    case 'theme': D.settings.theme = r.to; save(); render(true); return answer(t('vsDone'));
    case 'breathe': S.breathe = true; S.bt = 0; render(true); return answer(t('vBreathe'));
    case 'share': { const L = r.per && r.per !== 'last' ? D.acts.filter((x) => { const [a, b] = voiceRange(r.per); return x.ts >= a && x.ts < b; }) : D.acts.slice(-1); if (!L.length) return answer(t('histNone')); voiceClose(); return openShare(combineActs(L, L.length > 1 ? t('vp_' + r.per) : '').id); }
    case 'open': V_OPEN[r.to](); return answer(t('vOpen'));
    case 'message': if (!Cloud.enabled) return answer(t('liveSoon')); if (!r.who) return answer(tf('vmWho', { n: r.name }), { more: true }); if (!r.body) { voiceClose(); return r.who.k === 'dm' ? openDm(r.who.id, r.who.name) : Chat.open('g', r.who.id, r.who.name); }
      S.vAskWhat = { id: r.who.id, k: r.who.k, name: r.who.name, body: r.body.slice(0, 1000) }; return answer(tf('vmAsk', { n: r.who.name, m: r.body }), { more: true, stay: true, btns: [[t('send'), 'yes'], [t('cancel'), 'no']] });
    case 'help': S.meSub = 'voice'; go('me'); S.meSub = 'voice'; render(true); return answer(t('vHelp'));
  }
  const local = window.Tree && Tree.answerLocal(raw); if (local) return answer(local, { more: true });
  answer(tf('vUnknown', { q: raw }), { more: vAsk < 1, stay: true });
}
async function voiceReport() { let r = {}; try { r = Voice ? await Voice.report() : { web: true }; } catch (e) { r = { err: String(e.message || e) }; } return 'Breath ' + VERSION + ' voice\n' + JSON.stringify(Object.assign(r, { shown: S.voice ? S.voice.code : null, tts: !!TTS }), null, 1); }
