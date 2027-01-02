// The full report of one phone (1.0.61, his wish of 2027-01-01: "sometimes the fault may be my phone, its hardware or its system"). In the admin panel; copied by hand, never sent.
// Its parts: the phone (PhoneReport.java), what became of every reminder (CareLog.java), settings, account and push, faults of the pages, then the step check with the detection. No names, messages, e-mail or places.
const ERR_K = 'breath_errs';
const errLog = () => { try { return JSON.parse(localStorage.getItem(ERR_K) || '[]'); } catch (e) { return []; } };
function errKeep(m, at) { try { const L = errLog(), x = String(m || '?').replace(/\S+@\S+/g, '(mail)').slice(0, 220) + (at ? ' @ ' + at : ''), z = L[L.length - 1]; if (z && z.m === x) { z.n = (z.n || 1) + 1; z.t = Date.now(); } else L.push({ t: Date.now(), v: VERSION, m: x }); localStorage.setItem(ERR_K, JSON.stringify(L.slice(-25))); } catch (e) { /* no room: nothing to keep */ } }
addEventListener('error', (e) => { if (e.message) errKeep(e.message, String(e.filename || '').split('/').pop() + ':' + e.lineno); });
addEventListener('unhandledrejection', (e) => errKeep('promise: ' + ((e.reason && e.reason.message) || e.reason)));
// why Android ended a process (ApplicationExitInfo)
const END_WHY = ['unknown', 'ended itself', 'killed by a signal', 'LOW MEMORY', 'CRASH', 'CRASH (native)', 'NOT ANSWERING', 'failed to start', 'a permission was changed', 'USED TOO MUCH', 'STOPPED BY THE PERSON (force stop, or swiped away on some phones)', 'the profile was stopped', 'something it needs ended', 'other', 'FROZEN', 'the app was changed', 'the app was updated'];
const careName = (s) => s.replace(/^(\d+)/, (x) => (x >= 210 && x <= 217 ? 'water' + (x - 209) : { 101: 'daily walk', 102: 'quiet day', 4242: 'sitting' }[x] || x));
const repAt = (v) => (+v ? new Date(+v).toLocaleString('sv').slice(5, 16) : '-');
function phoneLines(P) { if (!P) return ['phone: no answer (an older installation or the browser)'];
  const line = (k, o) => `${k}: ` + Object.entries(o || {}).map(([a, v]) => `${a} ${/^(installed|updated)$/.test(a) ? repAt(v) : typeof v === 'object' && v ? JSON.stringify(v) : v}`).join(' | '), R = P.reminders || {};
  const log = String(R.log || '').split('\n').filter(Boolean).map((l) => { const [a, b, n, ...w] = l.split('|'); return `${repAt(a)}${+n > 1 ? ' to ' + repAt(b) + ' (' + n + ' times)' : ''} ${careName(w.join('|'))}`; });
  const ends = ((P.ends || {}).list || []).map(([when, why, imp, txt]) => `${repAt(when)} ${END_WHY[why] || why} | importance ${imp}${txt && txt !== 'null' ? ' | ' + txt : ''}`);
  return ['phone', 'app', 'battery', 'notices', 'allowed', 'sensors', 'work'].map((k) => line(k, P[k])).concat('', '--- reminders', `daily: ${(R.daily || []).map(careName).join(' | ') || 'NONE PLANNED'}`, `sitting: ${R.sitting || '?'} | last ${repAt(R.sitting_last)}`, R.error ? [R.error] : [], log, '', '--- who ended Breath', ends); }
function appLines() { const SE = D.settings, r = resting(), plain = Object.entries(SE).filter(([, v]) => typeof v === 'boolean' || typeof v === 'number').map(([k, v]) => `${k} ${v}`).join(' | ');
  return ['', '--- settings', `water ${!!SE.water} | ${plain} | remindAt ${SE.remindAt || '-'} | level ${nLevel()} | resting ${r ? 'until ' + r[1] : 'no'}`, '', '--- account', `signed in ${!!D.cloud.uid} | session until ${repAt(D.cloud.exp)} | lost ${D.cloud.lost || 0} | waiting to be sent ${(D.cloud.queue || []).length} | online ${navigator.onLine} | push address ${!!D.cloud.pushTok} | push permission ${S.pushPerm || '-'}`,
    `kept: activities ${D.acts.length} | language ${D.lang} | time zone ${Intl.DateTimeFormat().resolvedOptions().timeZone} | steps ${S.stepsState || '-'} | auto ${!!S.autoOn}`, '', '--- faults of the pages'].concat(errLog().map((x) => `${repAt(x.t)} ${x.v} ${x.m}${x.n > 1 ? ' x' + x.n : ''}`)); }
async function fullReport() { const Sy = native && !IOS ? plug('BreathSystem') : null; let P = null;
  if (Sy && Sy.report) P = await Promise.race([Sy.report().catch((e) => ({ reminders: { error: String(e && e.message) } })), new Promise((ok) => setTimeout(() => ok(null), 20000))]);
  try { await loadStepDiag(); } catch (e) { errKeep('report: ' + e.message); }
  return [deviceInfo(), 'written ' + repAt(Date.now()), ''].concat(phoneLines(P), appLines(), '', '--- steps and detection', stepReport()).join('\n'); }
const vAdmRep = () => `<div class="card col" id="admFullCard"><h3>${t('admFull')}</h3><p class="mut" style="margin:0;line-height:1.7">${t('admFullH')}</p><button class="btn" data-a="rep-copy" ${S.repBusy ? 'disabled' : ''}>${ic('copy', 18)}${t(S.repBusy ? 'loading' : 'admFullB')}</button>${native && !IOS ? `<button class="btn soft" data-a="rep-ring">${ic('bell', 18)}${t('admRing')}</button>` : ''}</div>`;
// reminders that were due and never rang (HealthAlarm.java notices it with the next planning): said with a way out, in Settings and, from two on, on Home
async function careLook() { const Sy = native && !IOS ? plug('BreathSystem') : null; if (!Sy || !Sy.careMissed) return; try { const n = (await Sy.careMissed({})).n || 0, was = S.careMiss || 0; S.careMiss = n; if (n !== was) render(true); } catch (e) { /* an older installation */ } }
const careMissIn = () => `<b>${tf('careMissT', { n: num(S.careMiss) })}</b><span style="line-height:1.7">${t('careMissP')}${/xiaomi|redmi|poco/i.test(D.maker || '') ? ' ' + t('nrMi') : ''}</span><div class="row wrap" style="gap:8px"><button class="btn sm" data-a="care-fix" data-v="battery">${t('careBat')}</button>${/xiaomi|redmi|poco/i.test(D.maker || '') ? `<button class="btn sm soft" data-a="care-fix" data-v="autostart">${t('careAuto')}</button>` : ''}</div>`;
const vCareMiss = () => (S.careMiss > 0 ? `<div class="tint c-sun col" id="careMiss" style="gap:8px" role="status">${careMissIn()}</div>` : '');
Object.assign(A, {
  'long-fix': (el) => longFix(el.dataset.v), 'long-keep': (el) => { const a = D.acts.find((x) => String(x.id) === el.dataset.v); if (a) { a.tmOk = 1; save(); render(true); } },
  'care-no': () => { D.careNo = Date.now() + 7 * 864e5; save(); render(true); },
  'care-fix': async (el) => { const Sy = plug('BreathSystem'); try { if (el.dataset.v === 'autostart') await Sy.openSettings({ what: 'autostart' }); else await gpsFix('battery'); await Sy.careMissed({ clear: true }); S.careMiss = 0; } catch (e) { toast(t('cloudErr')); } },
  'rep-copy': async () => { if (S.repBusy) return; admKeep(); S.repBusy = true; render(true); let x = ''; try { x = await fullReport(); } catch (e) { x = deviceInfo() + '\nreport failed: ' + e.message; } admKeep(); S.repBusy = false; render(true); try { await navigator.clipboard.writeText(x); toast(t('copied')); } catch (e) { shareText(x); } },
  'rep-ring': async () => { const Sy = plug('BreathSystem'); try { await Sy.snoozeReminder({ id: 210, mins: 1 }); toast(t('admRingOk')); } catch (e) { toast(t('cloudErr')); } },
});
