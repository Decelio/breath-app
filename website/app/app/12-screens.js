// first start, home, today's idea, recording, summary, history, map of many activities, calendar, insights
// ---------- views ----------
// 1.0.14: "want a Guardian?" left the start (nothing to act on yet); instead: who invited you? (they become your first Guardian)
const OB = ['hello', 'lang', 'you', 'guard', 'perms', 'done'].filter((x) => !(WEBAPP && x === 'perms'));
function vOb() {
  const step = OB[S.ob], col = ['green', 'sky', 'pink', 'purple', 'sun', 'green', 'pink', 'purple', 'sky', 'green'][S.ob];
  const P = D.profile, opt = (field, val, label) => `<button class="chip${P[field] === val ? ' on' : ''}" data-a="ob-set" data-f="${field}" data-v="${val}">${label}</button>`;
  let body = '', mood = 'happy', hero = '';
  if (step === 'hello') { hero = `<div class="col" style="align-items:center;gap:14px;padding:18px 0 6px"><img src="breath-logo.webp" alt="Breath" width="190" height="190" style="border-radius:26px;box-shadow:0 16px 34px rgba(4,38,29,.35)"><h1 style="font-size:46px;letter-spacing:-.5px">${t('appName')}</h1><p class="mut" style="margin:0;font-weight:800;font-size:15px">${t('tagShort')}</p></div>`; body = `<p style="text-align:center;font-size:17px;margin:0;font-weight:700">${t('obHello')}</p>${Cloud.enabled ? `<button class="btn soft" data-a="login-open">${ic('mail', 18)}${t('accSeg2')}</button>` : ''}`; }
  if (step === 'lang') body = `<h2>${t('chooseLang')}</h2><div class="col">${LANGS.map(([c, n]) => `<button class="chip${D.lang === c ? ' on' : ''}" data-a="lang" data-v="${c}" style="min-height:54px;font-family:${c === 'fa' ? 'Vazirmatn' : 'Nunito'}">${n}</button>`).join('')}</div>`;
  if (step === 'you') body = `<h2>${t('qName')}</h2><label class="mut" for="obName">${t('qNameHint')}</label><input id="obName" class="txt" maxlength="24" autocomplete="given-name" value="${esc(P.name)}" placeholder="${t('namePh')}">`
    + `<h3>${t('qAge')}</h3><div class="g3">${['u13', '13-17', '18-24', '25-34', '35-49', '50+'].map((v) => opt('age', v, t('age_' + v))).join('')}</div><p class="mut" style="margin:0;font-size:13px">${t('qAgeWhy')}</p>`
    + (Cloud.enabled && !S.obEdit ? D.cloud.email ? `<div class="tint c-green" style="font-weight:700">${ic('check', 16)} <bdi>${esc(D.cloud.email)}</bdi></div>` : `<h3>${t('accObT')}</h3><p class="mut" style="margin:0">${t(isYoung() ? 'accYoung' : 'accObH')}</p>${accMsg(S.acct || {})}${(S.acct || {}).exists ? `<button class="btn soft" data-a="login-open">${t('accSeg2')}</button>` : ''}${accFields(S.acct || (S.acct = { mode: 'new' }), true)}` : '');
  if (step === 'guard') { mood = 'cheer'; const pre = D.profile.inviter || (S.joinAsk && S.joinAsk.k === 'g' ? S.joinAsk.c : '');
    body = `<h2>${t('gdT')}</h2><p style="margin:0;line-height:1.8">${t('gdP')}</p>${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t('youngGuardian')}</div>` : ''}
    ${Cloud.enabled ? `<div class="card col" style="gap:12px"><b>${t('ivQ')}</b>${dayPick(D.firstN || 3, 'ob-n')}<button class="btn soft" data-a="ob-inv">${ic('share', 18)}${t('ivOb')}</button><div class="mut" style="line-height:1.6">${t('ivObH')}</div></div>` : ''}
    <div class="card row" style="gap:12px;align-items:flex-start"><div class="icon">${ic('lock', 20)}</div><div class="grow"><b>${t('gdSee')}</b><div class="mut" style="line-height:1.6">${t('gdSeeH')}</div></div></div>
    <label class="col" style="gap:6px"><b>${t('gdCode')}</b><input id="obInv" class="txt" dir="ltr" maxlength="40" autocapitalize="none" value="${esc(pre)}" placeholder="@sara.k / ABCD2345" aria-label="${t('qInvitedLabel')}"></label>`; }
  if (step === 'perms') { const r = (id, icon, c, title, hint, ok) => `<div class="card row c-${c}"><div class="icon">${ic(icon)}</div><div class="grow"><b>${title}</b><div class="mut">${hint}</div></div>${ok ? `<span class="pill">${ic('check', 16)}</span>` : `<button class="btn sm soft" data-a="${id}">${t('turnOn')}</button>`}</div>`;
    body = `<h2>${t('qPerms')}</h2><p class="mut" style="margin:0">${native ? t('qPermsHint') : t('webPerms')}</p><div class="card row c-teal"><div class="icon">${ic('check')}</div><div class="grow"><b>${t('permAuto')}</b><div class="mut">${t('permAutoHint')}</div></div>${sw2('ob-autosave', D.settings.autoSave, t('permAuto'))}</div>${r('perm-loc', 'pin', 'green', t('permLoc'), t('permLocHint'), S.permLoc)}${r('perm-steps', 'walk', 'purple', t('permSteps'), t('permStepsHint'), S.stepsState === 'on')}${r('perm-notif', 'bell', 'pink', t('permNotif'), t('permNotifHint'), S.permNotif)}`; }
  if (step === 'done') { mood = 'cheer'; body = `<h1 style="font-size:34px;text-align:center">${P.name ? tf('allSetName', { n: esc(P.name) }) : t('allSet')}</h1><p style="text-align:center;margin:0">${t('allSetHint')}</p>`; }
  const first = S.ob === 0, last = step === 'done';
  return `<div class="scr s-${col}" style="padding:22px 22px 22px">
    <div class="row between">${S.ob > 0 ? `<button class="btn sm soft" data-a="ob-back">${t('back')}</button>` : '<span></span>'}<div class="dots">${OB.map((_, i) => `<i class="${i === S.ob ? 'on' : ''}"></i>`).join('')}</div>${!last ? `<button class="btn sm line" data-a="ob-skip">${first ? t('skipAll') : t('skip')}</button>` : '<span></span>'}</div>
    ${hero || `<div style="display:flex;justify-content:center;padding:4px 0">${Nafi(mood, last ? 170 : step === 'you' ? 60 : step === 'guard' ? 84 : 116, level(), last)}</div>`}
    <div class="col" style="gap:14px">${body}</div><div class="grow"></div>
    ${step === 'you' && Cloud.enabled && !S.obEdit ? termsLine() : ''}
    <button class="btn" data-a="ob-next" style="width:100%">${first ? t('letsStart') : last || S.obEdit ? t('go') : (S.acct || {}).busy ? t('accBusy') : t(step === 'you' && Cloud.enabled ? 'tmNext' : 'next')}</button>
    ${first ? `<p class="mut" style="text-align:center;margin:0">${t('allOptional')}</p>` : ''}</div>`;
}

const sw2 = (a, on, label) => `<button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label || '')}" data-a="${a}"><i></i></button>`;
// drinking and standing up: a small counter that stays on this phone, and the two reminders one tap away
const careWater = () => (D.care && D.care.d === today() ? D.care.w : 0);
function vCare() { const w = careWater(), SE = D.settings; return `<div class="card col" style="gap:12px"><div class="row between"><h3>${t('careT')}</h3><button class="btn sm soft" data-a="care-set">${ic('settings', 16)}${t('careSet')}</button></div>
  <div class="g2" style="gap:10px"><div class="ctile"><button class="row" data-a="water-add" aria-label="${t('waterAdd')}" style="width:100%;min-height:48px;gap:10px;text-align:start">${ic('glass', 28)}<b class="grow">${num(w)}/${num(8)}</b>${ic('plus', 20)}</button><span class="mut">${t('waterAdd')}</span><div class="glasses" aria-hidden="true">${[...Array(8)].map((_, i) => `<i class="${i < w ? 'on' : ''}"></i>`).join('')}</div><button class="chip${SE.water ? ' on' : ''}" data-a="water" aria-pressed="${!!SE.water}">${ic('bell', 15)} ${t(SE.water ? 'careOn' : 'careOff')}</button></div>
   <div class="ctile"><button class="row" data-a="why" data-v="sit" style="width:100%;min-height:48px;gap:10px;text-align:start">${ic('chair', 28)}<b class="grow">${num(SE.moveMins)} ${t('uMin')}</b></button><span class="mut">${t('sitT')}</span><div class="grow"></div><button class="chip${SE.moveOn ? ' on' : ''}" data-a="move-on" aria-pressed="${!!SE.moveOn}">${ic('bell', 15)} ${t(SE.moveOn ? 'careOn' : 'careOff')}</button></div></div></div>`; }
// ---------- mutualism: what each side gives and gets ----------
function vMutual() { const m = rangeActs('month'), km = sum(m, (a) => a.km), co2 = sum(m, (a) => a.co2 || 0), ap = m.some((a) => a.est) ? '≈\u00a0' : '', k = S.mut || 'you';
  const N = [['you', 'user'], ['city', 'city'], ['shop', 'shop'], ['earth', 'globe']];
  return `${subHead(t('mutT'))}<div class="card col" style="align-items:center;text-align:center;gap:10px">${Nafi('cheer', 110, level())}<h2 style="font-size:22px">${t('mutH')}</h2><p style="margin:0;line-height:1.7">${t('mutP')}</p></div>
  <div class="mring" role="tablist">${N.map(([x, i]) => `<button role="tab" aria-selected="${k === x}" class="${k === x ? 'on' : ''}" data-a="mut" data-v="${x}">${ic(i, 26)}<b>${t('mu_' + x)}</b></button>`).join('')}</div>
  <div class="card col"><div class="row" style="align-items:flex-start"><div class="icon">${ic('hand', 20)}</div><div class="grow"><b>${t('mutGives')}</b><div>${t('mu_' + k + '_g')}</div></div></div><div class="row" style="align-items:flex-start"><div class="icon">${ic('gift', 20)}</div><div class="grow"><b>${t('mutGets')}</b><div>${t('mu_' + k + '_r')}</div></div></div></div>
  <div class="card col"><h3>${t('mutMine')}</h3><div class="g2">${stBtn(ap + num(km, 1) + ' ' + t('km'), t('mutKm'), 'km')}${stBtn(ap + num(co2, 1) + ' ' + t('uKg'), t('mutCo2'), 'co2')}</div><button class="btn" data-a="start" data-v="walk">${ic('walk', 18)}${t('mutGo')}</button></div>
  ${isYoung() || !Cloud.enabled ? '' : `<div class="card" style="padding:4px 18px"><div class="set"><div class="grow"><b>${t('insOpt')}</b><div class="mut">${t('insOptH')}</div></div>${sw2('ins-opt', !!D.settings.insights, t('insOpt'))}</div></div>`}`; }
const stBtn = (v, l, k, id) => `<button class="st" data-a="why" data-v="${k}"><b class="big"${id ? ` id="${id}"` : ''}>${v}</b><span class="mut">${l}</span></button>`;
// tap a number: what it means and where it comes from
const WHY = { km: ['distance', 'map', 'insights'], time: ['time', 'clock'], pace: ['avgPace', 'run'], co2: ['co2Saved', 'leaf', 'mutual'], gain: ['elevation', 'mountain'], steps: ['shareSteps', 'walk'], points: ['greenPoints', 'trophy', 'impact'], streak: ['streakT', 'drop', 'soil'], days: ['pDays', 'cal'], acts: ['pActs', 'list', 'insights'], sit: ['sitT', 'chair', 'care'], kcal: ['hlKcal', 'flame', 'health'] };
function vWhy() { const k = S.why, W = WHY[k] || WHY.km; return sheet('why-x', `<div class="row" style="gap:12px"><div class="icon">${ic(W[1], 22)}</div><h3 class="grow">${t(W[0])}</h3></div><p style="margin:0;font-size:16px;line-height:1.7">${t('why_' + k)}</p>${k === 'streak' ? vSoil() : k === 'co2' ? tenEntry() : ''}${W[2] === 'soil' ? '' : W[2] ? `<button class="btn" data-a="why-go" data-v="${W[2]}">${t('why_go_' + W[2])}</button>` : ''}`); }
function vStarter() {
  if (D.starterHidden) return '';
  const steps = [[!!(D.acts && D.acts.length), WEBAPP ? 'firstWalk' : 'st1', 'start'], [!!D.invitedOnce, 'st2', 'invite'], [!!D.chJoinedOnce, 'st3', 'st-ch'], [!!D.guideSeen, 'st4', 'st-guide']];
  const done = steps.filter((x) => x[0]).length;
  if (done === steps.length) { return D.starterCelebrated ? '' : `<div class="card row c-green" style="gap:10px">${Nafi('cheer', 56, level())}<b class="grow">${t('st_done')}</b><button class="btn sm soft" data-a="st-hide">${t('close')}</button></div>`; }
  return `<div class="card col c-green" style="gap:8px"><div class="row between"><h3>${ic('sparkle', 20)} ${t('st_T')}</h3><span class="pill">${num(done)}/${num(steps.length)}</span></div>
   <div class="bar"><i style="width:${done / steps.length * 100}%"></i></div>
   ${steps.map(([ok, k, a]) => `<button class="lrow" data-a="${ok ? 'noop' : a}" data-v="walk" style=""><span style="width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none;${ok ? 'background:var(--green);color:#fff' : 'border:2px solid var(--line)'}">${ok ? ic('check', 14) : ''}</span><span class="grow" style="text-align:start;${ok ? 'color:var(--green-d,#047857);font-weight:800' : ''}">${t(k)}</span>${ok ? '' : ic('chev', 18)}</button>`).join('')}
   <button class="mut" data-a="st-hide" style="background:none;border:0;align-self:flex-end;min-height:44px;min-width:64px;font-size:13px">${t('st_hide')}</button></div>`;
}
// Home (1.0.23): one look tells the day. A landscape with the sapling, one idea for today, the week as a garden, and at most ONE notice.
// Everything else has its own place: tools and rewards under Me, activities and Earth Score under History.
// ---------- the water in the soil (1.0.32, soil.js): a quiet day does not take the days away ----------
const drops = (w) => `<span class="drops" role="img" aria-label="${tf('soilHas', { n: num(w) })}">${[...Array(Soil.MAX)].map((_, i) => `<i class="${i < w ? 'on' : ''}">${ic('drop', 22)}</i>`).join('')}</span>`;
const vSoil = () => { const s = soil(); return `<div class="tint row between"><b>${t('soilT')}</b>${drops(s.w)}</div><p class="mut" style="margin:0;line-height:1.7">${tf('soilRule', { n: num(soilMin()) })}</p><button class="btn soft" data-a="life">${ic('heart', 18)}${t('lifeB')}</button>`; };
function vDry() {
  const y = daysAgo(1), n = dryRun(); if (!n || D.dryOk === y || activeDay(today()) || resting() || !D.profile.onboarded) return ''; const s = soil(); if (!s.n) return '';
  const st = D.stepHist[y], i = Math.floor(Date.now() / 864e5) % 3;
  return `<div class="card col dry c-green" style="gap:12px"><div class="row" style="gap:12px;align-items:flex-start">${Nafi('sleepy', 72, level())}<div class="grow"><b style="font-size:17px">${t('soilD' + i)}</b><p style="margin:4px 0 0;line-height:1.7">${st > 0 ? tf('soilSt', { n: num(st) }) + ' ' : ''}${s.lost ? tf('soilBack', { n: num(s.n) }) : tf('soilKept', { n: num(s.n) })} ${t('soilToday')}</p></div></div>
   <div class="row between"><span class="mut">${t('soilT')}</span>${drops(s.w)}</div><div class="g2"><button class="btn soft" data-a="life">${t('lifeB')}</button><button class="btn" data-a="dry-ok">${t('soilGo')}</button></div></div>`; }
// the page of a tapped reminder (1.0.33): 4242 = sitting, 101 = daily walk, 102 = the morning after a quiet day, 210-217 = water
const laterKind = (id) => id === 4242 ? 'move' : id === 101 ? 'walk' : id === 102 ? 'soil' : 'water';
function vLater() { const id = S.later, k = laterKind(id), b = (v, i, h) => `<button class="saopt" data-a="later-go" data-v="${v}"><span>${ic(i, 22)}</span><div class="grow"><b>${h}</b></div>${ic('chev', 18)}</button>`;
  return sheet('later-x', `<div class="row" style="gap:12px"><div class="icon">${ic({ move: 'chair', walk: 'walk', soil: 'drop', water: 'glass' }[k], 22)}</div><h3 class="grow">${t('lt_' + k)}</h3>${ib('later')}</div><p style="margin:0;line-height:1.7">${t('lt_' + k + 'P')}</p>
   ${k === 'water' ? `<button class="btn" data-a="later-drank">${ic('glass', 18)}${t('ltDrank')}</button>` : k === 'soil' ? `<button class="btn" data-a="life">${ic('heart', 18)}${t('lifeB')}</button>` : `<button class="btn" data-a="later-walk">${ic('walk', 18)}${t('ltWalk')}</button>`}
   ${b(15, 'clock', t('lt15'))}${b(60, 'clock', t('lt60'))}${IOS && k === 'water' ? '' : b('day', 'cal', t('ltDay'))}${b('off', 'bell', t('ltOff'))}<button class="btn soft" data-a="later-set">${ic('settings', 18)}${t('ltSet')}</button>`); }
function vLife() { const n = dryRun(), b = (v, i, h) => `<button class="saopt" data-a="life-set" data-v="${v}"><span>${ic(i, 22)}</span><div class="grow"><b>${h}</b></div>${ic('chev', 18)}</button>`;
  return sheet('life-x', `<div class="row"><h3 class="grow">${t('lifeT')}</h3>${ib('soil')}</div><p style="margin:0;line-height:1.7">${t('lifeH')}</p>${n ? b(0, 'check', t(n > 1 ? 'lifePastN' : 'lifePast')) : ''}${b(3, 'cal', t('life3'))}${b(7, 'cal', t('life7'))}${b(30, 'heart', t('life30'))}<p class="mut" style="margin:0;font-size:13px">${t('lifeP')}</p>`); }
const homeNotice = () => [
  () => (Cloud.enabled ? serverCard() : ''),
  vUpd,
  () => (mapNeed() ? mapCard() : ''),   // a walk came without its route and Android still says no: that comes before "we saved your walk" (31 Dec: he walked 20 minutes and nothing told him why there was no route)
  vDry,
  () => S.autoSavedN ? `<div class="card row c-green" style="gap:10px;align-items:center" role="status">${ic('check', 20)}<div class="grow"><b>${tf('autoSavedN', { n: num(S.autoSavedN) })}</b><div class="mut" style="font-size:13px">${t('autoSavedHint')}</div></div><button class="btn sm soft" data-a="auto-seen">${t('autoSavedSee')}</button></div>` : '',
  () => D.inbox.length ? `<div class="card col inbox c-green"><div class="row between"><h3>${ic('inbox', 20)} ${t('detected')} (${num(D.inbox.length)})</h3>${D.inbox.length > 1 ? `<button class="btn sm" data-a="in-all">${t('saveAll')}</button>` : ''}</div>
   <div class="col" style="gap:10px;max-height:340px;overflow-y:auto">${D.inbox.slice().reverse().map((f) => `<div class="row"><div class="icon k-${f.kind}" style="width:40px;height:40px;color:#fff">${ic(KINDS[f.kind].ic, 20)}</div><div class="grow"><b>${t(f.kind)} · ${num(Math.round(f.secs / 60))} ${t('uMin')}</b><div class="mut">${new Date(f.ts).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${f.gps ? ic('pin', 12) + ' ' : '≈\u00a0'}${num(autoKm(f), 1)} ${t('km')}${f.commute ? ` · <span class="pill c-sky" style="padding:2px 8px">${t('commuteTag')}</span>` : ''}</div></div><button class="btn sm" data-a="in-save" data-v="${f.id}">${t('save')}</button><button class="icon" data-a="in-drop" data-v="${f.id}" aria-label="${t('dismiss')}" style="width:40px;height:40px;background:var(--line);color:var(--mut)">${ic('x', 16)}</button></div>`).join('')}</div>
   <div class="mut">${t('detectedHint')}</div></div>` : '',
  () => native && S.hcAvail && !D.settings.health && !D.hcDismissed ? `<div class="card row c-sky"><div class="icon">${ic('heart')}</div><div class="grow"><b>${t('hcPromptT')}</b><div class="mut">${t('hcHint')}</div></div><div class="col" style="gap:6px"><button class="btn sm" data-a="hc">${t('connect')}</button><button class="btn sm soft" data-a="hc-no">${t('notNow')}</button></div></div>` : '',
  mapCard,
  () => Cloud.enabled && !D.cloud.email && D.acts.length >= 3 && !D.accNo ? `<div class="card row c-sky"><div class="icon">${ic('mail', 22)}</div><div class="grow"><b>${t('accNudgeT')}</b><div class="mut">${t('accNudgeH')}</div></div><div class="col" style="gap:6px"><button class="btn sm" data-a="acct">${t('accSave')}</button><button class="btn sm soft" data-a="acc-no">${t('notNow')}</button></div></div>` : '',
  () => (S.careMiss > 1 && !(D.careNo > Date.now()) ? `<div class="card col c-sun" id="careCard" style="gap:10px">${careMissIn()}<button class="btn sm soft" data-a="care-no">${t('notNow')}</button></div>` : ''),   // reminders that Android never let ring
  () => { const w = watchGap(); return w ? `<div class="card col c-sky" id="hwCard" style="gap:10px"><div class="row" style="gap:12px"><div class="icon">${ic('watch', 22)}</div><div class="grow"><b>${t('hwcT')}</b><div style="line-height:1.7">${w.at ? tf('hwcLast', { n: esc(w.name), t: ago(w.at) }) : tf(w.off ? 'hwcOff' : 'hwcNone', { n: esc(w.name) })}</div></div></div><div class="row" style="gap:8px"><button class="btn sm" data-a="${w.off ? 'hc' : 'hc-help'}">${t(w.off ? 'connect' : 'hwcSee')}</button><button class="btn sm soft" data-a="hw-no">${t('notNow')}</button></div></div>` : ''; },
  () => mailOpen() && !(D.mqNo > Date.now()) ? `<div class="card row c-sky" id="mqCard"><div class="icon">${ic('mail', 22)}</div><div class="grow"><b>${t('mqCardT')}</b><div class="mut" dir="ltr" style="text-align:start;overflow-wrap:anywhere">${esc(D.cloud.email)}</div></div><div class="col" style="gap:6px"><button class="btn sm" data-a="mq-open">${t('mqRowB')}</button><button class="btn sm soft" data-a="mq-no">${t('notNow')}</button></div></div>` : '',
  () => (() => { const g = goalAdvice(); return g ? `<div class="card col c-purple"><b>${g.down ? tf('goalDown', { n: num(g.n) }) : tf('goalUp', { n: num(g.n) })}</b><div class="row"><button class="btn sm" data-a="goal-set" data-v="${g.n}" data-w="${g.wk}">${tf('useGoal', { n: num(g.n) })}</button><button class="btn sm soft" data-a="goal-keep" data-w="${g.wk}">${t('keepGoal')}</button></div></div>` : ''; })(),
  statCard,
  vStarter
].reduce((h, f) => h || f(), '');
const M_ART = { walk1: 'stop', half: 'stop', goal: 'stop', bike: 'bike', cheer: 'heart', breathe: 'air', report: 'fix' };
// ---------- a little more than usual (1.0.28, coach.js) ----------
const upMin = (k, ride) => sum(onDay(k).filter((a) => (ride ? isRide(a.kind) : FOOT[a.kind])), (a) => (a.secs || 0) / 60);
// shift 1 = the plan for tomorrow (for the reminder), where today already counts as yesterday
function upPlan(shift) { shift = shift || 0; const L = [...Array(21)].map((_, i) => daysAgo(i + 1 - shift)), foot = L.map((k) => upMin(k, false)), bike = L.map((k) => upMin(k, true)), ride = sum(bike, (x) => x) > sum(foot, (x) => x);
  const p = Coach.plan(ride ? bike : foot), n = Math.floor(Date.now() / 864e5) + shift + (S.upN || 0), W = ride ? UP_RIDE : UP_WALK; return Object.assign(p, { ride, kind: ride ? 'bike' : 'walk', done: shift ? 0 : upMin(today(), ride), way: W[n % W.length], more: Math.max(0, p.goal - p.usual) }); }
const UP_WALK = ['stop', 'long', 'next', 'turn', 'errand'], UP_RIDE = ['rlong', 'rerrand', 'rpark'];
const upTitle = (p) => p.why === 'up' ? tf(p.ride ? 'upRide' : 'upWalk', { n: num(p.goal), u: num(p.usual) }) : tf('up_' + p.why, { n: num(p.goal), u: num(p.usual) });
const upWay = (p) => tf('upw_' + p.way, { m: num(p.more || 5), h: num(Math.max(1, Math.round((p.more || 5) / 2))) });
function checkUp() { const k = today(); if (D.upDay === k || !onDay(k).length) return; const p = upPlan(); if (p.done < p.goal) return; D.upDay = k; addPoints(5); save(); toast(tf('upDone', { n: num(p.goal) })); haptic('success'); }
function vUp() { const p = upPlan(), left = Math.max(0, Math.ceil(p.goal - p.done)), W = (p.ride ? UP_RIDE : UP_WALK);
  return sheet('up-x', `<h3 style="font-size:21px;line-height:1.5">${upTitle(p)}</h3>
  <div class="upbar" aria-hidden="true"><i style="width:${Math.min(100, p.done / p.goal * 100)}%"></i>${p.usual && p.usual < p.goal ? `<u style="inset-inline-start:${p.usual / p.goal * 100}%"></u>` : ''}</div>
  <div class="row between mut"><span>${p.done >= 1 ? tf('upSoFar', { d: num(Math.floor(p.done)), l: num(left) }) : p.usual ? tf('upUsual', { u: num(p.usual) }) : t('upFirst')}</span><b>${num(p.goal)} ${t('uMin')}</b></div>
  ${p.why === 'rest' ? '' : `<div class="card row" style="gap:12px;background:var(--green-t);border:0"><i style="width:84px;border-radius:14px;overflow:hidden;flex:none">${Scene.art(p.ride ? 'bike' : 'stop')}</i><div class="grow"><b>${upWay(p)}</b></div></div>
  ${W.length > 1 ? `<button class="btn soft" data-a="up-other">${t('upOther')}</button>` : ''}`}
  <button class="btn" data-a="plan-open" data-v="${p.kind}">${ic('route', 18)}${t('planUp')}</button>
  <button class="btn soft" data-a="start" data-v="${p.kind}">${ic('play', 18)}${t('upGo')}</button>`); }
function vIdea() {
  const rs = resting(); if (rs) return `<button class="idea" data-a="rest-off"><i>${Scene.art('done')}</i><span><small>${t('restOn')}</small><b>${t('restHome')}</b><em>${tf('restUntil', { d: new Date(rs[1] + 'T12:00').toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }) })}. ${t('restTap')}</em></span>${ic('chev', 18)}</button>`;
  if (!D.acts.length) return `<button class="idea" data-a="start" data-v="walk"><i>${Scene.art('stop')}</i><span><small>${t('ideaT')}</small><b>${t('firstWalk')}</b><em>${t('firstWalkHint')}</em></span>${ic('chev', 18)}</button>`;
  const card = (id, title, sub) => `<button class="idea" data-a="m-go" data-v="${id}"><i>${Scene.art(M_ART[id])}</i><span><small>${t('ideaT')}</small><b>${title}</b>${sub ? `<em>${sub}</em>` : ''}</span>${ic('chev', 18)}</button>`;
  const p = upPlan();   // walking first, a little more than usual: replacing a short trip is what Breath is for
  if (p.done < p.goal) return `<button class="idea" data-a="up-open"><i>${Scene.art(p.ride ? 'bike' : 'stop')}</i><span><small>${t('ideaT')}</small><b>${p.done >= 3 ? tf('upLeft', { l: num(Math.ceil(p.goal - p.done)), n: num(p.goal) }) : upTitle(p)}</b>${p.why === 'rest' ? '' : `<em>${upWay(p)}</em>`}</span>${ic('chev', 18)}</button>`;
  const m = missionsToday().find((x) => !x.done && x.id !== 'half' && x.id !== 'goal');
  return m ? card(m.id, t('m_' + m.id)) : `<div class="idea"><i>${Scene.art('done')}</i><span><small>${t('ideaT')}</small><b>${t('ideaDone')}</b></span></div>`;
}
function vGarden() {
  const now = new Date(), wd = wkDay(now);
  return `<div class="col" style="gap:4px"><div class="row between"><div class="row" style="gap:6px"><h3>${t('gardenT')}</h3>${ib('week')}</div><button class="icon" data-a="share-week" aria-label="${t('shareWeek')}" style="width:44px;height:44px;background:none;color:var(--green-d)">${ic('share', 19)}</button></div><div class="garden">${[...Array(7)].map((_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - wd, 12), k = dk(d.getTime()), nm = d.toLocaleDateString(LOC(), { weekday: 'narrow' });
    if (i > wd) return `<div>${Nafi.day(null)}<span>${nm}</span></div>`;
    const st = i === wd ? stepsToday() : D.stepHist[k] || 0;
    return `<button class="${i === wd ? 'on' : ''}" data-a="day-open" data-v="${k}" aria-label="${esc(d.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}: ${num(st)}">${Nafi.day(dayAll(k))}<span>${nm}</span></button>`; }).join('')}</div></div>`;
}
function vHome() {
  const P = D.profile, st = stepsToday(), goal = P.goalSteps || 6000, pct = Math.min(1, st / goal), R = 112, C = 2 * Math.PI * R, h = new Date().getHours(), sk = skinHome(Scene.when(h, isDark())), k = sk.k;
  const mood = pct >= 1 ? 'cheer' : pct >= 0.5 ? 'walk' : h < 9 && h > 4 ? 'sleepy' : 'wave', chip = (v, live, val, l, i) => `<button data-a="why" data-v="${v}">${ic(i, 19)}<b data-live="${live}">${val}</b><span>${l}</span></button>`;
  const head = `<div class="row between hd"><div><small>${t(h >= 5 && h < 12 ? 'helloM' : h >= 12 && h < 18 ? 'helloA' : 'helloE')}</small><h2 dir="auto">${P.name ? esc(P.name) : t('friendCap')}</h2></div><div class="row" style="gap:8px">${ib('sapling').replace('ibtn', 'ibtn hinfo')}${bellBtn()}</div></div>`, perm = `${native && S.stepsState !== 'on' ? `<button class="btn sm" data-a="perm-steps">${ic('walk', 16)}${t('turnOnSteps')}</button>` : ''}`;
  return `<div class="scr home">
  ${sk.photo ? vPhotoTop(sk.photo, { head, perm, st, pct, mood }) : `<div class="hh ${k}">${sk.sc}
   ${head}
   <button class="hn" data-a="why" data-v="steps"><b data-live="stepsToday">${num(st)}</b><span data-live="stepsLeft">${stepsLeft()}</span></button>
   ${perm}
   <div class="hr"><svg viewBox="0 0 250 250" role="img" aria-label="${num(st)} / ${num(goal)}"><circle cx="125" cy="125" r="${R}" fill="none" stroke="rgba(255,255,255,${k === 'day' ? '.65' : '.32'})" stroke-width="9"/><circle data-ring="steps" cx="125" cy="125" r="${R}" fill="none" stroke="${k === 'day' ? skinNow() ? 'var(--green-d)' : '#1F7A4B' : '#FFD666'}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 125 125)"/></svg><span class="rdone" ${pct >= 1 ? '' : 'hidden'}>${ic('check', 20)}</span><button class="tree" data-m="${mood}" data-a="tt-open" aria-label="${t('ttAsk')}">${Nafi(mood, 196, level(), playful())}</button></div>
  </div>`}
  <div class="hs"><div class="hchips${isYoung() ? '' : ' h4'}">${chip('km', 'stepsKm', num(dayWay(today()).km, 1) + ' ' + t('km'), t('today') + (real ? '' : ' · ' + t('demoTag')), 'route')}${isYoung() ? '' : chip('kcal', 'kcal', kcalTxt(dayKcal(today())), t('sbKcal'), 'flame')}${co2Chip()}${chip('streak', 'streak', num(streak()), t('streakDays'), 'drop')}</div>
  ${vNews()}${vWkCard()}${dailyIdea() || vIdea()}${vWeek()}${D.acts.length ? `<button class="msall" data-a="more" data-v="ms">${missionsToday().map((m) => `<i class="${m.done ? 'on' : ''}">${m.done ? ic('check', 12) : ''}</i>`).join('')}<span>${t('msAll')}</span>${ic('chev', 15)}</button>` : ''}${homeNotice()}${vGarden()}</div></div>`;
}
const stepsLeft = () => { const n = (D.profile.goalSteps || 6000) - stepsToday(); return n > 0 ? tf('stepsLeft', { n: num(n) }) : t('stepsFull'); };
// Tools (under Me): water and sitting, breathing, a report for the city, voice
function vTools() { const row = (a, i, l, h) => `<button class="saopt" data-a="${a}"><span>${ic(i, 22)}</span><div class="grow"><b>${l}</b><div class="mut">${h}</div></div>${ic('chev', 18)}</button>`;
  return `${subHead(t('toolsT'))}${vCare()}${row('breathe', 'wind', t('breatheTitle'), t('breatheSub'))}${row('report', 'wrench', t('reportTitle'), t('reportSub'))}${WEBAPP || IOS ? '' : `<button class="saopt" data-a="me-sub" data-v="voice"><span>${ic('mic', 22)}</span><div class="grow"><b>${t('voiceCommands')}</b></div>${ic('chev', 18)}</button>`}${`<button class="saopt" data-a="me-sub" data-v="reports"><span>${ic('list', 22)}</span><div class="grow"><b>${t('myReports')}</b></div>${D.reports.length ? num(D.reports.length) : ''}${ic('chev', 18)}</button>`}${`<button class="saopt" data-a="me-sub" data-v="mutual"><span>${ic('hand', 22)}</span><div class="grow"><b>${t('mutT')}</b><div class="mut">${t('mutTease')}</div></div>${ic('chev', 18)}</button>`}`; }
// "More": what is needed less often, one tap away
function vMore() { if (S.more === 'ms') return sheet('more-x', `<h3>${t('msAll')}</h3>` + missionsToday().map((m) => `<button class="row" data-a="m-go" data-v="${m.id}" style="width:100%;text-align:start;min-height:48px"><div class="icon" style="width:36px;height:36px;${m.done ? 'background:var(--green);color:#fff' : ''}">${ic(m.done ? 'check' : 'target', 18)}</div><div class="grow" style="font-weight:700;${m.done ? 'color:var(--green-d)' : ''}">${t('m_' + m.id)}</div>${m.done ? `<span class="pill c-green" style="font-size:12px">${ic('check', 12)}${t('doneTag')}</span>` : `<span class="mut">+${num(5)}</span>`}</button>`).join(''));
  const L = [['health', 'pulse'], ['ranks', 'trophy'], ['patterns', 'chart'], ['mapTab', 'map']];
  return sheet('more-x', L.map(([k, i]) => `<button class="saopt" data-a="ins" data-v="${k}"><span>${ic(i, 22)}</span><div class="grow"><b>${t(k)}</b><div class="mut">${t('more_' + k)}</div></div>${ic('chev', 18)}</button>`).join('')); }
const moreHead = (a, home, title, inf) => `<div class="row" style="gap:10px"><button class="icon" data-a="${a}" data-v="${home}" aria-label="${t('back')}" style="background:var(--card);color:var(--ink)">${ic('back', 20)}</button><h2 class="grow" style="font-size:24px">${title}</h2>${inf ? ib(inf) : ''}${a === 'tog-tab' ? bellBtn() : ''}</div>`;
function actRow(a) { const K = KINDS[a.kind] || KINDS.walk;
  return `<div class="row c-${K.c}" data-a="detail" data-v="${a.id}" role="button" tabindex="0" style="padding:12px 0;border-bottom:1.5px solid var(--line);cursor:pointer"><div class="icon k-${a.kind}" style="width:42px;height:42px;color:#fff">${ic(K.ic, 20)}</div><div class="grow"><b>${esc(a.title || t(a.kind))} · ${approx(a)}${num(a.km, 2)} ${t('km')}</b><div class="mut">${new Date(a.ts).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(a.secs)}${(a.pts || []).length > 1 ? ' · ' + ic('route', 13) : ''}${(a.photos || []).length ? ' · ' + ic('photo', 13) + num(a.photos.length) : ''}${isYoung() || a.secs < 60 ? '' : ' · ' + kcalTxt(actKcal(a)) + ' ' + t('sbKcal')}${a.gain ? ' · ↑' + num(a.gain) + ' m' : ''}${a.sim ? ' · ' + t('demoTag') : ''}${a.est ? ' · ' + t('estTag') : ''}${a.sw ? ' · ' + t('swTag') : ''}${a.commute ? ' · ' + t('commuteTag') : ''}</div></div><b style="color:var(--cd)">+${num(Math.round(a.km * PTS_PER_KM[a.kind]))}</b></div>`; }

// One line for each kind in a day; the single ways come with a tap (owner, 2026-12-27: "so many pieces, it tires me")
function dayRows(L, k) { const by = {}; L.forEach((a) => { (by[a.kind] = by[a.kind] || []).push(a); });
  return Object.keys(by).sort((x, y) => sum(by[y], (a) => a.secs) - sum(by[x], (a) => a.secs)).map((kind) => { const G = by[kind]; if (G.length === 1) return actRow(G[0]); const K = KINDS[kind] || KINDS.walk, id = k + kind, on = !!(S.hOpen || {})[id], secs = sum(G, (a) => a.secs);
    return `<div class="row c-${K.c}" data-a="h-open" data-v="${id}" role="button" tabindex="0" aria-expanded="${on}" style="padding:12px 0;border-bottom:1.5px solid var(--line);cursor:pointer"><div class="icon k-${kind}" style="width:42px;height:42px;color:#fff">${ic(K.ic, 20)}</div><div class="grow"><b>${t(kind)} · ${G.some((a) => a.est) ? '≈\u00a0' : ''}${num(sum(G, (a) => a.km), 1)} ${t('km')}</b><div class="mut">${tf('hTimes', { n: num(G.length) })} · ${num(Math.max(1, Math.round(secs / 60)))} ${t('uMin')}${isYoung() ? '' : ' · ' + kcalTxt(sum(G, actKcal)) + ' ' + t('sbKcal')}</div></div><span style="display:inline-flex;color:var(--mut);${on ? 'transform:scaleY(-1)' : ''}">${ic('down', 18)}</span></div>${on ? `<div class="hsub">${G.map(actRow).join('')}</div>` : ''}`; }).join(''); }

function vTrack() {
  const T = S.trk || newTrack('walk'), K = KINDS[T.kind], climb = T.kind === 'hike' || T.kind === 'mtb';
  const ride = isRide(T.kind), cell = (id, l, v, x) => `<div><b id="${id}"${x || ''}>${v}</b><span>${l}</span></div>`;
  return `<div class="scr trk s-${K.c}">
  <div class="tmap"><div class="map" id="tMap"></div>
   <div class="ttop"><button class="icon" data-a="trk-close" aria-label="${t(recording() ? 'trkMin' : 'close')}" style="background:var(--card)">${ic(recording() ? 'down' : 'x', 22)}</button><span class="pill" id="tGps" style="background:var(--card);white-space:normal;text-align:center">${t('gps_wait')}</span>${WEBAPP || IOS ? '<span style="width:44px"></span>' : `<button class="icon" data-a="voice" aria-label="${t('voiceBtn')}" style="background:var(--card);color:var(--cd)">${ic('mic', 20)}</button>`}</div>${T.plan ? `<div class="tplan" id="tPlan"><span>${ic('route', 18)}</span><b>${T.plan.n ? esc(T.plan.n) : t('planTo')}</b><button data-a="plan-drop" aria-label="${t('planDrop')}">${ic('x', 18)}</button></div>` : `<button class="tplan" data-a="plan-open"><span>${ic('search', 18)}</span><b>${t('planTo')}</b></button>`}<div class="thelp" id="tHelp" style="display:none" role="alert"></div></div>
  <div class="tpan">
   <div class="hrow" id="tKinds">${KIND_IDS.map((k) => `<button class="chip${T.kind === k ? ' on' : ''}" data-a="trk-kind" data-v="${k}" style="flex:none;min-height:44px;display:inline-flex;align-items:center;gap:6px">${ic(KINDS[k].ic, 18)}${t(k)}</button>`).join('')}</div>
   <div><div style="position:relative"><div class="tbig" id="tDist">0.00</div><span style="position:absolute;top:0;inset-inline-end:0">${ib('moving')}</span></div><div class="mut" style="text-align:center">${t('distanceKm')} · <span id="tSrc">${t('srcGps')}</span></div></div>
   <div class="tgrid">${cell('tTime', t('time'), '0:00')}${cell('tPace', t(ride ? 'avgSpeed' : 'avgPace'), '–')}${cell('tNow', t(ride ? 'nowSpeed' : 'nowPace'), '–')}${cell('tCo2', t('co2If'), '0.00')}${FOOT[T.kind] ? cell('tSteps', t('shareSteps'), '0', ' data-live="actSteps"') : ''}${climb ? cell('tGain', t('elevation'), '0 m') : ''}${FOOT[T.kind] && !climb ? `<div><b data-live="stepsToday">0</b><span>${t('todayTotal')}</span></div>` : ''}</div>
   <div class="card row c-sun" id="tSug" style="display:none;gap:10px"><div class="icon">${ic('sparkle')}</div><b class="grow"></b><button class="btn sm" data-a="sug-yes">${t('switch')}</button><button class="btn sm soft" data-a="sug-no">${t('no')}</button></div>
 <div class="tup" id="tUp"><div class="upbar"><i></i></div><span class="mut"></span></div>
   <div class="mut" id="tSkip" style="font-weight:700;color:var(--pink-d)"></div>
   <div class="row"><button class="btn grow" id="tBtn" data-a="trk-go" style="min-height:62px;font-size:19px">${t('start')}</button>${isYoung() ? '' : `<button class="btn soft tcam" id="tCam" data-a="trk-cam" aria-label="${t('camB')}">${ic('camera', 24)}<i id="tCamN">${D.trkPh && D.trkPh.length ? num(D.trkPh.length) : ''}</i></button>`}<button class="btn line" id="tFin" data-a="trk-fin" style="min-height:62px" disabled>${t('finish')}</button></div>
   <div class="mut" style="text-align:center">${t(WEBAPP ? 'webKeep' : 'keepOpen')}</div></div></div>`;
}
function vSummary() {
  const s = S.sum, a = s.a;
  return `<div class="scr">
  <div class="band b-green" style="text-align:center"><div class="col" style="align-items:center;gap:6px">${Nafi('cheer', playful() ? 140 : 104, level(), true)}<h2>${t(playful() ? 'sumTitleKid' : 'sumTitle')}</h2><p style="margin:0;opacity:.95">${t('sumSub')}</p></div></div>
  ${(a.pts || []).length > 1 ? '<div class="map" id="sMap" style="height:260px"></div>' : noMapCard(a)}
  ${vCarQ(a)}${vSumBody(a)}
  ${isYoung() ? '' : `<div class="card col" style="gap:10px"><b>${t('actPics')}</b>${picStrip(a)}</div>`}
  <div class="card g2"><button class="st" data-a="why" data-v="km"><b class="big">${num(a.km, 2)}</b><span class="mut">${t('distanceKm')}</span></button><button class="st" data-a="why" data-v="time"><b class="big">${clock(a.secs)}</b><span class="mut">${t('time')}</span></button>
   <button class="st" data-a="why" data-v="co2"><b class="big">${a.car ? num(a.co2, 2) : '–'}</b><span class="mut">${t('co2Saved')}</span></button><button class="st" data-a="why" data-v="points"><b class="big" style="color:var(--purple-d)">+${num(s.pts)}</b><span class="mut">${t('greenPoints')}</span></button>
   ${a.steps ? `<button class="st" data-a="why" data-v="steps"><b class="big">${num(a.steps)}</b><span class="mut">${t('shareSteps')}</span></button>` : ''}<button class="st" data-a="why" data-v="pace"><b class="big">${isRide(a.kind) ? num(a.km / Math.max(1, a.secs) * 3600, 1) : paceTxt(a.secs, a.km * 1000)}</b><span class="mut">${isRide(a.kind) ? t('avgSpeed') : t('avgPace')}</span></button>
   ${a.gain ? `<button class="st" data-a="why" data-v="gain"><b class="big">${num(a.gain)} ${t('uM')}</b><span class="mut">${t('elevation')}</span></button>` : ''}</div>
  ${a.src === 'steps' ? `<div class="tint c-sky" style="font-weight:700">${t('usedSteps')}</div>` : ''}
  ${a.skippedKm > 0.03 ? `<div class="tint c-pink" style="font-weight:700">${tf('skipped', { km: num(a.skippedKm, 2) })}</div>` : ''}
  ${s.levelUp ? `<div class="tint c-purple row">${Nafi('cheer', 56, s.levelUp)}<b>${tf('levelUp', { l: t('lv' + s.levelUp) })}</b></div>` : ''}
  ${a.moving && a.moving < a.secs - 30 ? `<div class="mut" style="font-weight:700">${tf('movingTime', { t: clock(a.moving) })}</div>` : ''}
  ${(s.fresh.length || s.levelUp) && D.guardians.length && D.settings.milestoneShare ? `<div class="card row c-pink">${avatarOf(D.guardians[0], 'sm')}<b class="grow">${tf('shareMilestone', { n: esc(D.guardians[0].name) })}</b><button class="btn sm" data-a="milestone">${ic('send', 16)}</button></div>` : ''}
  ${s.fresh.length ? `<div class="tint c-sun col"><b>${t('newBadges')}</b><div class="row wrap" style="gap:8px">${s.fresh.map((b) => `<span class="pill" style="background:var(--card)">${ic('star', 16)}${t('b_' + b)}</span>`).join('')}</div></div>` : ''}
  <div class="grow"></div>
  <div class="row"><button class="btn grow c-green" data-a="share-act">${ic('share', 20)}${t('share')}</button><button class="btn line grow c-green" data-a="nav" data-v="home">${t('done')}</button></div></div>`;
}

function vInsights() { const k = S.insTab, V = { history: vHistory, ranks: vRanks, patterns: vPatterns, mapTab: vMapTab, health: vHealth }[k] || vHistory;
  return `<div class="scr s-purple c-purple">${k === 'history' ? `<div class="row between"><div class="row" style="gap:6px"><h2 data-egg="6">${t('scrHistory')}</h2>${ib('history')}</div><button class="btn sm soft" data-a="more" data-v="ins">${t('moreT')}${ic('down', 16)}</button></div>` : moreHead('ins', 'history', t(k), k === 'mapTab' ? 'map' : k)}
  ${V()}</div>`;
}
// ---------- many activities together (1.0.27): one map, a colour for each, thicker where you often go, and bars for the range ----------
const MR = () => S.mr || (S.mr = { r: 'month', mode: '', met: 'km', ids: null, from: '', to: '', bar: -1 });
function multiActs() { const m = MR(), n = new Date(dayStart(0)); let L, from, to = Date.now();
  if (m.r === 'sel' && m.ids) { L = D.acts.filter((a) => m.ids[a.id]); from = Math.min(...L.map((a) => a.ts)); to = Math.max(...L.map((a) => a.ts)); if (!L.length) from = to; }
  else { const c = (x, end) => new Date(x + (end ? 'T23:59:59' : 'T00:00:00')).getTime();
    from = m.r === 'week' ? dayStart(6) : m.r === 'month' ? monthStart() : m.r === 'm3' ? monthStart(-2) : m.r === 'own' && m.from ? c(m.from) : D.acts.length ? Math.min(...D.acts.map((a) => a.ts)) : n.getTime();
    if (m.r === 'own' && m.to) to = c(m.to, true); if (to < from) [from, to] = [c(m.to), c(m.from, true)];
    L = D.acts.filter((a) => a.ts >= from && a.ts <= to && (S.mapKind === 'all' || a.kind === S.mapKind)); }
  return { L: L.slice().sort((x, y) => x.ts - y.ts), from, to }; }
// several types together: colour by type first (owner, 2026-12-23)
const kindsIn = (L) => KIND_IDS.filter((k) => L.some((a) => a.kind === k));
const mrMode = (W) => MR().mode || (kindsIn(W).length > 1 ? 'kind' : 'act');
const kindRow = (L) => kindsIn(L).map((k) => { const q = L.filter((a) => a.kind === k); return { k, n: q.length, km: sum(q, (a) => +a.km || 0) }; });
const kindPills = (rows) => `<div class="kpl">${rows.map((r) => `<span><i style="background:${Routes.kindOf(r.k)}"></i>${ic((KINDS[r.k] || KINDS.walk).ic, 16)}${t(KINDS[r.k] ? r.k : 'walk')} <b>${num(r.km, 1)} ${t('km')}</b></span>`).join('')}</div>`;
let multiMemo = null;
function multiData() { const m = MR(), { L, from, to } = multiActs(), W = L.filter((a) => a.pts && a.pts.length > 1), mode = mrMode(L), key = [mode, W.length, L.length, W.map((a) => a.id).join('')].join('|');
  if (!multiMemo || multiMemo.key !== key) { const P = Routes.passes(W.map((a) => ({ id: a.id, kind: a.kind, segs: [a.pts] })), mode); multiMemo = { key, mode, lines: P.lines, max: P.max, top: P.top, col: {} }; const c = mode === 'kind' ? Routes.kindColors(W) : Routes.colors(W.length); W.forEach((a, i) => { multiMemo.col[a.id] = c[i]; }); if (mode === 'kind') L.forEach((a) => { if (!multiMemo.col[a.id]) multiMemo.col[a.id] = Routes.kindOf(a.kind); }); }
  return Object.assign({ L, W, from, to }, multiMemo); }
const MET = { km: (a) => a.km, time: (a) => (a.secs || 0) / 60, acts: () => 1 };
const metTxt = (k, v) => k === 'km' ? num(v, 1) + ' ' + t('km') : k === 'time' ? num(Math.round(v)) + ' ' + t('uMin') : k === 'steps' ? num(v) + ' ' + t('steps') : num(v) + ' ' + t('pActs');
// every chart has a scale people can read (his question of 2026-12-28): 0, the middle and the top line on round numbers; minutes in quarters and halves of an hour
const roundTop = (v, mins) => { if (mins) { const m = [10, 20, 30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720, 960, 1200, 1440].find((x) => x >= v); return m || Math.ceil(v / 600) * 600; } const p = 10 ** Math.floor(Math.log10(Math.max(0.1, v))); return +([1, 2, 3, 4, 5, 6, 8, 10].find((x) => x * p >= v * 0.999) * p).toFixed(3); };
function scaled(top, met, bars) { const L = [0, top / 2, top].filter((v) => met !== 'acts' || v === Math.round(v)), pc = (v) => (v / top * 100).toFixed(1) + '%'; return `<div class="rscale"><div class="rax" aria-hidden="true">${L.map((v) => `<span style="bottom:${pc(v)}">${num(v, met === 'km' && v !== Math.round(v) ? (top < 1 ? 2 : 1) : 0)}</span>`).join('')}</div><div class="rbox">${L.slice(1).map((v) => `<s style="bottom:${pc(v)}"></s>`).join('')}${bars}</div></div>`; }
function vRangeBars(M) { const m = MR(), B = Routes.bins(M.L, M.from, M.to, MET[m.met], calBins), n = B.bins.length, top = roundTop(B.max || 1, m.met === 'time'), f = (b, o) => new Date(b.from).toLocaleDateString(LOC(), o || (B.unit === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })), hit = B.bins[m.bar];
  const best = B.bins.reduce((x, b) => (!x || b.sum > x.sum ? b : x), null), say = (b) => `${B.unit === 'week' ? tf('weekOf', { d: f(b) }) : B.unit === 'month' ? monthName(new Date(b.from)) : f(b, { weekday: 'long', day: 'numeric', month: 'long' })}: ${metTxt(m.met, b.sum)}`;
  return `<div class="card col" style="gap:10px"><div class="row between" style="flex-wrap:wrap;gap:8px"><h3>${t('rangeBars')}</h3><div class="row" style="gap:6px">${['km', 'time', 'acts'].map((k) => `<button class="chip${m.met === k ? ' on' : ''}" data-a="mr-met" data-v="${k}" style="min-height:40px;padding:0 12px">${t(k === 'acts' ? 'pActs' : k)}</button>`).join('')}</div></div>
   <div class="mut" role="status" style="min-height:22px">${B.max ? say(hit && hit.sum ? hit : best) : t('histNone')}</div>
   ${scaled(top, m.met, `<div class="rbars">${B.bins.map((b, i) => `<div role="button" tabindex="0" data-a="mr-bar" data-v="${i}" aria-label="${esc(say(b))}" class="${m.bar === i ? 'on' : ''}"><div style="height:${B.max ? (b.sum / top * 100).toFixed(1) : 0}%">${b.parts.slice().reverse().map(([id, v]) => `<i style="flex:${v};background:${M.mode !== 'heat' && M.col[id] || 'var(--green)'}"></i>`).join('')}</div></div>`).join('')}</div>`)}
   <div class="row between mut" style="font-size:12px;padding-inline-start:44px"><span>${n ? f(B.bins[0]) : ''}</span>${n > 6 ? `<span>${f(B.bins[n >> 1])}</span>` : ''}${n > 1 ? `<span>${f(B.bins[n - 1])}</span>` : ''}</div>
   <div class="g3" style="gap:8px">${[[num(sum(M.L, (a) => a.km), 1), t('km')], [num(M.L.length), t('pActs')], [num(sum(M.L, (a) => a.co2 || 0), 1), t('co2Kg')]].map(([v, l]) => `<div class="tint col" style="gap:2px;align-items:center;padding:10px 6px"><b style="font-size:19px">${v}</b><span class="mut" style="font-size:12px;text-align:center">${l}</span></div>`).join('')}</div></div>`; }
// what a thick line says (his wish of 2026-12-27): samples with their number, and the way used most in words
function vThick(M) { if (!M.W.length) return ''; if (!(M.max > 1)) return `<div class="mut" style="font-size:13.5px">${t('tkNone')}</div>`; const T = M.top;
  return `<div class="tint c-green col" style="gap:8px"><b>${t('thickHint')}</b>${M.mode === 'heat' ? '' : `<div class="row wrap" style="gap:14px">${thickW(M.max).map((n) => `<span class="row" style="gap:7px;font-weight:700"><i style="width:34px;height:${(3 + (Routes.wide(n) - 1) * 3.4).toFixed(1)}px;border-radius:9px;background:var(--green);display:block"></i>${thickN(n)}</span>`).join('')}</div>`}${T ? `<div style="line-height:1.7">${topTxt(T)}</div>` : ''}</div>`; }
function vMapTab() {
  const m = MR(), M = multiData(), few = M.W.length <= 8, d = (a) => new Date(a.ts).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' });
  const bar = (c, a, b) => `<div class="col" style="gap:4px"><div style="height:12px;border-radius:9px;background:linear-gradient(${D.lang === 'fa' ? 270 : 90}deg,${c.join(',')})"></div><div class="row between mut" style="font-size:12.5px"><span>${a}</span><span>${b}</span></div></div>`;
  const legend = !M.W.length ? '' : M.mode === 'kind' ? kindPills(kindRow(M.L)) : M.mode === 'heat' ? `<div class="row wrap" style="gap:12px">${[1, 2, 3, 5, 10].map((n, i, L) => (n > 1 && n > M.max ? '' : `<span class="row mut" style="gap:6px;font-weight:700"><i style="width:22px;height:${4 + i * 3}px;border-radius:9px;background:${Routes.HEAT[i]};display:block"></i>${i === 4 ? num(10) + '+' : L[i + 1] - n > 1 ? num(n) + '–' + num(L[i + 1] - 1) : num(n)}</span>`)).join('')}<span class="mut">${t('timesPassed')}</span></div>`
    : few ? '' : bar(Routes.RAMP, d(M.W[0]), d(M.W[M.W.length - 1]));
  const row = (a) => `<div class="mrow"><i style="background:${M.mode !== 'heat' ? M.col[a.id] || 'var(--line)' : 'transparent'}"></i><div class="grow">${actRow(a)}</div></div>`, own = m.r === 'own';
  return `<div class="hrow">${(m.ids ? ['sel'] : []).concat(['week', 'month', 'm3', 'all', 'own']).map((k) => `<button class="chip${m.r === k ? ' on' : ''}" data-a="mr-r" data-v="${k}" style="flex:none;min-height:42px">${k === 'sel' ? tf('selN', { n: num(Object.keys(m.ids).length) }) : t({ week: 'week', month: 'month', m3: 'months3', all: 'allTime', own: 'ownRange' }[k])}</button>`).join('')}</div>
  ${own ? `<div class="g2" style="gap:10px"><label class="col" style="gap:4px"><span class="mut">${t('fromD')}</span><input type="date" class="txt" data-mr="from" aria-label="${t('fromD')}" value="${esc(m.from)}" max="${today()}"></label><label class="col" style="gap:4px"><span class="mut">${t('toD')}</span><input type="date" class="txt" data-mr="to" aria-label="${t('toD')}" value="${esc(m.to)}" max="${today()}"></label></div>` : ''}
  ${m.r === 'sel' ? '' : `<div class="hrow">${['all'].concat(KIND_IDS.filter((k) => D.acts.some((a) => a.kind === k) || S.mapKind === k)).map((k) => `<button class="chip${S.mapKind === k ? ' on' : ''}" data-a="map-kind" data-v="${k}" style="flex:none;min-height:40px">${k === 'all' ? t('allKinds') : t(k)}</button>`).join('')}</div>`}
  ${m.r === 'sel' ? vRangeBars(M) : ''}<div class="seg" role="tablist">${(kindsIn(M.L).length > 1 ? ['kind', 'act', 'heat'] : ['act', 'heat']).map((k) => `<button class="${M.mode === k ? 'on' : ''}" data-a="mr-mode" data-v="${k}">${t('mode_' + k)}</button>`).join('')}</div>
  <div class="map" id="allMap" style="height:380px"></div>${legend}
  ${vThick(M)}
  ${m.r === 'sel' ? '' : vRangeBars(M)}
  ${M.L.length > 1 ? `<button class="btn" data-a="mr-share">${ic('share', 18)}${t('shareTogether')}</button>` : ''}
  ${M.L.length ? `<div class="card col" style="padding:6px 16px;gap:0">${M.L.slice(few ? -8 : -12).reverse().map(row).join('')}</div>` : `<div class="card row">${Nafi('wave', 64, level())}<div class="mut grow">${t(D.acts.length ? 'histNone' : 'mapEmpty')}</div></div>`}`;
}
// The chart above the list while choosing (owner, 2026-12-24: it was hidden under the map): one bar for each chosen day, also days with steps only
const pickedDays = () => [...new Set(Object.keys(S.hDay || {}).concat(D.acts.filter((a) => S.hSel[a.id]).map((a) => dk(a.ts))))].sort();
function vPickBars() { const K = pickedDays(), met = S.hMet || 'km', M = ['km', 'time', 'steps', 'acts'], fd = (k, o) => new Date(k + 'T12:00').toLocaleDateString(LOC(), o || { day: 'numeric', month: 'short' });
  const rows = K.map((k) => { const L = onDay(k).filter((a) => S.hSel[a.id]), parts = met === 'steps' ? [['walk', k === today() ? stepsToday() : D.stepHist[k] || 0]] : KIND_IDS.map((q) => [q, sum(L.filter((a) => a.kind === q), MET[met])]).filter((x) => x[1] > 0); return { k, parts, v: sum(parts, (x) => x[1]) }; });
  const mx = Math.max(...rows.map((x) => x.v), 0), top = roundTop(mx || 1, met === 'time'), tot = sum(rows, (x) => x.v), hit = rows.find((x) => x.k === S.hBar), best = rows.reduce((a, b) => (!a || b.v > a.v ? b : a), null), show = hit || best;
  return `<div class="card col hpick" style="gap:8px"><div class="hrow">${M.map((k) => `<button class="chip${met === k ? ' on' : ''}" data-a="h-met" data-v="${k}" style="flex:none;min-height:40px;padding:0 13px">${t({ km: 'km', time: 'time', steps: 'steps', acts: 'pActs' }[k])}</button>`).join('')}</div>
   ${K.length ? `<div class="mut" role="status">${mx ? `${fd(show.k, { weekday: 'long', day: 'numeric', month: 'long' })}: <b>${metTxt(met, show.v)}</b>` : t('hNoVal')}</div>${scaled(top, met, `<div class="rbars" style="height:104px">${rows.map((x) => `<div role="button" tabindex="0" data-a="h-bar" data-v="${x.k}" class="${S.hBar === x.k ? 'on' : ''}" aria-label="${esc(fd(x.k) + ': ' + metTxt(met, x.v))}"><div style="height:${mx ? (x.v / top * 100).toFixed(1) : 0}%">${x.parts.slice().reverse().map(([q, v]) => `<i style="flex:${v};background:${met === 'steps' ? 'var(--green)' : Routes.kindOf(q)}"></i>`).join('')}</div></div>`).join('')}</div>`)}
   <div class="row between mut" style="font-size:12px;padding-inline-start:44px"><span>${fd(K[0])}</span>${K.length > 1 ? `<span>${fd(K[K.length - 1])}</span>` : ''}</div><div class="row between"><span class="mut">${tf('hDaysN', { n: num(K.length) })}</span><b>${metTxt(met, tot)}${K.length > 1 && met !== 'acts' ? ` · ${tf('hAvg', { v: metTxt(met, met === 'km' ? tot / K.length : Math.round(tot / K.length)) })}` : ''}</b></div>` : `<div class="mut">${t('hPickDays')}</div>`}</div>`; }
// Every activity, day by day, with a kind filter; tap one for its route, sharing or deleting.
// History by day (1.0.17): a month calendar — steps and km on every day — and a page for any day you tap.
function dayData(k) { const acts = onDay(k).sort((x, y) => x.ts - y.ts), real = acts.filter((a) => !a.est);
  const steps = k === today() ? stepsToday() : (D.stepHist && D.stepHist[k]) || 0;
  return { k, acts, steps, km: sum(real, (a) => a.km), co2: sum(real, (a) => a.co2 || 0), pts: Math.round(sum(real, (a) => a.km * (PTS_PER_KM[a.kind] || 1))), secs: sum(acts, (a) => a.secs || 0) }; }
// Persian: the solar calendar (month and week as in Iran, from Saturday), unless Settings says otherwise. Everyone else: the usual one, from Monday.
const jalali = () => D.lang === 'fa' && D.settings.cal !== 'greg', wkDay = (d) => (d.getDay() + (jalali() ? 1 : 6)) % 7;
const JF = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { day: 'numeric' }), jDay = (d) => +JF.formatToParts(d).find((p) => p.type === 'day').value;
const plusDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
// first day of the month a day lies in
const monthFirst = (d) => (jalali() ? plusDays(d, 1 - jDay(plusDays(d, 0))) : new Date(d.getFullYear(), d.getMonth(), 1, 12));
const calBins = { wd: (d) => wkDay(d), first: (d) => monthFirst(d) };   // for the bars in routes.js
// first day and number of days of the month, off months from now (before: less than 0, ahead: more)
function monthOf(off) { let d = plusDays(new Date(), 0); if (!jalali()) { const a = new Date(d.getFullYear(), d.getMonth() + off, 1, 12); return { first: a, n: new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate() }; }
  d = monthFirst(d); for (let i = off; i < 0; i++) d = monthFirst(plusDays(d, -1)); for (let i = 0; i < off; i++) d = monthFirst(plusDays(d, 31)); const e = plusDays(d, 31); return { first: d, n: 32 - jDay(e) }; }
// the month a person reads in the calendar is the month every sum on the phone uses (1.0.49: the card above counted from the 1st of the other calendar)
const monthStart = (off) => new Date(monthOf(off || 0).first).setHours(0, 0, 0, 0);
const monthName = (d) => { const p = new Intl.DateTimeFormat(LOC(), { month: 'long', year: 'numeric' }).formatToParts(d), g = (k) => (p.find((x) => x.type === k) || {}).value || ''; return g('month') + ' ' + g('year'); };
// kilometres of a day: dayWay() in 03-numbers. w = its answer when the caller has it already: a month and a long list ask for many days
const dayKmTxt = (x, w = dayWay(x.k, x.acts)) => { return w.km >= 0.05 ? (w.est ? '≈\u00a0' : '') + num(w.km, 1) : ''; };
// the whole day in one line above its ways, and under them the steps that belong to no way: together they are the number on Home
/* the small number under a day of the calendar: no room for a decimal once an estimate has two digits */ const calKm = (x) => { const w = dayWay(x.k, x.acts); return w.est && w.km >= 9.95 ? '≈' + num(w.km, 0) : dayKmTxt(x, w).replace('\u00a0', ''); };
const daySum = (k, w = dayWay(k)) => { return w.steps || w.km ? `<span class="mut hsum">${num(w.steps)} ${t('steps')} · ${dayKmTxt({ k }, w)} ${t('km')}</span>` : ''; };
const dayRest = (k, w = dayWay(k)) => { return w.rest < 0.2 ? '' : `<div class="row hrest" data-a="day-open" data-v="${k}" role="button" tabindex="0"><div class="icon">${ic('walk', 20)}</div><div class="grow"><b>${t('hRest')} · ≈\u00a0${num(w.rest, 1)} ${t('km')}</b><div class="mut">${t('hRestH')}</div></div></div>`; };
function vCalendar() {
  const M = monthOf(S.calM || 0), first = wkDay(M.first), goal = D.profile.goalSteps || 6000, tk = today();
  const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, (jalali() ? 6 : 1) + i, 12).toLocaleDateString(LOC(), { weekday: 'narrow' }));
  const cells = []; for (let i = 0; i < first; i++) cells.push('<span></span>');
  for (let d = 1; d <= M.n; d++) { const day = plusDays(M.first, d - 1), k = dk(day.getTime()), x = dayData(k), fut = k > tk, f = Math.min(1, (x.steps + (x.acts.length ? dayMore(k) : 0)) / goal);
    const ring = x.steps || x.acts.length ? `background:conic-gradient(var(--green) ${Math.round(f * 360)}deg, var(--line) 0)` : '';
    cells.push(fut ? `<span class="cal-d" style="opacity:.35"><b>${num(d)}</b></span>`
      : `<button class="cal-d${k === tk ? ' now' : ''}" data-a="day-open" data-v="${k}" aria-label="${esc(day.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}: ${num(x.steps)} ${t('steps')}"><i style="${ring}"><b>${num(d)}</b></i><em>${calKm(x)}</em></button>`); }
  return `<div class="card col" style="gap:10px"><div class="row between"><button class="icon" data-a="cal-m" data-v="-1" aria-label="${t('prevMonth')}">${ic('back', 18)}</button>
    <b id="calName" data-egg="17">${monthName(M.first)}</b>
    <button class="icon" data-a="cal-m" data-v="1" aria-label="${t('nextMonth')}" ${(S.calM || 0) >= 0 ? 'disabled style="opacity:.3"' : ''}><span style="display:inline-block;transform:scaleX(-1)">${ic('back', 18)}</span></button></div>
    <div class="cal">${wd.map((w) => `<span class="cal-w" data-egg="18">${w}</span>`).join('')}${cells.join('')}</div><div class="mut" style="font-size:13px">${t('calHint')}</div></div>`;
}
function vDay() { const k = S.day, x = dayData(k), d = new Date(k + 'T12:00:00'), goal = D.profile.goalSteps || 6000, tk = today(), more = dayMore(k), all = x.steps + more;
  const prev = dk(d.getTime() - 864e5), next = dk(d.getTime() + 864e5);
  const tile = (v, l) => `<div class="tint col" style="gap:2px;align-items:center;padding:12px 6px"><b style="font-size:20px">${v}</b><span class="mut" style="font-size:12px;text-align:center">${l}</span></div>`;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-purple" style="background:transparent">
   <div class="row between"><button class="icon" data-a="day-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button>
    <div style="text-align:center"><h2 style="font-size:20px">${d.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${k === tk ? `<span class="pill c-green">${t('today')}</span>` : ''}</div><span style="width:48px"></span></div>
   <div class="row" style="gap:8px"><button class="btn soft grow" data-a="day-open" data-v="${prev}">${ic('back', 16)} ${t('prevDay')}</button>${next <= tk ? `<button class="btn soft grow" data-a="day-open" data-v="${next}">${t('nextDay')} <span style="display:inline-block;transform:scaleX(-1)">${ic('back', 16)}</span></button>` : ''}</div>
   <div class="card col" style="align-items:center;gap:6px">${Nafi(all >= goal ? 'cheer' : x.steps || x.acts.length ? 'happy' : 'calm', 84, level())}
    <div style="font-size:34px;font-weight:900">${num(x.steps)}</div><div class="mut">${t('steps')} · ${num(Math.min(100, Math.round(all / goal * 100)))}% ${t('ofGoal')}</div>${more >= 100 ? `<div style="font-weight:700;text-align:center;line-height:1.6">${tf('dayMoreT', { n: num(Math.round(more / 100) * 100) })}</div>` : ''}
    <div class="bar" style="width:100%"><i style="width:${Math.min(100, all / goal * 100)}%"></i></div></div>
   <div class="${isYoung() ? 'g3' : 'g2'}" style="gap:8px">${tile(dayKmTxt(x) || num(0), t('km'))}${isYoung() ? '' : tile(kcalTxt(dayKcal(k)), t('hlKcal'))}${tile(num(x.co2, 2), t('co2Kg'))}${tile(num(x.pts), t('greenPoints'))}</div>
   ${x.acts.length ? `<div class="card col" style="padding:6px 16px;gap:0">${x.acts.map(actRow).join('')}${dayRest(k)}</div>` : `<div class="card row">${Nafi('wave', 56, level())}<div class="mut grow">${t('dayNone')}</div></div>`}
   ${hideRow(k)}${x.acts.length || x.steps ? `<button class="btn" data-a="share-day" data-v="${k}">${ic('share', 18)}${t('shareDay')}</button>` : ''}</div></div>`;
}
function vHistory() {
  const chips = ['all'].concat(KIND_IDS.filter((k) => D.acts.some((a) => a.kind === k))).map((k) => `<button class="chip${S.histKind === k ? ' on' : ''}" data-a="hist-kind" data-v="${k}" style="min-height:40px">${k === 'all' ? t('allKinds') : t(k)}</button>`).join('');
  const from = dayStart(S.histDays - 1), list = D.acts.filter((a) => a.ts >= from && (S.histKind === 'all' || a.kind === S.histKind)).sort((x, y) => y.ts - x.ts);
  const days = []; list.forEach((a) => { const k = dk(a.ts); let d = days.find((x) => x.k === k); if (!d) days.push(d = { k, ts: a.ts, acts: [] }); d.acts.push(a); });
  const older = D.acts.some((a) => a.ts < from) || Object.keys(D.stepHist).some((k) => D.stepHist[k] > 0 && k < dk(from));
  if (S.hSel) { const have = new Set(days.map((d) => d.k)); for (let i = 0; i < S.histDays; i++) { const k = daysAgo(i); if (!have.has(k) && (i ? D.stepHist[k] : stepsToday()) > 0) days.push({ k, ts: new Date(k + 'T12:00').getTime(), acts: [] }); } days.sort((x, y) => (x.k < y.k ? 1 : -1)); }
  const real = D.acts.filter((a) => !a.est), mFrom = monthStart();
  const mon = real.filter((a) => a.ts >= mFrom), co2All = sum(real, (a) => a.co2 || 0), co2M = sum(mon, (a) => a.co2 || 0);
  const earth = `<div class="card col c-green" style="gap:12px;background:linear-gradient(135deg,var(--green-t),var(--card))"><div class="row" style="gap:10px">${Nafi('cheer', 56, level())}<div class="grow"><b style="font-size:17px">${t('earthGift')}</b><div class="mut">${t('earthGiftHint')}</div></div></div>
    <div class="g3" style="gap:8px">${[[num(co2M, 1), t('co2Month')], [num(co2All, 1), t('co2All')], [num(sum(real, (a) => a.km), 0), t('kmAll')]].map(([v, l]) => `<div class="tint col" style="gap:2px;align-items:center;padding:12px 6px;background:var(--card)"><b style="font-size:20px;color:var(--green-d)">${v}</b><span class="mut" style="font-size:12px;text-align:center">${l}</span></div>`).join('')}</div>
    ${co2All > 0 ? `<div class="mut" style="font-size:13px">${tf('treesEq', { n: num(Math.max(0, co2All / 0.06), 0) })}</div>` : ''}${co2Open()}</div>`;
  const tk = today(), mine = onDay(tk).sort((x, y) => y.ts - x.ts), nSel = S.hSel ? Object.keys(S.hSel).length : 0;
  const pick = D.acts.length ? `<button class="btn sm ${S.hSel ? '' : 'soft'}" data-a="h-sel" aria-pressed="${!!S.hSel}">${ic(S.hSel ? 'x' : 'list', 18)}${t(S.hSel ? 'cancel' : 'hSelect')}</button>` : '';
  // Today, the days before it one tap away, any day through the calendar (owner, 2026-12-24)
  const dName = (k) => k === daysAgo(1) ? t('yesterday') : new Date(k + 'T12:00').toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }), old = {}; if (S.hOld) D.acts.forEach((a) => { const k = dk(a.ts); if (k < tk && a.ts >= dayStart(S.hOld)) (old[k] = old[k] || []).push(a); });
  const oldD = Object.keys(old).sort().reverse(), older2 = D.acts.some((a) => dk(a.ts) < tk), further = S.hOld && D.acts.some((a) => a.ts < dayStart(S.hOld));
  if (!S.hSel) return `${vLong()}${earth}${vCalendar()}<div class="row between" style="gap:8px"><div class="col" style="gap:2px"><h3>${t('today')}</h3>${daySum(tk)}</div>${pick}</div>
  ${mine.length || dayRest(tk) ? `<div class="card col" style="padding:6px 16px;gap:0">${dayRows(mine, tk)}${dayRest(tk)}</div>` : `<div class="card row">${Nafi('wave', 64, level())}<div class="mut grow">${t('todayNone')}</div></div>`}
  ${AutoDet && !IOS ? `<button class="hlost" data-a="h-lost">${ic('search', 16)}${t('hLost')}</button>` : ''}
  ${older2 ? `<button class="btn soft" data-a="h-old" aria-expanded="${!!S.hOld}">${t(S.hOld ? 'hOldHide' : 'hOldShow')}<span style="display:inline-flex;${S.hOld ? 'transform:scaleY(-1)' : ''}">${ic('down', 18)}</span></button>` : ''}
  ${S.hOld ? (oldD.map((k) => { const w = dayWay(k, old[k]); return `<div class="col" style="gap:6px"><div class="row between" style="padding:0 6px"><b>${dName(k)}</b>${daySum(k, w)}</div><div class="card col" style="padding:6px 16px;gap:0">${dayRows(old[k].sort((x, y) => y.ts - x.ts), k)}${dayRest(k, w)}</div></div>`; }).join('') || `<p class="mut" style="margin:0;text-align:center">${t('hOldNone')}</p>`) + (further ? `<button class="btn soft" data-a="h-older">${t('histMore')}</button>` : '') + `<button class="btn" data-a="h-sel">${ic('share', 18)}${t('hSelect')}</button>` : ''}`;
  const dSteps = (k) => k === tk ? stepsToday() : D.stepHist[k] || 0, dOn = (d) => d.acts.length ? d.acts.every((a) => S.hSel[a.id]) : !!(S.hDay || {})[d.k];
  return `<div class="row between" style="gap:8px"><b>${t('hPickHint')}</b>${pick}</div>${vPickBars()}<div class="row wrap" style="gap:8px">${chips}</div>
  ${days.length ? days.map((d) => `<div class="col" style="gap:6px"><div class="row between" style="padding:0 6px"><b>${new Date(d.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}<br><small class="mut" style="font-weight:600">${num(dSteps(d.k))} ${t('steps')}</small></b><button class="btn sm ${dOn(d) ? '' : 'soft'}" data-a="h-day" data-v="${d.k}" aria-pressed="${dOn(d)}">${t(dOn(d) ? 'dayOff' : 'dayAll')}</button></div>
     ${d.acts.length ? `<div class="card col" style="padding:6px 16px;gap:0">${d.acts.map((a) => selRow(a, S.hSel, 'h-tog')).join('')}</div>` : ''}</div>`).join('') : `<div class="card row">${Nafi('wave', 64, level())}<div class="mut grow">${t('histNone')}</div></div>`}
  ${older ? `<button class="btn soft" data-a="hist-more">${t('histMore')}</button>` : ''}
  <div class="hbar"><button class="btn grow" data-a="h-map" ${nSel ? '' : 'disabled'}>${ic('map', 18)}${tf('hMapN', { n: num(nSel) })}</button><button class="btn soft" data-a="h-share" ${nSel ? '' : 'disabled'} aria-label="${tf('hShareN', { n: num(nSel) })}">${ic('share', 20)}</button><button class="btn soft" data-a="h-del" ${nSel ? '' : 'disabled'} aria-label="${t('hdDelSel')}">${ic('trash', 20)}</button></div>`;
}
// Rankings: each kind by km, plus a total score (Green Points: km x points per km of that kind). Estimated activities never count.
function vRanks() {
  if (RK().tab !== 'people') return vRkTabs() + vRkList();
  const seg = vRkTabs() + `<div class="row wrap" style="gap:6px">${rkSpans('data-a="range"')}</div>
   <div class="row wrap" style="gap:8px">${['total'].concat(KIND_IDS).map((k) => `<button class="chip${S.rankKind === k ? ' on' : ''}" data-a="rank-kind" data-v="${k}" style="min-height:40px">${k === 'total' ? t('rankTotal') : t(k)}</button>`).join('')}</div>`;
  const tot = S.rankKind === 'total', mineActs = actsSince(rkDays()).filter((a) => !a.est && (tot || a.kind === S.rankKind));
  const mine = tot ? sum(mineActs, actPts) : sum(mineActs, (a) => a.km);
  let rows, note = `<p class="mut" style="margin:0">${t('rankEstNote')}</p>`;
  if (Cloud.enabled && Array.isArray(S.board)) rows = S.board.map((r) => ({ id: r.is_me ? '' : r.user_id || '', name: r.is_me ? t('you') : r.name, v: tot ? +r.pts : +r.km, me: r.is_me }));
  else if (Cloud.enabled && S.board === 'loading') return seg + `<div class="card mut">${t('loading')}</div>`;
  else { rows = [{ name: t('you'), v: mine, me: true }]; note = `<p class="mut" style="margin:0">${Cloud.enabled && S.board === 'error' ? t('cloudErr') : t('rankSolo')}</p>` + note; }
  if (!rows.some((r) => r.me) && mine > 0) rows.push({ name: t('you'), v: mine, me: true });
  rows.sort((a, b) => b.v - a.v);
  const mx = Math.max(1, ...rows.map((r) => r.v)), medal = ['linear-gradient(140deg,#FDE68A,#D97706)', 'linear-gradient(140deg,#E5E7EB,#6B7280)', 'linear-gradient(140deg,#FDBA74,#B45309)'];
  const val = (v) => tot ? num(Math.round(v)) + ' ' + t('ptsShort') : num(v, 1) + ' ' + t('km');
  return seg + `<div class="card col" style="padding:8px 14px;gap:0">${rows.map((r, i) => `<${r.id ? `button data-a="ppl-open" data-v="${esc(r.id)}" data-n="${esc(r.name)}" aria-label="${esc(tf('openProfileOf', { n: r.name }))}"` : 'div'} class="row rkp" style="width:100%;text-align:start;padding:10px 4px;${r.me ? 'background:var(--purple-t);border-radius:20px;padding-inline:10px' : ''}"><div class="icon" style="width:36px;height:36px;font-weight:900;background:${medal[i] || 'var(--purple-t)'};color:${i < 3 ? '#fff' : 'var(--purple-d)'}">${num(i + 1)}</div><div class="grow" style="min-width:0"><b dir="auto">${esc(r.name)}</b><div class="bar" style="margin-top:6px;height:8px"><i style="width:${r.v / mx * 100}%;background:linear-gradient(90deg,var(--purple),var(--purple-d))"></i></div></div><b>${val(r.v)}</b>${r.id ? `<span class="chv">${ic('chev', 18)}</span>` : ''}</${r.id ? 'button' : 'div'}>`).join('')}</div>${note}`;
}
function vPatterns() {
  const cells = []; let mx = 0;
  const val = (k) => { const da = onDay(k), inActs = sum(da, (a) => a.steps || 0); return sum(da, actPts) + Math.max(0, (D.stepHist[k] || 0) - inActs) * 0.00075 * PTS_PER_KM.walk; };
  for (let i = 83; i >= 0; i--) { const v = val(daysAgo(i)); mx = Math.max(mx, v); cells.push(v); }
  const lvl = (v) => (v <= 0 ? 0 : v < mx * 0.25 ? 1 : v < mx * 0.5 ? 2 : v < mx * 0.75 ? 3 : 4), shade = ['var(--line)', 'var(--purple-t)', 'var(--purple)', 'var(--purple)', 'var(--purple-d)'];
  const cols = []; for (let c = 0; c < 12; c++) cols.push(cells.slice(c * 7, c * 7 + 7));
  const hours = Array(24).fill(0); D.acts.forEach((a) => { hours[new Date(a.ts).getHours()] += a.secs / 60; }); const hm = roundTop(Math.max(1, ...hours), true);
  const modes = KIND_IDS.map((k) => [k, sum(D.acts.filter((a) => a.kind === k), (a) => a.km)]), tot = Math.max(0.001, sum(modes, (m) => m[1]));
  const best = hours.indexOf(Math.max(...hours));
  const E = earth();
  return `<button class="card col" data-a="score" style="width:100%;text-align:start;gap:10px" aria-expanded="${!!S.scoreOpen}">
    <div class="row between" style="width:100%"><div class="row" style="gap:10px;color:var(--green-d)">${ic('seedling', 24)}<b style="color:var(--ink)">${t('earthScore')}</b></div><b style="font-size:22px">${num(E.score)}<span class="mut">/${num(100)}</span></b></div>
    <div class="bar" style="width:100%"><i style="width:${E.score}%;background:var(--green-d)"></i></div>
    ${S.scoreOpen ? `<div class="col" style="width:100%;gap:4px"><div class="mut" style="white-space:normal;margin-bottom:4px">${t('info_earth')}</div>${[['dist', 40], ['co2', 25], ['freq', 20], ['comm', 15]].map(([k, m]) => `<div class="row between" style="font-size:14px"><span>${t('ep_' + k)}</span><b>${num(E.parts[k])} / ${num(m)}</b></div>`).join('')}</div>` : ''}</button><div class="card col"><h3>${t('heatTitle')}</h3><div class="mut">${t('heatHint')}</div>
   <div class="heat">${[0, 1, 2, 3, 4, 5, 6].map((r) => cols.map((c) => `<i style="background:${shade[lvl(c[r] || 0)]}"></i>`).join('')).join('')}</div>
   <div class="row mut" style="gap:6px;font-size:12px">${t('less')}${shade.map((x) => `<i style="width:14px;height:14px;border-radius:4px;background:${x};display:inline-block"></i>`).join('')}${t('more')}</div></div>
  <div class="card col c-pink"><h3>${t('histTitle')}</h3><div class="mut">${D.acts.length ? tf('histBest', { h: num(best) + ':00' }) : t('histEmpty')}</div>
   ${scaled(hm, 'time', `<div class="hist">${hours.map((x) => `<i style="height:${Math.max(3, x / hm * 100)}%;background:linear-gradient(180deg,var(--pink),var(--pink-d))"></i>`).join('')}</div>`)}<div class="row between mut" style="font-size:11px;padding-inline-start:44px"><span>${num(0)}</span><span>${num(6)}</span><span>${num(12)}</span><span>${num(18)}</span><span>${num(23)}</span></div></div>
  <div class="card col"><h3>${t('modesTitle')}</h3><div class="row" style="height:16px;border-radius:999px;overflow:hidden;gap:3px">${modes.filter((m) => m[1] > 0).map(([k, v]) => `<i style="display:block;height:100%;flex:${v / tot};background:${KIND_HEX[k]};border-radius:999px"></i>`).join('') || '<i style="display:block;height:100%;flex:1;background:var(--line);border-radius:999px"></i>'}</div>
   <div class="row wrap" style="gap:8px">${modes.map(([k, v]) => `<span class="pill c-${KINDS[k].c}">${t(k)} ${num(v, 1)} ${t('km')}</span>`).join('')}</div></div>
  <div class="card row c-sky"><div class="icon">${ic('globe')}</div><div><b>${tf('totalImpact', { co2: num(sum(D.acts, (a) => a.co2), 1) })}</b><div class="mut">${t('co2Note')}</div></div></div>`;
}

// Cheering is rewarded, but only the first 5 cheers a day earn points (no farming).
function cheered() { D.cheersSent.push(Date.now()); if (D.cheersSent.filter((x) => dk(x) === today()).length <= 5) addPoints(2); save(); checkMissions(); checkBadges(); }
function weekSummary() { const E = earth(); return tf('updateText', { km: num(E.km, 1), days: num(E.days), streak: num(streak()), score: num(E.score), name: D.profile.name ? ' (' + D.profile.name + ')' : '' }); }
function personRow(p, kind) {
  const rm = S.rmAsk === p.id;
  return `<div class="row" style="padding:10px 0;border-bottom:1.5px solid var(--line)">${avatarOf(p, 'sm')}<div class="grow"><b>${esc(p.name)}</b><div class="mut">${t('rel_' + (p.rel || 'other'))} · ${t('via_' + (p.via || 'share'))}</div></div>
   ${rm ? `<button class="btn sm c-pink" data-a="g-rm-yes" data-k="${kind}" data-v="${p.id}">${t('removeSure')}</button><button class="btn sm soft" data-a="g-rm-no">${t('no')}</button>`
   : `<button class="btn sm" data-a="${kind === 'g' ? 'g-send' : 's-cheer'}" data-v="${p.id}" aria-label="${kind === 'g' ? t('sendUpdate') : t('sendCheer')}">${ic(kind === 'g' ? 'send' : 'heart', 18)}</button>
   <button class="icon" data-a="g-edit" data-k="${kind}" data-v="${p.id}" aria-label="${t('edit')}" style="width:40px;height:40px;background:var(--line);color:var(--ink)">${ic('edit', 16)}</button>
   <button class="icon" data-a="g-rm" data-v="${p.id}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('trash', 16)}</button>`}</div>`;
}
function weekStart() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
function myWeekSteps() { if (!real) return stepsToday() + 18400; let n = 0; const s = weekStart(); for (let d = new Date(s); d <= new Date(); d.setDate(d.getDate() + 1)) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); n += k === D.steps.date ? D.steps.today : (D.stepHist[k] || 0); } return n; }
function km30() { return sum(D.acts.filter((a) => a.ts > Date.now() - 30 * 864e5), (a) => a.km); }
function vWeekRace() {
  const me = myWeekSteps(), left = 7 - ((new Date().getDay() + 6) % 7);
  let rows = Cloud.enabled && S.week && S.week.length ? S.week.map((x) => ({ id: x.is_me ? '' : x.user_id || '', name: x.is_me ? t('you') : x.name, steps: x.is_me ? Math.max(me, +x.steps) : +x.steps, me: x.is_me })) : [{ name: t('you'), steps: me, me: true }];
  rows.sort((a, b) => b.steps - a.steps); const mx = Math.max(1, ...rows.map((r) => r.steps));
  const medal = ['var(--sun)', 'var(--sky)', 'var(--pink)'];
  return `<div class="card col c-green"><div class="row between" style="flex-wrap:wrap;gap:6px"><div class="row" style="gap:6px"><h3>${t('weekRace')}</h3>${ib('race')}</div><span class="pill" style="white-space:nowrap;flex-shrink:0">${tf(left === 1 ? 'dayLeft1' : 'daysLeft', { n: num(left) })}</span></div>
   <div class="col" style="gap:10px">${rows.slice(0, 8).map((r, i) => `<div class="row" style="gap:10px"><div class="av sm" style="background:${medal[i] || 'var(--green)'}">${num(i + 1)}</div><div class="grow"><div class="row between">${r.id ? `<button data-a="ppl-open" data-v="${esc(r.id)}" data-n="${esc(r.name)}" style="font-weight:800;min-height:32px;text-align:start">${esc(r.name)}</button>` : `<b>${esc(r.name)}</b>`}<span class="mut" style="font-weight:700">${num(r.steps)}</span></div><div class="bar" style="margin-top:4px"><i style="width:${Math.max(3, r.steps / mx * 100)}%;background:${r.me ? 'linear-gradient(90deg,var(--green),var(--green-d))' : 'linear-gradient(90deg,var(--sky),var(--sky-d))'}"></i></div></div></div>`).join('')}</div>
   ${rows.length < 2 ? `<p class="mut" style="margin:0">${t(Cloud.enabled ? 'weekRaceAdd' : 'weekRaceSoon')}</p><button class="btn" data-a="${Cloud.enabled ? 'chx-new' : 'invite'}">${ic(Cloud.enabled ? 'flag' : 'share', 18)}${t('challengeFriend')}</button>` : `<button class="btn soft" data-a="race-share">${ic('share', 18)}${t('shareRace')}</button>`}</div>`;
}
function vRewards() {
  const k = km30(), L = D.lang;
  const list = (S.offers || []).filter((o) => !o.lang || o.lang === L);
  if (!Cloud.enabled || !list.length) return '';
  return `<div class="card col c-purple"><div class="row" style="gap:6px"><h3>${t('rewards')}</h3>${ib('rewards')}</div><div class="mut">${tf('rewardsKm', { k: num(k, 1) })}</div>
   ${list.map((o) => { const need = +o.min_km_30d, ok = k >= need, code = (D.codes || {})[o.id];
     return `<div class="tint col" style="gap:6px"><div class="row between" style="flex-wrap:wrap;gap:6px"><b>${esc(o.title)}</b><span class="pill" style="white-space:nowrap">${esc(o.partner)}</span></div>${o.details ? `<div class="mut">${esc(o.details)}</div>` : ''}${o.city ? `<div class="mut">${ic('pin', 14)} ${esc(o.city)}</div>` : ''}
      ${code ? `<div class="row between"><b style="font-size:22px;letter-spacing:3px;color:var(--purple-d)">${esc(code)}</b>${o.url ? `<a class="btn sm soft" href="${esc(o.url)}" target="_blank" rel="noopener">${t('open')}</a>` : ''}</div>`
        : ok ? `<button class="btn" data-a="redeem" data-v="${esc(String(o.id))}">${t('getCode')}</button>`
        : `<div class="bar"><i style="width:${Math.min(100, k / Math.max(need, 0.1) * 100)}%;background:var(--purple)"></i></div><div class="mut">${tf('rewardNeed', { a: num(Math.max(0, need - k), 1) })}</div>`}</div>`; }).join('')}</div>`;
}
