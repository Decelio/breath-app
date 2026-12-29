// Days that my Guardians do not see (1.0.54, his wish of 2026-12-29): one day or several, for one Guardian, some or all. The server keeps the rule and leaves the day out of every number
// (day_hides, hide_days); this file is the sheet with the small calendar. D.hides = { 'YYYY-MM-DD': 'all' | [ids] } is only a copy, so that a day can show its sign without internet.
// S.hd = { sel: { day: 1 }, m: month from now, all, who: { id: 1 }, busy, err }
let hidesAt = 0;
const hideMap = () => D.hides || {}, canHide = () => !!(Cloud.enabled && D.cloud.uid && myGuards().length), hideKeep = (L) => { D.hides = {}; (Array.isArray(L) ? L : []).forEach((x) => { D.hides[x.d] = x.w == null ? 'all' : x.w; }); save(); };
async function loadHides(now) { if (!Cloud.enabled || !D.cloud.uid || (!now && Date.now() - hidesAt < 3e5)) return; hidesAt = Date.now();
  try { const was = JSON.stringify(hideMap()); hideKeep(await Cloud.hiddenDays()); if (JSON.stringify(hideMap()) !== was) render(true); } catch (e) { if (e.status === 404 && S.hd) { S.hd.err = 'serverOldT'; render(true); } } }
// hidden from whom, in words; '' = everybody sees it. Somebody who is no longer my Guardian is not named.
function hideTxt(k) { const w = hideMap()[k]; if (!w) return ''; if (w === 'all') return t('hdAll'); const G = myGuards(), n = w.map((id) => (G.find((g) => g.id === id) || {}).name).filter(Boolean); return n.map((x) => `<bdi>${esc(x)}</bdi>`).join(t('hdSep')); }
const hideRow = (k) => { if (!canHide()) return ''; const x = hideTxt(k); return `<button class="card row" id="hideRow" data-a="hide-open" data-v="${k}" style="width:100%;text-align:start;gap:12px">${ic('eyeOff', 22)}<span class="grow"><b>${t(x ? 'hdIs' : 'hdDay')}</b>${x ? `<small class="mut" style="display:block">${x}</small>` : ''}</span>${ic('chev', 18)}</button>`; };
function hideCal() { const X = S.hd, M = monthOf(X.m), tk = today(), H = hideMap(), wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, (jalali() ? 6 : 1) + i, 12).toLocaleDateString(LOC(), { weekday: 'narrow' })), cells = [];
  for (let i = 0; i < wkDay(M.first); i++) cells.push('<span></span>');
  const end = dk(Date.now() + 60 * 864e5), from = dk(Date.now() - 365 * 864e5);
  for (let d = 1; d <= M.n; d++) { const day = plusDays(M.first, d - 1), k = dk(day.getTime()), on = !!X.sel[k], h = !!hideTxt(k), name = day.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' });
    cells.push(k > end || k < from ? `<span class="cal-d hdd" style="opacity:.35"><b>${num(d)}</b></span>` : `<button class="cal-d hdd${on ? ' on' : ''}${k === tk ? ' now' : ''}" data-a="hide-day" data-v="${k}" aria-pressed="${on}" aria-label="${esc(name)}${h ? ' · ' + t('hdIs') : ''}"><b>${num(d)}</b><em>${h ? ic('eyeOff', 14) : ''}</em></button>`); }
  const nav = (v, i, l, off) => `<button class="icon" data-a="hide-m" data-v="${v}" aria-label="${t(l)}" ${off ? 'disabled style="opacity:.3"' : ''}><span style="display:inline-block;${v > 0 ? 'transform:scaleX(-1)' : ''}">${ic(i, 18)}</span></button>`;
  return `<div class="row between">${nav(-1, 'back', 'prevMonth', X.m <= -11)}<b>${monthName(M.first)}</b>${nav(1, 'back', 'nextMonth', X.m >= 1)}</div><div class="cal">${wd.map((w) => `<span class="cal-w">${w}</span>`).join('')}${cells.join('')}</div>`; }
function vHide() { const X = S.hd, G = myGuards(), n = Object.keys(X.sel).length, hid = Object.keys(X.sel).filter((k) => hideTxt(k)).length, some = X.all || G.some((g) => X.who[g.id]);
  if (!G.length) return sheet('hide-x', `<div class="row" style="gap:6px"><h3 class="grow">${t('hdT')}</h3>${ib('hide')}</div><p style="margin:0;line-height:1.75">${t('hdNoG')}</p>`);
  const chip = (on, v, l) => `<button class="chip${on ? ' on' : ''}" data-a="hide-who" data-v="${v}" aria-pressed="${on}">${l}</button>`;
  return sheet('hide-x', `<div class="row" style="gap:6px"><h3 class="grow">${t('hdT')}</h3>${ib('hide')}</div><b>${t('hdWhich')}</b>${hideCal()}
   <b>${t('hdWho')}</b><div class="row wrap" id="hideWho" style="gap:8px">${chip(X.all, 'all', t('hdAll'))}${G.map((g) => chip(!X.all && !!X.who[g.id], esc(g.id), `<bdi>${esc(g.name)}</bdi>`)).join('')}</div>
   ${X.err ? `<div class="tint c-sun" role="alert">${t(X.err)}</div>` : ''}
   <button class="btn" data-a="hide-go" ${X.busy || !n || !some ? 'disabled' : ''}>${ic('eyeOff', 18)}${n ? tf(n === 1 ? 'hdGo1' : 'hdGo', { n: num(n) }) : t('hdPick')}</button>${hid ? `<button class="btn soft" data-a="hide-show" ${X.busy ? 'disabled' : ''}>${ic('eye', 18)}${tf(hid === 1 ? 'hdShow1' : 'hdShow', { n: num(hid) })}</button>` : ''}<p class="mut" style="margin:0;line-height:1.7">${t('hdNote')}</p>`); }
// the choice of people follows a day that is hidden already
const hideWhoOf = (k) => { const w = hideMap()[k]; if (Array.isArray(w)) { S.hd.all = false; S.hd.who = {}; w.forEach((id) => { S.hd.who[id] = 1; }); } else if (w) { S.hd.all = true; S.hd.who = {}; } };
async function hideSend(days, who) { const X = S.hd; if (!X || X.busy || !days.length) return; X.busy = true; X.err = ''; render(true);
  try { hideKeep(await Cloud.hideDays(days, who, Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')); hidesAt = Date.now(); if (S.hd === X) S.hd = null; haptic('success'); toast(t(who && !who.length ? 'hdShown' : 'hdDone2')); }
  catch (e) { X.busy = false; X.err = e.network ? 'netErr' : e.status === 404 ? 'serverOldT' : 'cloudErr'; } render(true); }
Object.assign(A, {
  'hide-open': (el) => { const k = el && el.dataset.v; S.hd = { sel: k ? { [k]: 1 } : {}, m: 0, all: true, who: {}, busy: false, err: '' }; if (k) { for (let m = 1; m > -12; m--) { if (k >= dk(monthOf(m).first.getTime())) { S.hd.m = m; break; } } hideWhoOf(k); } render(true); loadHides(true); if (!myGuards().length) loadProm(true); },
  'hide-x': () => { S.hd = null; render(true); },
  'hide-m': (el) => { S.hd.m = Math.max(-11, Math.min(1, S.hd.m + +el.dataset.v)); render(true); },
  'hide-day': (el) => { const X = S.hd, k = el.dataset.v; if (X.sel[k]) delete X.sel[k]; else { if (!Object.keys(X.sel).length) hideWhoOf(k); X.sel[k] = 1; } haptic('light'); render(true); },
  'hide-who': (el) => { const X = S.hd, v = el.dataset.v; if (v === 'all') { X.all = true; X.who = {}; } else { X.all = false; if (X.who[v]) delete X.who[v]; else X.who[v] = 1; } render(true); },
  'hide-go': () => { const X = S.hd, ids = myGuards().map((g) => g.id).filter((id) => X.who[id]); if (X.all || ids.length) hideSend(Object.keys(X.sel), X.all ? null : ids); },
  'hide-show': () => hideSend(Object.keys(S.hd.sel).filter((k) => hideTxt(k)), [])
});
