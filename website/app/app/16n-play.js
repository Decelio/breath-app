// What Google Play asks for (1.0.55, his yes of 2026-12-29): the terms of use before anything social, the notice of a new version, and what the version from the store leaves out.
// D.play = this app came from Google Play (checkSource in 17-start). The timetables of trams and buses may not be used there (docs/google-play.md): tramOn().
const TERMS_V = '2026-12-29', tramOn = () => !D.play, termsUrl = () => 'https://decelio.com/terms.html' + (D.lang === 'fa' ? '#fa' : ''), PRIV_URL = 'https://decelio.com/privacy.html';
const termsOk = () => !!(D.terms && D.terms.v === TERMS_V);
// every place where somebody writes, shows or reads what people made; whoever has not agreed sees the rules first
const SOC_KEYS = ['cv', 'person', 'posting', 'postEdit', 'pageEdit', 'gp', 'gpEdit', 'group', 'chNew', 'post', 'cvNew', 'con', 'cheerFor', 'prMsg', 'prInv', 'duel', 'chBoard'];
const termsAsk = () => Cloud.enabled && !termsOk() && D.profile.onboarded && (S.screen === 'together' || SOC_KEYS.some((k) => S[k]));
function termsYes() { D.terms = { v: TERMS_V, at: Date.now() }; save(); termsSend(); }
async function termsSend() { const T = D.terms; if (!T || T.sent === D.cloud.uid || !Cloud.enabled || !D.cloud.uid) return; try { await Cloud.termsAccept(T.v); T.sent = D.cloud.uid; save(); } catch (e) { /* an older server: tried again at the next sync */ } }
function termsNo() { SOC_KEYS.forEach((k) => { if (k === 'cv' && S.cv) Chat.close(); S[k] = null; }); if (S.screen === 'together') go('home', true); else render(true); }
function vTerms() { const r = (i, k) => `<div class="row" style="gap:12px;align-items:flex-start">${ic(i, 20)}<span class="grow" style="line-height:1.65">${t(k)}</span></div>`;
  return `<div class="ov" id="termsS" role="dialog" aria-label="${t('tmT')}" style="background:rgba(17,24,39,.5);justify-content:flex-end;z-index:95"><div class="card col c-green" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:14px;max-height:92%;overflow-y:auto"><h3>${t('tmT')}</h3><p style="margin:0;line-height:1.7">${t('tmP')}</p>${r('heart', 'tm1')}${r('lock', 'tm2')}${r('flag', 'tm3')}${r('users', 'tm4')}
   <div class="row wrap" style="gap:8px"><a class="btn sm soft" href="${termsUrl()}">${t('tmRead')}</a><a class="btn sm soft" href="${PRIV_URL}">${t('readPrivacy')}</a></div><button class="btn" data-a="tm-yes">${t('tmYes')}</button><button class="btn line" data-a="tm-no">${t('notNow')}</button></div></div>`; }
// under the button of the page with name, age and e-mail
const termsLine = () => `<p class="mut" id="obTerms" style="text-align:center;margin:0;line-height:1.7">${tf('obTerms', { a: `<a href="${termsUrl()}" style="display:inline-flex;align-items:center;min-height:48px;color:var(--green-d)">${t('tmLink')}</a>`, b: `<a href="${PRIV_URL}" style="display:inline-flex;align-items:center;min-height:48px;color:var(--green-d)">${t('tmPriv')}</a>` })}</p>`;
// under 13 nothing leaves the phone: steps, ways, health and looks work, friends, chats and rankings do not
const isKid = () => D.profile.age === 'u13', socTxt = () => t(isKid() ? (D.cloud.uid ? 'kidOffAcc' : 'kidOff') : 'liveSoon');
// ---------- a new version in Google Play ----------
let UpdP = plug('BreathUpdate'), updAt = 0;   // let: the tests put a shop in its place
if (UpdP && UpdP.addListener) UpdP.addListener('update', (e) => { S.upd = { st: e.state }; render(true); });
async function updLook() { if (!UpdP || !D.play || Date.now() - updAt < 36e5) return; updAt = Date.now(); try { const r = await UpdP.check(); if (r.state === 'ready' || (r.state === 'new' && D.updNo !== r.code)) { S.upd = { st: r.state, code: r.code }; render(true); } } catch (e) { /* no Google Play on this phone, or no internet */ } }
const vUpd = () => { const U = S.upd; if (!U || !(U.st === 'new' || U.st === 'ready') || recording()) return ''; const r = U.st === 'ready';
  return `<div class="card row c-green" id="updC" role="status"><div class="icon">${ic(r ? 'check' : 'sparkle', 22)}</div><div class="grow"><b>${t(r ? 'updReady' : 'updNew')}</b><div class="mut">${t(r ? 'updReadyH' : 'updNewH')}</div></div><div class="col" style="gap:6px"><button class="btn sm" data-a="${r ? 'upd-end' : 'upd-go'}">${t(r ? 'updEnd' : 'updGo')}</button>${r ? '' : `<button class="btn sm soft" data-a="upd-no">${t('notNow')}</button>`}</div></div>`; };
Object.assign(A, {
  'tm-yes': () => { termsYes(); haptic('success'); render(true); }, 'tm-no': () => termsNo(),
  'upd-go': async () => { S.upd = null; render(true); try { await UpdP.start(); } catch (e) { toast(t('netErr')); } }, 'upd-end': () => UpdP.finish().catch(() => toast(t('netErr'))), 'upd-no': () => { D.updNo = S.upd.code; S.upd = null; save(); render(true); },
  'plan-gtram': () => { const P = S.plan; openLink('https://www.google.com/maps/dir/?api=1' + (P.from ? '&origin=' + P.from.map((x) => x.toFixed(5)).join(',') : '') + '&destination=' + P.to.la.toFixed(5) + ',' + P.to.lo.toFixed(5) + '&travelmode=transit'); }
});
