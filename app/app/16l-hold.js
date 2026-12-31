// Holding a finger on something (1.0.53, his wish of 2026-12-29): a sheet with what can be done with it. Everything in it can also be reached with ordinary taps. S.hold = { k, id, n, ... }.
// HOLD: which action a row has -> what the sheet is about. A right click does the same with a mouse. Messages in a chat have their own menu (chat.js).
const HOLD = { detail: 'act', 'h-open': 'day', 'ppl-open': 'ppl', 'cv-open': 'chat', 'g-open': 'grp', 'gp-open': 'grp', 'ch-see': 'ch', 'day-open': 'date' }, HOLD_MS = 480;
const actsOfHold = (h) => (h.k === 'day' ? D.acts.filter((a) => dk(a.ts) + a.kind === h.id) : D.acts.filter((a) => a.id === h.id));
function holdOf(el) { const k = HOLD[el.dataset.a], v = el.dataset.v; if (!k || !v || S.hold || S.hSel) return null; const h = { k, id: v, n: el.dataset.n || '', t: el.dataset.k || '' };
  if (k === 'date' && (!canHide() || !el.closest('.cal'))) return null; if (k === 'act' && !findAct(v)) return null; if (k === 'act' && !D.acts.some((a) => a.id === v)) return null; if (k === 'ppl') { if (!Cloud.enabled || v === D.cloud.uid) return null; const f = (Array.isArray(S.friends) ? S.friends : []).find((x) => x.user_id === v); h.n = h.n || (f && f.name) || (promG().find((x) => x.id === v) || {}).name || '?'; } return h; }
function vHold() { const h = S.hold, id = esc(h.id), nm = `data-n="${esc(h.n)}"`, b = (a, i, l, x, warn) => `<button class="hopt${warn ? ' warn' : ''}" data-a="hd" data-do="${a}" data-v="${id}" ${nm} ${x || ''}>${ic(i, 20)}<span>${l}</span></button>`; let T = '', L = [];
  if (h.k === 'act' || h.k === 'day') { const A2 = actsOfHold(h), a = A2[0]; if (!a) return ''; T = `${t(a.kind)} · ${A2.some((x) => x.est) ? '≈\u00a0' : ''}${num(sum(A2, (x) => x.km), 2)} ${t('km')}`;
    L = [h.k === 'act' ? b('detail', 'route', t('hdOpen')) : '', b('hd-share', 'share', t('share')), b('hd-sel', 'list', t('hdSel')), b('acts-del', 'trash', t(A2.length > 1 ? 'hdDelN' : 'hdDel').replace('{n}', num(A2.length)), `data-ids="${A2.map((x) => esc(x.id)).join(',')}"`, 1)]; }
  else if (h.k === 'ppl') { const f = relOf(h.id) === 'friend' || (Array.isArray(S.friends) ? S.friends : []).some((x) => x.user_id === h.id), G = myGuards().some((x) => x.id === h.id), I = iGuardL().some((x) => x.id === h.id); T = `<bdi>${esc(h.n)}</bdi>`;
    L = [b('ppl-open', 'user', t('hdVisit')), f ? b('dm-open', 'chat', t('sendMsg')) : '', f ? b('hd-unf', 'x', t('hdUnf'), '', 1) : '', G ? b('hd-g1', 'shield', t('hdG1'), '', 1) : '', I ? b('hd-g2', 'shield', t('hdG2'), '', 1) : '']; }
  else if (h.k === 'date') { const x = dayData(h.id); T = new Date(h.id + 'T12:00:00').toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }); L = [b('day-open', 'cal', t('hdOpen')), b('hide-open', 'eyeOff', t(hideTxt(h.id) ? 'hdIs' : 'hdDay')), x.acts.length || x.steps ? b('share-day', 'share', t('shareDay')) : '']; }
  else if (h.k === 'chat') { const m = Chat.isMuted(h.t, h.id); T = `<bdi>${esc(h.n)}</bdi>`; L = [b('cv-open', 'chat', t('hdOpen'), `data-k="${esc(h.t)}"`), h.t === 'dm' ? b('ppl-open', 'user', t('hdVisit')) : b('g-open', 'users', t('hdGroup')), b('hd-mute', m ? 'bell' : 'bellOff', t(m ? 'unmute' : 'mute'))]; }
  else if (h.k === 'grp') { const g = (Array.isArray(S.groups) ? S.groups : []).find((x) => x.id === h.id); T = `<bdi>${esc((g && g.name) || h.n)}</bdi>`; L = [b('g-open', 'users', t('hdOpen')), g ? b('cv-open', 'chat', t('hdChat'), 'data-k="g"') : '', g ? b('hd-mute', Chat.isMuted('g', h.id) ? 'bell' : 'bellOff', t(Chat.isMuted('g', h.id) ? 'unmute' : 'mute')) : '']; }
  else { const c = findCh(h.id); if (!c) return ''; T = `<bdi>${esc(c.title)}</bdi>`; L = [b('ch-see', 'flag', t('hdOpen')), b('ch-share', 'share', t('share'))]; }
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end;z-index:70"><div class="card col c-green" data-a="noop" id="holdS" style="border-radius:32px 32px 0 0;padding:20px 24px 24px;gap:4px"><h3 style="margin-bottom:6px">${T}</h3>${L.join('')}<button class="btn line" data-a="hd-x" style="margin-top:10px">${t('close')}</button></div></div>`; }
function dropActs(ids) { const S2 = new Set(ids), gone = D.acts.filter((a) => S2.has(a.id)); if (!gone.length) return;
  gone.forEach((a) => { (a.photos || []).forEach((k) => Pics.del(k)); Pics.del('r' + a.id); }); D.acts = D.acts.filter((a) => !S2.has(a.id));
  D.autoDel = (D.autoDel || []).concat(gone.map((a) => a.id).filter((i) => /^[at]\d{12,}$/.test(i))).slice(-60); if (Cloud.enabled) gone.forEach((a) => Cloud.dropAct(a.id)); save();
  if (Cloud.enabled) gone.forEach((a) => Cloud.removeAct(a.id).catch(() => {})); toast(t('actDeleted')); }
async function endOne(id, side) { try { await Cloud.guardEnd(id, side); S.friends = (Array.isArray(S.friends) ? S.friends : []).map((x) => (x.user_id === id ? Object.assign({}, x, side === 'mine' ? { guards_me: false } : { i_guard: false }) : x));
    if (D.prom) { D.prom.G = promG().map((x) => (x.id === id ? Object.assign({}, x, side === 'mine' ? { mine: false } : { i: false }) : x)).filter((x) => x.mine || x.i); save(); } toast(t('hdDone')); haptic('success'); }
  catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } render(true); refreshPeople(); }
Object.assign(SURE, { 'acts-del': 'sureActs', 'hd-unf': 'sureUnf', 'hd-g1': 'sureG1', 'hd-g2': 'sureG2' }); Object.assign(SURE_GO, { 'hd-unf': 'sureGoR', 'hd-g1': 'sureGoR', 'hd-g2': 'sureGoR' });
Object.assign(A, {
  'hd-x': () => { S.hold = null; render(true); },
  hd: (el) => { const d = Object.assign({}, el.dataset, { a: el.dataset.do }), was = S.hold; S.hold = null; if (d.a === 'hd-share' || d.a === 'hd-sel' || d.a === 'hd-mute') { A[d.a](was); return; } if (SURE[d.a]) { S.sure = { a: d.a, d }; render(true); return; } render(true); A[d.a]({ dataset: d }); },
  'hd-share': (h) => { const L = actsOfHold(h); render(true); if (L.length) openSa(L.length > 1 ? combineActs(L).id : L[0].id); },
  'hd-sel': (h) => { const L = actsOfHold(h); S.hSel = {}; L.forEach((a) => { S.hSel[a.id] = 1; }); S.hDay = {}; S.hBar = ''; S.day = null; S.detail = null; S.histKind = 'all'; S.histDays = Math.max(S.histDays, Math.ceil((Date.now() - Math.min(...L.map((a) => a.ts))) / 864e5) + 1); S.insTab = 'history'; if (S.screen !== 'insights') go('insights'); else render(true); },
  'hd-mute': async (h) => { const k = h.k === 'grp' ? 'g' : h.t; await Chat.setMute(k, h.id, Chat.isMuted(k, h.id) ? 0 : -1); render(true); },
  'hd-unf': (el) => A['pg-follow']({ dataset: { v: el.dataset.v, r: 'friend', yes: '1' } }), 'hd-g1': (el) => endOne(el.dataset.v, 'mine'), 'hd-g2': (el) => endOne(el.dataset.v, 'theirs'),
  'acts-del': (el) => { dropActs(String(el.dataset.ids || '').split(',')); S.hSel = null; S.detail = null; render(true); haptic('success'); },
  'h-del': () => { const L = D.acts.filter((a) => S.hSel && S.hSel[a.id]); if (!L.length) { toast(t('selHint')); return; } S.sure = { a: 'acts-del', d: { ids: L.map((a) => a.id).join(',') } }; render(true); },
  'egg-x': () => { if (Date.now() - (S.eggAt || 0) < 1400) return; S.egg = null; render(true); }
});
// ---------- small surprises: found, not announced (his words of 2026-12-29); not in the guide, on purpose ----------
// 1.0.58 (his wish: more of them, in more places, each with its own words). S.egg = the number; D.eggs = { number: how often }, only on this phone.
// [picture that falls or rises, colours, rises]. Every one has two texts (P, Q) that take turns. d1 to d4 belong to a day of the year and are found on the sapling.
const EGGS = { 1: ['', 'g'], 2: ['', 'g'], 3: ['', 'g'], 4: ['🍃', 'g'], 5: ['💚', 'g', 1], 6: ['👣', 'o', 1], 7: ['✨', 'b'], 8: ['⭐', 'n'], 9: ['🌱', 'g', 1], 10: ['♨️', 'o', 1], 11: ['🌳', 'g', 1], 13: ['❤️', 'r', 1], 14: ['🍂', 'o'], 15: ['💬', 'n', 1], 16: ['🐌', 'g', 1], 17: ['🍁', 'o'], 18: ['🐈', 'o', 1], 19: ['🎨', 'b'], 20: ['📖', 'g', 1], 21: ['🐦', 'b', 1], 22: ['💨', 'b', 1], 23: ['🌿', 'g', 1], d1: ['🎉', 'n'], d2: ['🌷', 'g', 1], d3: ['🌍', 'b'], d4: ['❄️', 'n'], d5: ['🌍', 'g', 1], d6: ['🚲', 'b', 1] };
const eggDay = (d) => ({ '1-1': 'd1', '3-20': 'd2', '3-21': 'd2', '4-22': 'd3', '6-5': 'd5', '9-22': 'd6', '12-21': 'd4' })[(d.getMonth() + 1) + '-' + d.getDate()] || '';
const eggDawn = () => { const h = new Date().getHours(); return h === 5 || h === 6; };
const eggNight = () => { const h = new Date().getHours(); return h >= 22 || h < 5; };
function vEgg() { const k = S.egg, [pic, col, up] = EGGS[k] || EGGS[1], n = (D.eggs || {})[k] || 1, N = Object.keys(EGGS).filter((x) => x[0] !== 'd'), got = N.filter((x) => (D.eggs || {})[x]).length, L = [...Array(pic ? 18 : 34)].map((_, i) => { const r = (n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; return `<i style="--x:${(r(1) * 100).toFixed(1)}%;--s:${((pic ? 16 : 4) + r(2) * 12).toFixed(0)}px;--d:${(3 + r(3) * 4).toFixed(1)}s;--w:-${(r(4) * 7).toFixed(1)}s;--c:${['#FFE08A', '#B7F0C8', '#FFC2A6', '#C9E8FF', '#FFF6D6'][i % 5]}">${pic}</i>`; }).join('');
  return `<div class="ov egg e-${col}" role="dialog" aria-label="${t('egg' + k + 'T')}"><div class="eggL${pic ? ' glyph' : ''}${up ? ' rise' : ''}" aria-hidden="true">${L}</div>${Nafi(k === 8 ? 'sleepy' : k === 14 || k === 5 ? 'wave' : 'cheer', 170, level())}<h2>${t('egg' + k + 'T')}</h2><p>${tf('egg' + k + (n % 2 ? 'P' : 'Q'), { km: num(Math.round(sum(D.acts, (a) => a.km))) })}</p><small>${tf('eggN', { a: num(got), b: num(N.length) })}</small><button class="btn eggX" data-a="egg-x">${t('eggOk')}</button></div>`; }
// quick taps that found it must not close it (his report of 2026-12-31): the button stands at the very bottom and wakes up a moment later
function egg(k) { S.egg = k; S.eggAt = Date.now(); D.eggs = Object.assign({}, D.eggs); D.eggs[k] = (D.eggs[k] || 0) + 1; save(); render(true); haptic('success'); }
// a secret word, typed to the sapling or into the search for people
const EGG_HUG = ['hug', 'بغل', 'بغلم کن', 'abbraccio', 'umarmung', 'knuffel'];
const EGG_ASK = ['secret', 'easter egg', 'راز', 'ایستر', 'segreto', 'geheimnis', 'geheim'], EGG_FIND = ['sapling', 'tree', 'نهال', 'درخت', 'alberello', 'albero', 'setzling', 'baum', 'boompje', 'boom'];
const eggWord = (L, q) => L.includes(seekTxt(q).trim().replace(/[?؟!.]+$/, ''));
{ let timer = 0, from = null, done = false, n = 0, last = 0, who = '', tapT = 0, taps = 0;
  const stop = () => { clearTimeout(timer); timer = 0; from = null; };
  const fire = (el) => { const h = holdOf(el); if (!h) return false; done = true; S.hold = h; haptic('light'); render(true); return true; };
  document.addEventListener('pointerdown', (e) => { done = false; stop(); if (e.button || !e.isPrimary || !e.target.closest) return; const el = e.target.closest('#app [data-a]'); if (!el) return;
    if (el.closest('.home .tree, .home .phb') && el.dataset.a === 'tt-open') { from = [e.clientX, e.clientY]; timer = setTimeout(() => { timer = 0; done = true; egg(3); }, 1600); return; }
    if (HOLD[el.dataset.a]) { from = [e.clientX, e.clientY]; timer = setTimeout(() => { timer = 0; fire(el); }, HOLD_MS); } }, true);
  document.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) stop(); }, true);
  ['pointerup', 'pointercancel', 'scroll'].forEach((x) => document.addEventListener(x, stop, true));
  // the finger that opened the sheet is lifted on it: that is not a tap
  document.addEventListener('click', (e) => { if (done) { done = false; e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!e.target.closest) return;
    // the sapling: one tap opens the assistant, a moment later than before, so that ten quick ones can be counted
    const tr = e.target.closest('[data-a=tt-open]'); if (tr && e.detail && e.target.closest('.tree, .phb, .tt-fab, .tt-row')) { e.preventDefault(); e.stopImmediatePropagation(); clearTimeout(tapT); taps++; if (taps >= 10) { taps = 0; egg(eggDay(new Date()) || (eggDawn() ? 21 : 4)); return; } tapT = setTimeout(() => { const k = taps; taps = 0; if (k < 4 && !S.egg) A['tt-open'](tr); }, taps < 3 ? 280 : 700); return; }
    if (S.egg) return;
    const el = e.target.closest('.home .hh, #verT, [data-egg], #hlNow, #cofCup'), k = !el || e.target.closest('[data-a]') && !el.dataset.egg ? '' : el.dataset.egg || el.id || 'p'; if (!k) { n = 0; return; }
    const now = Date.now(), need = k === 'p' ? 10 : k === 'verT' ? 7 : 5; n = k === who && now - last < 1500 ? n + 1 : 1; who = k; last = now; if (n === need) { n = 0; egg({ p: eggNight() ? 8 : 1, verT: 2, hlNow: 13, cofCup: 10 }[k] || +k); } }, true);
  document.addEventListener('contextmenu', (e) => { const el = e.target.closest && e.target.closest('#app [data-a]'); if (!el || !HOLD[el.dataset.a]) return; e.preventDefault(); if (e.pointerType === 'touch' || S.hold) return; stop(); if (fire(el)) done = false; });
}
