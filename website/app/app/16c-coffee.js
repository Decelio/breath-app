// The virtual coffee (1.0.34, docs/virtual-coffee.md): the server counts, the phone only shows. S.coffee = answer of coffee_mine(), S.cof = { err, old, qr: { code, until }, busy }
const COF_PTS = 50, COF_WALK = 10;   // points of one cup, points of a kilometre on foot
async function loadCoffee() { if (!Cloud.enabled || !D.profile.onboarded) return; let err = '';
  try { const j = await Cloud.coffee(); if (j && j.cups != null) { S.coffee = j; D.cof = { d: j.d, cups: j.cups, pts: j.pts, walked: j.walked, mail: j.mail, welcome: j.welcome, gifts: j.gifts, used: j.used }; save(); } else err = 'err'; } catch (e) { err = e.status === 404 ? 'old' : e.network ? 'net' : 'err'; }
  S.cofErr = err; if (S.cof || S.screen === 'together') render(true); }
// the cup: p = 0 to 1, how full it is
const cupArt = (p, z) => { const h = 46 * Math.max(0, Math.min(1, p)), y = 74 - h; return `<svg aria-hidden="true" width="${z}" height="${z}" viewBox="0 0 100 100"><defs><clipPath id="cupIn"><path d="M20 28h52v30a16 16 0 0 1 -16 16h-20a16 16 0 0 1 -16 -16z"/></clipPath></defs>
  <path d="M20 28h52v30a16 16 0 0 1 -16 16h-20a16 16 0 0 1 -16 -16z" fill="var(--card)"/><g clip-path="url(#cupIn)"><rect x="18" y="${y}" width="56" height="${h + 2}" fill="#8A5A35"/>${h > 1 ? `<rect x="18" y="${y}" width="56" height="4" fill="#C99765"/>` : ''}</g>
  <path d="M20 28h52v30a16 16 0 0 1 -16 16h-20a16 16 0 0 1 -16 -16z" fill="none" stroke="var(--green-d)" stroke-width="4" stroke-linejoin="round"/><path d="M72 34h7a9 9 0 0 1 9 9v2a9 9 0 0 1 -9 9h-7" fill="none" stroke="var(--green-d)" stroke-width="4"/><path d="M14 84h66" stroke="var(--green-d)" stroke-width="4" stroke-linecap="round"/>
  <path d="M46 20c-7 -6 5 -9 0 -16c9 1 11 8 6 11c-2 1 -4 2 -6 5z" fill="var(--green)"/></svg>`; };
const cofLeft = (j) => { const k = Math.round(Math.max(0.1, (COF_PTS - j.pts) / COF_WALK) * 10) / 10; return num(k, k % 1 ? 1 : 0); };
// Cups are kept (owner, 2026-12-26): which day filled how much, counted like coffee_points() on the server: measured activities since the start, 50 points a cup.
const COF_FROM = Date.parse('2026-12-24T00:00:00+01:00'), cofNow = () => { const j = S.coffee || (D.cof ? Object.assign({ invites: [] }, D.cof) : null); return j && j.d && j.d !== today() && today() >= COF_DAY ? Object.assign({}, j, { pts: 0 }) : j; };   // j.d = the day the filling belongs to
// From this day on (1.0.62, his words of 2027-01-01) a cup is filled within one day: 5 km on foot = 1, 10 km = 2, and what does not fill a cup ends with the day. The same date stands on the server (coffee_day_start).
const COF_DAY = '2027-01-04';
function cofDays() { const by = {}; D.acts.forEach((a) => { if (!a.est && !a.sim && a.ts >= COF_FROM) { const k = dk(a.ts); by[k] = (by[k] || 0) + a.km * (PTS_PER_KM[a.kind] || 0); } });
  let all = 0; return Object.keys(by).sort().map((k) => { if (k >= COF_DAY) return { k, pts: by[k], cups: Math.floor(by[k] / COF_PTS + 1e-9) }; const was = Math.floor(all / COF_PTS + 1e-9); all += by[k]; return { k, pts: by[k], cups: Math.floor(all / COF_PTS + 1e-9) - was }; }).reverse(); }
function vCofDays() { const L = cofDays(), n = S.cof.all ? L.length : 7; if (!L.length) return '';
  return `<div class="col cofd" style="gap:0"><b>${t('cofDaysT')}</b>${L.slice(0, n).map((x) => `<div class="row" style="gap:10px;padding:10px 0;border-bottom:1.5px solid var(--line)"><span class="grow">${new Date(x.k + 'T12:00').toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}</span><span class="mut">${tf('cofDayP', { p: num(Math.min(999, Math.round(x.pts / COF_PTS * 100))) })}</span>${x.cups ? cofGot(x.cups) : ''}</div>`).join('')}${L.length > n ? `<button class="btn soft sm" data-a="cof-all" style="margin-top:10px">${t('cofAll')}</button>` : ''}</div>`; }
function vCoffeeCard() { const j = cofNow();
  return `<div class="card col c-sun"><div class="row" style="gap:12px"><div id="cofCup" style="flex:none">${cupArt(j ? j.pts / COF_PTS : 0, 64)}</div><div class="grow"><div class="row" style="gap:6px"><h3>${t('cofT')}</h3>${ib('rewards')}</div><div class="mut">${j ? (j.cups ? `<b style="color:var(--ink)">${tf('cofN', { n: num(j.cups) })}</b> · ` : '') + tf('cofLeft', { k: cofLeft(j) }) : t('cofHow')}</div></div></div>${Cloud.enabled ? `<button class="btn soft" data-a="coffee">${t('cofOpen')}</button>` : ''}</div>`; }
const cofRow = (i, title, sub, right) => `<div class="row" style="gap:12px;align-items:flex-start"><span class="icon" style="width:40px;height:40px;flex:none">${ic(i, 20)}</span><div class="grow"><b>${title}</b>${sub ? `<div class="mut">${sub}</div>` : ''}</div>${right || ''}</div>`;
const cofGot = (n) => `<span class="pill c-green" style="white-space:nowrap">${ic('cup', 14)}${num(n)}</span>`;
function qrSvg(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return `<svg role="img" aria-label="QR" viewBox="-4 -4 ${n + 8} ${n + 8}" style="width:min(260px,70vw);display:block;border-radius:20px" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`; }
const cofSecs = () => { const q = S.cof && S.cof.qr; return q ? Math.max(0, Math.round((new Date(q.until).getTime() - Date.now()) / 1000)) : 0; };
function vCof() { const C = S.cof, j = cofNow(), q = C.qr;
  if (q) { const left = cofSecs(); return sheet('cof-x', `<div class="row"><h3 class="grow">${t('cofQrT')}</h3></div>
   <div class="col" style="align-items:center;gap:10px">${left ? `${qrSvg(q.code)}<b id="cofLeft" role="timer" dir="ltr" style="font-size:22px">${clock(left)}</b>` : `<div class="mut">${t('cofQrEnd')}</div><button class="btn" data-a="cof-qr">${t('cofQrNew')}</button>`}</div>
   <div class="tint c-sun" role="note">${t('cofNoCafe')}</div><p class="mut" style="margin:0">${t('cofQrP')}</p><button class="btn soft" data-a="cof-back">${t('cofBack')}</button>`); }
  if (!j) return sheet('cof-x', `<div class="row"><h3 class="grow">${t('cofT')}</h3>${ib('rewards')}</div>${S.cofErr ? `<p style="margin:0;line-height:1.7">${t(!Cloud.enabled ? 'cloudErr' : S.cofErr === 'old' ? 'serverOldHint' : S.cofErr === 'net' ? 'netErr' : 'cloudErr')}</p><button class="btn" data-a="coffee">${t('cofRetry')}</button>` : `<div class="skel"></div><div class="skel" style="width:60%"></div>`}`);
  const inv = (x) => `<div class="row" style="gap:10px;padding:8px 0;border-top:1.5px solid var(--line)"><div class="grow"><b><bdi>${esc(x.name)}</bdi></b>${x.day != null ? `<div class="mut">${tf('cofWay', { a: num(x.day / COF_WALK, 1) })}${x.week != null ? ' · ' + tf('cofWay7', { b: num(x.week / COF_WALK, 1) }) : ''}</div>` : ''}</div>${x.done ? `<span class="pill c-green" style="white-space:nowrap">${ic('check', 14)}${t('cofInvDone')}</span>` : `<span class="pill" style="white-space:nowrap">${t('cofInvNo')}</span>`}</div>`;
  return sheet('cof-x', `<div class="row"><h3 class="grow">${t('cofT')}</h3>${ib('rewards')}</div>
   <div class="col" style="align-items:center;text-align:center;gap:6px">${cupArt(j.pts / COF_PTS, 132)}<b style="font-size:24px">${j.cups ? tf('cofN', { n: num(j.cups) }) : t('cofNone')}</b><div class="mut">${tf('cofLeft', { k: cofLeft(j) })}</div></div>
   ${S.cofErr ? `<div class="tint c-sun" role="status">${t(S.cofErr === 'old' ? 'serverOldHint' : S.cofErr === 'net' ? 'netErr' : 'cloudErr')} ${t('cofLast')}</div>` : ''}
   <p style="margin:0;line-height:1.7;text-align:center">${t('cofKeep')}</p>
   ${j.cups ? `<button class="btn" data-a="cof-qr" ${C.busy ? 'disabled' : ''}>${ic('cup', 18)}${t('cofQr')}</button>` : ''}
   <div class="tint c-sun" role="note">${t('cofNoCafe')}</div>
   ${vCofDays()}
   ${cofRow('walk', t('cofWalkT'), t('cofHow'), j.walked ? cofGot(j.walked) : '')}
   ${cofRow('mail', t('cofMailT'), j.welcome ? '' : `${t('cofMailP')}<button class="btn sm soft" data-a="cof-mail" style="margin-top:8px">${t('cofMailB')}</button>`, j.welcome ? cofGot(1) : '')}
   ${cofRow('users', t('cofInvT'), t('cofInvP'), +j.gifts ? cofGot(+j.gifts) : '')}${(j.invites || []).length ? `<div class="col" style="gap:0">${j.invites.map(inv).join('')}</div>` : ''}
   <button class="btn soft" data-a="invite">${ic('share', 18)}${t('inviteTitle')}</button>
   <button class="btn soft" data-a="cof-earth">${ic('globe', 18)}${t('impactBanner')}</button><a class="mut" style="text-align:center;padding:8px" href="mailto:contact@decelio.com?subject=Breath%20partner">${t('becomePartner')}</a>`); }
let cofTimer = null;
function cofTick() { clearInterval(cofTimer); cofTimer = setInterval(() => { const n = cofSecs(), el = document.getElementById('cofLeft'); if (!S.cof || !S.cof.qr) { clearInterval(cofTimer); return; } if (!n) { clearInterval(cofTimer); render(true); } else if (el) el.textContent = clock(n); }, 1000); }
Object.assign(A, {
  coffee: () => { S.cof = {}; S.cofErr = ''; render(true); if (!Cloud.enabled) { S.cofErr = 'err'; render(true); return; } cloudSync().then(loadCoffee); },   // first the last walk goes up, then the server counts
  'cof-x': () => { S.cof = null; render(true); },
  'cof-all': () => { S.cof.all = 1; render(true); },
  'cof-back': () => { S.cof.qr = null; render(true); },
  'cof-qr': async () => { const C = S.cof; if (!C || C.busy) return; C.busy = true; render(true); try { C.qr = await Cloud.coffeeCode(); cofTick(); } catch (e) { C.qr = null; toast(t(e.network ? 'netErr' : String(e.message).includes('no_cup') ? 'cofNone' : 'cloudErr')); } C.busy = false; render(true); },
  'cof-mail': () => { S.cof = null; A.acct(); },
  'cof-earth': () => { S.cof = null; A.impact(); }
});
