// The start of the week (his wish of 2026-12-28): one line like from a friend, under it last week beside my own usual week; one tap on the cross and it is gone until next week.
// The lines are i18n `wlL` (60, divided by |, the same order in every language; written by us, docs/week-lines.md). D.wl = the first day of the week in which it was closed.
const wkFirst = (w) => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() - wkDay(n) - 7 * (w || 0), 12); };
// for somebody in a wheelchair only lines without feet, shoes and stairs
const WL_ANY = [6, 7, 8, 13, 19, 31, 32, 35, 36, 37, 46, 47, 48, 49, 50, 52, 56, 57, 58];
function wlText() { const L = t('wlL').split('|'), wheel = D.acts.slice(-40).filter((a) => a.kind === 'wheel').length > 3, g = myGuards().length;
  return L[WeekStart.line(Math.floor(wkFirst().getTime() / 6048e5), L.length, (i) => (i !== 55 || g) && (!wheel || WL_ANY.includes(i)))]; }
function wkReview() { const first = Math.min(...D.acts.map((a) => a.ts), ...Object.keys(D.stepHist || {}).filter((k) => D.stepHist[k] > 0).map((k) => new Date(k + 'T12:00').getTime()));
  return WeekStart.review([1, 2, 3, 4, 5].map((w) => { const f = wkFirst(w), K = [...Array(7)].map((_, i) => dk(new Date(f.getFullYear(), f.getMonth(), f.getDate() + i, 12))), A7 = K.flatMap((k) => onDay(k)).filter((a) => !a.sim), S7 = K.filter((k) => !restDay(k)).map(daySteps).filter((x) => x > 0);
    return { min: Math.round(sum(A7, Fit.minutes)), steps: S7.length >= 4 ? Math.round(sum(S7, (x) => x) / S7.length) : null, days: K.filter(activeDay).length, long: Math.round(Math.max(0, ...A7.map((a) => (a.secs || 0) / 60))), rest: K.filter((k) => restDay(k) && !activeDay(k)).length, full: first < f.getTime() + 432e5 }; })); }
const wkN = (k, x) => num(k === 'steps' ? Math.round(x / 100) * 100 : Math.round(x));
// what is said about last week; also on the page Health
function vWkLast(R) { if (R.state === 'new') return `<p class="mut">${t('wcNew')}</p>`; if (!R.main) return `<p>${t(R.state === 'rest' ? 'wcRest' : 'wcNone')}</p>`;
  const a = Math.round(R.a), W = Fit.WEEK, std = R.main !== 'min' ? '' : isYoung() ? `<p class="mut">${t('hlYoung')}</p>` : `<div class="bar" role="img" aria-label="${num(a)} / ${num(W)}"><i style="width:${Math.min(100, a / W * 100)}%"></i></div><p class="mut">${a >= W ? t('wcFull') : tf(R.state === 'up' ? 'wcNear' : 'wcLeft', { n: num(W - a), w: num(W) })}</p>`;
  return `<p>${tf('wc_' + R.main + '_' + R.state, { a: wkN(R.main, R.a), b: wkN(R.main, R.b), d: wkN(R.main, Math.abs(R.a - R.b)) })}</p>${R.better.length ? `<div class="wcb"><b>${t('wcBetter')}</b>${R.better.map((x) => `<span>${ic('check', 16)}${tf('wcB_' + x.k, { a: wkN(x.k, x.a), b: wkN(x.k, x.b) })}</span>`).join('')}</div>` : ''}${std}`; }
// Home: the first three days of a week, not while somebody rests or is ill, not on the very first days
function vWkCard() { const n = new Date(); if (D.settings.wkOff || wkDay(n) > 2 || D.wl === dk(wkFirst()) || resting() || !D.profile.onboarded || !D.acts.length) return '';
  const R = wkReview(), g = Cloud.enabled && myGuards().length && !promOpen(), hot = !!R.main;
  return `<div class="card wkc c-sun"><div class="row between"><small>${t('wcT')}</small><button class="icon" data-a="wk-x" aria-label="${t('close')}">${ic('x', 18)}</button></div><b class="wl" dir="auto">${wlText()}</b>${vWkLast(R)}${hot ? `<p><b>${tf(R.main === 'min' && R.a >= Fit.WEEK && R.state !== 'calm' ? 'wcKeep' : 'wcTip', { n: num(R.more) })}</b></p>` : ''}
   ${g ? `<button class="btn sm" data-a="pr-new">${ic('hand', 18)}${t('prGive')}</button>` : `<button class="btn sm" data-a="plan-open" data-v="walk">${ic('route', 18)}${t('planUp')}</button>`}</div>`; }
Object.assign(A, {
  'wk-x': () => { D.wl = dk(wkFirst()); save(); haptic('light'); render(true); },
  'wkcard': () => { D.settings.wkOff = !D.settings.wkOff; if (!D.settings.wkOff) D.wl = ''; save(); render(true); }
});
