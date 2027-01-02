// settings and everything under it
// 1.0.64 (his words of 2027-01-02: "confusing and unclear, better categories"): six parts by what one wants to change, each with a line that says what is in it. ME_UP = where back leads from a page behind a page.
const ME_UP = { guide: 'help', support: 'help', about: 'help', admin: 'manage', mod: 'manage', stat: 'manage', reports: 'tools', mutual: 'tools', voice: 'tools', themes: 'general', gps: 'tracking', steps: 'tracking', photos: Cloud.enabled ? 'acct' : null };
const subRow = (v, i, l) => `<button class="lrow" data-a="me-sub" data-v="${v}">${ic(i, 20)}<span class="grow">${l}</span>${ic('chev', 18)}</button>`;
const vHelp = () => `${subHead(t('helpT'))}<div class="card" style="padding:4px 18px">${subRow('guide', 'help', t('guide'))}${subRow('support', 'mail', t('support'))}${subRow('about', 'leaf', t('about'))}</div>`;
const vManage = () => `${subHead(t('manT'))}<div class="card" id="manCard" style="padding:4px 18px">${subRow('admin', 'shield', t('admT'))}${subRow('mod', 'gavel', t('modT'))}${subRow('stat', 'chart', t('srT'))}</div>`;
// about me: pictures and the figure of the week garden; part of "My account"
const meCard = () => `<div class="card" id="meCard" style="padding:4px 18px">${subRow('photos', 'camera', t('profilePhotos'))}${pickRow('sexT', 'sex-sel', [['x', t('sexX')], ['f', t('sexF')], ['m', t('sexM')], ['o', t('sexO')]], D.profile.sex || 'x', 'sexH')}</div>`;
function vMe() {
  const sub = S.meSub; if (sub) return `<div class="scr c-sky">${({ photos: vMePhotos, badges: vMeBadges, reports: vMeReports, general: () => vSettings('general'), tracking: () => vSettings('tracking'), reminders: () => vSettings('reminders'), privacy: () => vSettings('privacy'), data: vMeData, voice: vMeVoice, support: vSupport, about: vAbout, guide: vGuide, stat: vStat, mod: vMod, admin: vAdmin, mutual: vMutual, gps: vGps, tools: vTools, help: vHelp, manage: vManage, themes: vThemes, acct: vAcct, steps: vStepCheck })[sub]()}</div>`;
  const P = D.profile, lv = level(), next = LEVELS[lv + 1], prog = next ? (D.points - LEVELS[lv]) / (next - LEVELS[lv]) : 1, nb = Object.keys(D.badges).length;
const row = (v, i, l, k, right) => `<button class="lrow" data-a="me-sub" data-v="${v}">${ic(i, 20)}<span class="grow">${l}<small>${t('su_' + k)}</small></span><span class="chev">${right || ''}${ic('chev', 18)}</span></button>`, tile = (a, v, i, l, n) => `<button data-a="${a}" data-v="${v}">${ic(i, 24)}<span>${l}</span>${n ? `<small class="mut">${n}</small>` : ''}</button>`;
  return `<div class="scr c-sky">
  <div class="band b-blue"><div class="row">${playful() && !D.photos.length ? Nafi(lv >= 3 ? 'cheer' : 'happy', 84, lv, true) : `<button data-a="${Cloud.enabled ? 'my-page' : 'me-sub'}" data-v="photos" aria-label="${t(Cloud.enabled ? 'myPage' : 'profilePhotos')}">${myAvatar()}</button>`}
   <div class="grow col" style="gap:6px"><h2 style="font-size:24px">${P.name ? esc(P.name) : t('friendCap')}</h2><span class="wpill" style="align-self:flex-start">${ic('sparkle', 14)}${t('lv' + lv)}</span>
   <div class="bar" style="background:rgba(255,255,255,.25)"><i style="width:${prog * 100}%;background:#fff"></i></div><div class="mut" style="font-size:13px">${next ? tf('toNext', { n: num(next - D.points) }) : t('maxLevel')}</div></div></div>
   <div class="g3" style="margin-top:14px;gap:8px">${[[num(sum(D.acts, (a) => a.km), 1), t('totalKm')], [num(sum(D.acts, (a) => a.co2), 1), t('kgCo2')], [num(D.points), t('greenPoints')]].map(([v, l]) => `<div class="glass" style="text-align:center"><b style="font-size:20px">${v}</b><div style="font-size:12px;opacity:.92">${l}</div></div>`).join('')}</div></div>
  <div class="mtl">${Cloud.enabled ? tile('my-page', '', 'user', t('myPage')) : tile('me-sub', 'photos', 'user', t('profilePhotos'))}${tile('coffee', '', 'cup', t('cofTile'), S.coffee && S.coffee.cups ? num(S.coffee.cups) : '')}${tile('me-sub', 'badges', 'star', t('badges'), num(nb) + '/' + num(BADGES.length))}${tile('impact', '', 'gift', t('rewards'))}</div>
  <div class="card" id="setParts" style="padding:4px 18px">
   ${row('acct', 'user', t('accMe'), 'acct', !Cloud.enabled || D.cloud.email ? '' : `<span class="pill c-sun">${t('accNone')}</span>`)}
   ${row('tracking', 'walk', t('setTracking'), 'tracking')}
   ${row('reminders', 'bell', t('setReminders'), 'reminders')}
   ${row('privacy', 'lock', t('setPrivacy'), 'privacy')}
   ${row('general', 'sparkle', t('setGeneral'), 'general')}
   ${row('data', 'inbox', t('yourData'), 'data')}
  </div>
  <div class="card" style="padding:4px 18px">
   ${row('tools', 'wrench', t('toolsT'), 'tools', D.reports.length ? num(D.reports.length) : '')}
   ${row('help', 'help', t('helpT'), 'help')}
  </div>
  ${S.myPage && S.myPage.moderator ? `<div class="card" id="admCard" style="padding:4px 18px">${row('manage', 'shield', t('manT'), 'manage')}</div>` : ''}
  <p class="mut" id="verT" style="text-align:center;margin:0;padding:8px 0">Breath ${VERSION} · ${t('byDecelio')}</p></div>`;
}
function vMePhotos() { const L = D.photos;
  return `${subHead(t('profilePhotos'))}
  ${L.length ? `<button class="phero" data-a="view" data-g="mine" data-i="0" aria-label="${t('photo')}"><img src="${L[0]}" alt="" data-hero="1"><span class="pill">${ic('check', 14)}${t('main')}</span></button>` : `<div class="card row">${Nafi('wave', 72, level())}<div class="grow mut">${t('photoHint')}</div></div>`}
  ${L.length > 1 ? `<div class="mut">${t('phOrder')}</div>` : ''}
  <div class="pgrid2">${L.map((ph, i) => i === 0 ? '' : `<div class="ph2"><button data-a="view" data-g="mine" data-i="${i}" aria-label="${t('photo')} ${num(i + 1)}"><img src="${ph}" alt=""></button><div class="row"><button class="btn sm soft grow" data-a="ph-main" data-v="${i}">${ic('star', 15)}${t('main')}</button><button class="icon" data-a="ph-del" data-v="${i}" aria-label="${t('remove')}">${ic('trash', 17)}</button></div></div>`).join('')}</div>
  <div class="row">${L.length < 9 ? `<button class="btn grow" data-a="ph-add">${ic('camera', 18)}${t('addPhotos')}</button>` : ''}${L.length ? `<button class="btn line c-pink" data-a="ph-del" data-v="0" aria-label="${t('remove')}">${ic('trash', 18)}</button>` : ''}</div>
  <p class="mut" style="margin:0">${t('photoPrivacy')}</p><button class="btn soft" data-a="edit-ob">${t('editAnswers')}</button>`; }
function vMeBadges() {
  return `${subHead(t('badges'), 'badges')}<div class="card"><div class="g3">${BADGES.map(([id, c]) => { const on = !!D.badges[id]; return `<div class="col c-${c}" style="align-items:center;gap:6px;text-align:center;padding:6px 0"><div class="icon" style="width:58px;height:58px;${on ? `background:var(--cd);color:#fff` : 'background:var(--line);color:var(--mut)'}">${ic(on ? 'star' : 'lock', 24)}</div><b style="font-size:13px;${on ? '' : 'color:var(--mut)'}">${t('b_' + id)}</b></div>`; }).join('')}</div></div>`; }
function vMeReports() { const st = { received: 0, forwarded: 1, progress: 2, solved: 3 };
  return `${subHead(t('myReports'), 'report')}${D.reports.length ? `<div class="card col c-sun">${D.reports.slice().reverse().map((r) => `<div class="row">${r.thumb ? `<img src="${r.thumb}" alt="" style="width:60px;height:60px;border-radius:16px;object-fit:cover">` : `<div class="icon">${ic('wrench')}</div>`}<div class="grow col" style="gap:6px"><b>${t('cat_' + r.cat)}</b><div class="steps">${[0, 1, 2, 3].map((i) => `<i class="${i <= st[r.status || 'received'] ? 'on' : ''}"></i>`).join('')}</div><div class="mut">${t('rs_' + (r.status || 'received'))}</div></div></div>`).join('')}${!Cloud.enabled ? `<p class="mut" style="margin:0">${t('reportsLocal')}</p>` : ''}</div>` : `<div class="card mut">${t('noReports')}</div>`}
  <button class="btn" data-a="report">${ic('camera', 18)}${t('reportTitle')}</button>`; }
function vMeData() { return `${subHead(t('yourData'))}<div class="card col"><p style="margin:0">${t('dataHint')}</p><b>${t('bkT')}</b><div class="mut">${t('bkH')}</div><button class="btn soft" data-a="export">${ic('share', 18)}${t('bkSave')}</button><button class="btn soft" data-a="restore">${ic('inbox', 18)}${t('bkOpen')}</button>
  ${delBtn('delete')}</div>
  ${stsRow()}
  <div class="card col"><b>${t('cloud')}</b><div class="mut">${Cloud.enabled ? t('cloudOn') : t('cloudOff')}</div></div>`; }
function vMeVoice() { return `${subHead(t('voiceCommands'))}<div class="card col"><p style="margin:0">${t('voiceIntro')}</p>
  ${['vEx1', 'vEx5', 'voiceEx1', 'vEx3', 'vEx4', 'vEx6', 'vEx7', 'vExR1'].map((k) => `<div class="row"><span class="icon" style="width:36px;height:36px">${ic('mic', 16)}</span><b>“${t(k)}”</b></div>`).join('')}
  <button class="btn" data-a="voice">${ic('mic', 18)}${t('voiceTry')}</button></div>
  <div class="card col"><b>${t('vcCheck')}</b><div class="mut">${t('vcCheckH')}</div><button class="btn soft" data-a="vf-check">${ic('copy', 18)}${t('pd_copy')}</button></div>`; }
function deviceInfo() {
  const ua = navigator.userAgent || '', and = (ua.match(/Android\s+([\d.]+)/) || [])[1] || '?', mdl = (ua.match(/;\s*([^;)]+)\s+Build\//) || [])[1] || '?';
  return `Breath ${VERSION} · ${IOS ? 'iPhone app' : native ? 'Android ' + and + ' · ' + mdl : WEBAPP ? 'iPhone web app' : 'web demo'} · ${D.lang} · ${skinCur() || 'breath'}`;
}
function vSupport() {
  return `${subHead(t('support'))}
  <div class="card col c-pink"><div class="row"><div class="icon" style="background:var(--b3);color:#fff">${ic('mail')}</div><div class="grow"><h3>${t('sayOpinion')}</h3><div class="mut">${t('sayOpinionHint')}</div></div></div>
   <label for="spMsg"><b>${t('yourMessage')}</b></label><textarea id="spMsg" class="txt" rows="5" maxlength="1500" placeholder="${t('msgPh')}">${esc(S.spMsg || '')}</textarea>
   <b>${t('aboutWhat')}</b><div class="row wrap" style="gap:8px">${['idea', 'bug', 'thanks', 'other'].map((k) => `<button class="chip${(S.spKind || 'idea') === k ? ' on' : ''}" data-a="sp-kind" data-v="${k}">${t('sp_' + k)}</button>`).join('')}</div>
   <div class="set"><div class="grow"><b>${t('attachInfo')}</b><div class="mut">${esc(deviceInfo())}</div></div><button class="sw${S.spInfo !== false ? ' on' : ''}" role="switch" aria-checked="${S.spInfo !== false}" aria-label="${t('attachInfo')}" data-a="sp-info"><i></i></button></div>
   <button class="btn" data-a="sp-send">${ic('send', 18)}${t('sendToTeam')}</button>
   <p class="mut" style="margin:0">${t('supportPrivacy')}</p></div>
  <div class="card col c-sun"><div class="row"><div class="icon">${ic('bug')}</div><div class="grow"><b>${t('foundBug')}</b><div class="mut">${t('foundBugHint')}</div></div></div>
   <button class="btn soft" data-a="sp-logs">${t('copyDiag')}</button></div>
  <div class="card col"><b>${t('contactUs')}</b><a class="btn soft" href="mailto:contact@decelio.com">contact@decelio.com</a></div>`;
}
// "How Breath works": the philosophy and the person's role, in eight short parts with Tiny Tree's moods
// The guide belongs to the version: config.guide must be raised with every release (static test), together with gNew and the sections that changed.
const GUIDE = [['g1', 'globe', 'stop'], ['g2', 'leaf', 'done'], ['gSoil', 'drop', 'done'], ['g3', 'play', 'stop'], ['gPlan', 'route', 'stop'], ['gCar', 'car', 'bike'], ['gTen', 'walk', 'bike'], ['gHist', 'cal', 'done'], ['gHealth', 'pulse', 'done'], ['gWeek', 'sparkle', 'stop'], ['g4', 'shield', 'heart'], ['g5', 'users', 'heart'], ['gGroup', 'trophy', 'bike'], ['gRing', 'bell', 'air'], ['gAcc', 'mail', 'heart'], ['gSkin', 'sparkle', 'done'], ['g6', 'cup', 'done'], ['g7', 'hand', 'bike'], ['g8', 'plus', 'heart']];
const GUIDE_GO = { gCar: ['info', 'trips', 'moreInfo'], gTen: ['ten', '', 'tenT'], gSoil: ['life', '', 'lifeB'], g4: ['wk-guard', '', 'tog_guard'], gHealth: ['wk-body', '', 'health'], gWeek: ['me-sub', 'general', 'setGeneral'], gPlan: ['plan-open', 'walk', 'planTo'], gHist: ['nav', 'insights', 'scrHistory'], gGroup: ['rk-open', 'groups', 'rkT'], gRing: ['me-sub', 'reminders', 'setReminders'], gAcc: ['acct', '', 'accT'], g6: ['coffee', '', 'cofOpen'], g8: ['invite', '', 'inviteTitle'] };
function vGuide() { D.guideSeen = true; save(); const o = S.gOpen;
  return `${subHead(t('guide')).replace('<h2', '<h2 data-egg="20"')}
  <div class="card col c-green" style="align-items:center;text-align:center;gap:8px">${Nafi('wave', 110, level(), true)}<h2 style="font-size:23px">${t('imp2T')}</h2><p style="margin:0;line-height:1.7">${t('g_intro')}</p></div>
  <div class="card col c-sun" style="gap:8px"><h3>${ic('sparkle', 20)} ${tf('gNewT', { v: window.BREATH_CONFIG.guide })}</h3><ul class="gnew">${t('gNew').split('|').map((x) => `<li>${x}</li>`).join('')}</ul></div>
  <div class="card" style="padding:4px 16px">${GUIDE.map(([k, i, art]) => `<div class="gi"><button data-a="g-tog" data-v="${k}" aria-expanded="${o === k}"><span class="icon" style="width:40px;height:40px">${ic(i, 20)}</span><b class="grow">${t(k + 'T').replace(/^[۰-۹\d]+ · /, '')}</b><span style="display:inline-flex;${o === k ? 'transform:scaleY(-1)' : ''}">${ic('down', 18)}</span></button>${o === k ? `<div class="col" style="gap:10px;padding:0 0 16px"><div class="ipic" aria-hidden="true">${Scene.art(art)}</div><p style="margin:0;line-height:1.75">${t(k + 'P')}</p>${GUIDE_GO[k] ? `<button class="btn soft" data-a="${GUIDE_GO[k][0]}" data-v="${GUIDE_GO[k][1]}">${t(GUIDE_GO[k][2])}</button>` : ''}</div>` : ''}</div>`).join('')}</div>
  <p class="mut" style="margin:0;text-align:center">${t('gMore')}</p><a class="btn soft" href="${WEB()}">🌿 ${t('moreOnWeb')}</a>`;
}
function vAbout() {
  const yr = new Date().getFullYear();
  return `${subHead(t('about'))}
  <div class="card col" style="align-items:center;text-align:center"><img src="breath-logo.webp" alt="Breath" width="170" height="170" data-egg="22" style="border-radius:24px">
   <h2 style="font-size:26px">${t('appName')}</h2><div class="mut">${t('tagShort')}</div><span class="pill c-green">${t('version')} ${VERSION}</span></div>
  <div class="card col"><b>${t('madeBy')}</b><p class="mut" style="margin:0">${t('aboutText')}</p>
   <a class="btn" href="${WEB()}">🌿 ${t('moreOnWeb')}</a><a class="btn soft" href="https://decelio.com/?lang=${D.lang || 'en'}">decelio.com</a></div>
  <div class="card col"><b>${t('copyright')}</b><p class="mut" style="margin:0">© ${yr} Decelio. ${t('rightsReserved')}</p>
   <p class="mut" style="margin:0">${t('trademarkNote')}</p></div>
  <div class="card col"><b>${t('openSource')}</b><p class="mut" style="margin:0">${t('osText')}</p>
   <div class="mut">• MapLibre GL JS (BSD-3-Clause)<br>• OpenFreeMap, © OpenMapTiles<br>• OpenStreetMap ${t('mapData')} (ODbL)<br>• Capacitor (MIT)<br>• QR Code Generator, Kazuhiko Arase (MIT)<br>• Nunito, Vazirmatn (SIL OFL 1.1)</div></div>
  <div class="card col"><b>${t('privacyTitle')}</b><p class="mut" style="margin:0">${t('privacyShort')}</p>
   <a class="btn soft" href="https://decelio.com/privacy.html">${t('readPrivacy')}</a><a class="btn soft" href="${termsUrl()}">${t('tmRead')}</a></div>`;
}
// Where do my steps come from, how often were they read, how long did Android let Breath sleep? The same page in two copies of the app (Dual) shows at once why they differ.
async function loadStepDiag() { if (Steps && Steps.getDaily) { try { S.stepDiag = await Steps.getDaily(); } catch (e) { S.stepDiag = {}; } } else S.stepDiag = {}; S.stepHc = await healthDays(29); await loadDet(); if (S.meSub === 'steps') render(true); }
// What Android told Breath about walks and rides: the last two days as they came, also what could not be used (1.0.46: a ride was missing and nobody could see why).
async function loadDet() { if (!AutoDet) { S.det = null; return; } try { const [st, ev] = await Promise.all([AutoDet.state().catch(() => ({})), AutoDet.getEvents()]); S.det = { st, ev: ev.events || [] }; if (st.always !== undefined) S.gpsOk = !!st.always; } catch (e) { S.det = null; } }
const detPieces = () => { const X = S.det; if (!X) return null; const from = Date.now() - 2 * 864e5, P = autoPieces(X.ev, from); return { L: P.L.filter((g) => g.en - g.st >= 5 * 60e3), open: Object.entries(P.open).map(([k, o]) => ({ k, st: o.t })), lost: P.lost }; };
const detTaken = (g) => D.acts.find((a) => a.ts < g.en && (a.end || a.ts + a.secs * 1000) > g.st);
// Android refused to begin a recording with the app closed, and battery saving still holds Breath back
const detBatt = (st) => st.free === false && D.settings.autoGps && /ForegroundService/.test(st.refused || '') && Date.now() - parseInt(st.refused, 10) < 7 * 864e5;
function vDet() { const P = detPieces(); if (!P) return ''; const st = S.det.st || {}, ti = (x) => new Date(x).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' }), hm = (x) => hhmm(new Date(x)), on = D.settings.auto && st.enabled !== false && st.askOk !== false;
  const row = (i, a, b, r) => `<div class="row" style="padding:11px 0;border-bottom:1.5px solid var(--line);gap:12px"><div class="icon" style="width:38px;height:38px;flex:none">${ic(i, 18)}</div><div class="grow"><b>${a}</b><div class="mut" style="font-size:13px">${b}</div></div>${r || ''}</div>`;
  const L = P.L.slice().reverse().map((g) => { const car = g.k === 'vehicle', a = detTaken(g), n = num(Math.round((g.en - g.st) / 60e3)) + ' ' + t('uMin'); return row(car ? 'tram' : KINDS[g.k].ic, t(car ? 'detCar' : g.k), `${ti(g.st)} – ${hm(g.en)} · ${n}`, a ? `<span class="pill c-green">${t('detIn')}</span>` : car ? `<button class="btn sm soft" data-a="det-bike" data-v="${g.st}">${t('detWasBike')}</button>` : `<button class="btn sm" data-a="det-add" data-v="${g.st}">${t('detAdd')}</button>`); })
    .concat(P.open.map((o) => row(o.k === 'vehicle' ? 'tram' : KINDS[o.k].ic, t(o.k === 'vehicle' ? 'detCar' : o.k), tf('detOpen', { t: ti(o.st) }))), P.lost.map((o) => row(o.k === 'vehicle' ? 'tram' : KINDS[o.k].ic, t(o.k === 'vehicle' ? 'detCar' : o.k), tf('detLost', { t: ti(o.t) }))));
  return `<div class="card col" id="detCard" style="gap:0;padding:14px 16px"><b>${t('detT')}</b><p class="mut" style="margin:4px 0 6px;line-height:1.7">${t(on ? 'detOn' : D.settings.auto ? 'detBad' : 'detOff')}</p>${on ? '' : `<button class="btn sm" data-a="det-on">${t('detTry')}</button>`}${on && st.always !== undefined && !(D.settings.autoGps && st.always) ? `<div class="tint col" id="detMap" style="gap:8px;margin:4px 0 6px"><span style="line-height:1.7">${t(D.settings.autoGps ? 'detNoLoc' : 'detNoGps')}</span><button class="btn sm" data-a="autogps">${t('detGpsOn')}</button></div>` : ''}${detBatt(st) ? `<div class="tint col" id="detBatt" style="gap:8px;margin:4px 0 6px"><span style="line-height:1.7">${t('detBattP')}</span><button class="btn sm" data-a="gps-fix" data-v="battery">${t('ghAllow')}</button></div>` : ''}${L.join('') || `<div class="mut" style="padding:10px 0;line-height:1.7">${t('detNone')}</div>`}</div>`; }
function detReport() { const X = S.det; if (!X) return []; const iso = (v) => (v ? new Date(v).toISOString().slice(5, 16) : '-'), s = X.st || {}; return [`detection: ${s.enabled ? 'on' : 'off'} | asked ${iso(s.askAt)} ${s.askOk ? 'ok' : 'FAILED ' + (s.askErr || '')} | app updated ${iso(s.updated)} | refused ${s.refused || '-'} | seen ${iso(D.autoSeen)}`, `routes: ${s.gps ? 'on' : 'off'} | location ${s.always ? 'all the time' : s.fine ? 'only while open' : 'none'} | profile ${s.user == null ? '-' : s.user} | standby ${s.bucket == null ? '-' : s.bucket} | broken off by Android and saved ${s.rescued || 0} (${iso(s.rescuedAt)}) | begun by steps ${s.stepGo ? s.stepGo.split(',').slice(-5).map((x) => iso(+x)).join(', ') : '-'}`, `walks out of steps: minutes ${(S.stepSrc || {}).mins ?? '-'} | marks ${(S.stepSrc || {}).marks ?? '-'} | recorder ${(S.stepSrc || {}).state || '-'} | looked until ${iso(D.stepSeen)} | saved ${D.acts.filter((a) => a.sw).length}`].concat(X.ev.filter((e) => e.t > Date.now() - 2 * 864e5).slice(-60).map((e) => `${iso(e.t)} ${e.k} ${e.e ? 'start' : 'end'}`)); }
const stepRows = (days = 8) => { const X = S.stepDiag || {}, N = X.days || {}, H = S.stepHc || null, G = X.seen || {}; return [...Array(days)].map((_, i) => { const k = daysAgo(i), g = G[k] || {}; return { k, own: Math.round(N[k] || 0), hc: H ? Math.round(H[k] || 0) : null, shown: i ? D.stepHist[k] || 0 : stepsToday(), n: g.n || 0, gap: g.g || 0 }; }); };
function stepReport() { const X = S.stepDiag || {}, iso = (v) => (v ? new Date(v).toISOString().slice(0, 16) : '-'); return ['Breath ' + VERSION + ' step check', 'installed ' + iso(X.first) + ' | last step ' + iso(X.last) + ' | counter ' + Math.round(X.raw || 0) + ' | restarts ' + X.boot + ' | refused ' + (X.rejected || 0), 'battery free: ' + (X.free ? 'yes' : 'no') + ' | Health Connect: ' + (D.settings.health ? 'on' : 'off') + ' | auto: ' + (D.settings.auto ? 'on' : 'off') + ' gps ' + (D.settings.autoGps ? 'on' : 'off')].concat(stepRows(30).map((r) => `${r.k}: shown ${r.shown} | own ${r.own} | HC ${r.hc == null ? '-' : r.hc}${Object.entries((S.hcBy || {})[r.k] || {}).map(([id, v]) => ` ${id.split('.').pop()}=${Math.round(v)}`).join('')} | readings ${r.n} | longest sleep ${r.gap} min | activities ${onDay(r.k).map((a) => `${hhmm(new Date(a.ts))} ${a.kind} ${a.km.toFixed(1)} km ${Math.round(a.secs / 60)} min${a.est ? ' est' : a.auto ? ' auto' : ''}${a.gps ? ' gps' : ''}${a.sw ? ' steps' : ''}`).join(', ') || 0}`)).concat(detReport()).join('\n'); }
function vStepCheck() { const X = S.stepDiag; if (!X) return `${subHead(t('stT'), 'stepcheck')}<div class="skel" style="height:120px"></div>`; const R2 = stepRows(), sl = R2.some((r) => r.gap > 180), dn = (k) => new Date(k + 'T12:00').toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric', month: 'short' });
  return `${subHead(t('stT'), 'stepcheck')}${vDet()}<div class="card col" style="gap:0;padding:6px 16px">${R2.map((r) => `<div class="row" style="padding:11px 0;border-bottom:1.5px solid var(--line);gap:10px"><b style="width:86px;flex:none">${dn(r.k)}</b><div class="grow"><b>${num(r.shown)} ${t('steps')}</b><div class="mut" style="font-size:13px">${r.n ? tf('stRow', { n: num(r.n), g: r.gap >= 90 ? tf('hlHours', { n: num(Math.round(r.gap / 60)) }) : num(r.gap) + ' ' + t('uMin') }) : t('stNone')}${r.hc != null ? ' · HC ' + num(r.hc) : ''}</div></div>${r.gap > 180 ? `<span class="pill c-sun">${t('stSlept')}</span>` : ''}</div>`).join('')}</div>
  ${sl && !X.free && native ? `<div class="card col c-sun"><b>${t('stSleepT')}</b><p style="margin:0;line-height:1.7">${t('stSleepH')}</p><button class="btn" data-a="open-app-settings">${t('openSettings')}</button></div>` : ''}<div class="card col c-sky"><b>${t('stTwoT')}</b><p style="margin:0;line-height:1.7">${t('stTwoH')}</p><button class="btn soft" data-a="steps-copy">${ic('copy', 18)}${t('stCopy')}</button></div>`; }
const pickRow = (label, act, L, v, hint) => `<div class="set"><div class="grow"><b>${t(label)}</b>${hint ? `<div class="mut">${t(hint)}</div>` : ''}</div><select class="txt" data-a="${act}" style="width:auto;max-width:52%;min-height:46px" aria-label="${t(label)}">${L.map(([k, n]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
// how much may ring: one choice for everything, and a plain sentence that says what it means today
const nLevel = () => D.settings.nlvl || 'normal';
function nCount() { const SE = D.settings; let n = SE.remind ? 1 : 0; if (SE.water) for (let h = SE.wakeH + 1, i = 0; h < SE.sleepH && i < 8; h += SE.waterEvery || 3, i++) n++; return n; }
function vNotifLevel() { const SE = D.settings, v = nLevel();
  return `<div class="col" style="padding:14px 0;gap:10px;border-bottom:1.5px solid var(--line)"><b>${t('nlT')}</b><div class="seg" role="radiogroup" aria-label="${t('nlT')}">${['calm', 'normal', 'all'].map((k) => `<button role="radio" aria-checked="${v === k}" class="${v === k ? 'on' : ''}" data-a="nlvl" data-v="${k}">${t('nl_' + k)}</button>`).join('')}</div><p style="margin:0;line-height:1.7">${t('nlH_' + v)}</p>
   <div class="tint" style="line-height:1.7">${ic('bell', 16)} ${SE.moveOn ? tf('nlSumMove', { n: num(nCount()), m: num(SE.moveMins) }) : tf(nCount() ? 'nlSum' : 'nlSum0', { n: num(nCount()) })} ${tf('nlQuiet', { a: hhmm(new Date(2024, 0, 1, SE.sleepH)), b: hhmm(new Date(2024, 0, 1, SE.wakeH)) })}</div></div>`; }
// the server keeps to it too: reactions of others, quiet hours
async function syncNotify() { const SE = D.settings, j = { lvl: nLevel(), from: SE.sleepH, to: SE.wakeH, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }, k = JSON.stringify(j); if (!Cloud.enabled || !D.cloud.uid || D.cloud.nset === k) return; try { await Cloud.setNotify(j); D.cloud.nset = k; save(); } catch (e) {} }

// 1.0.62 (his question of 2027-01-01: "why is there a Setting inside Setting?"): the row "Settings" on the page Settings is gone, its four parts stand there themselves
const SET_PARTS = { general: ['setGeneral', () => ib('general')], tracking: ['setTracking', () => ib('tracking')], reminders: ['setReminders', () => ib('reminders')], privacy: ['setPrivacy', () => ib('privacy')] };
function vSettings(part) {
  const SE = D.settings, sw = (a, on, label, hint) => `<div class="set"><div class="grow"><b>${label}</b>${hint ? `<div class="mut">${hint}</div>` : ''}</div><button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-a="${a}"><i></i></button></div>`;
  const P = {
   general: () => `${WEBAPP ? `<div class="card col c-sky" style="gap:6px"><b>${t('webT')}</b><div class="mut">${t('webH')}</div></div>` : ''}<div class="card" style="padding:4px 18px">
   <div class="set"><b class="grow">${t('language')}</b><select class="txt" data-a="lang-sel" style="width:auto;min-height:46px" aria-label="${t('language')}">${LANGS.map(([c, n]) => `<option value="${c}" ${D.lang === c ? 'selected' : ''}>${c.toUpperCase()} · ${n}</option>`).join('')}</select></div>
   ${D.lang === 'fa' ? pickRow('calT', 'cal-set', [['jalali', t('calJ')], ['greg', t('calG')]], jalali() ? 'jalali' : 'greg') : ''}
   <div class="col" style="padding:4px 0 14px;gap:8px;border-bottom:1.5px solid var(--line)"><button class="set" data-a="me-sub" data-v="themes" style="width:100%;text-align:start;color:inherit;border:0"><div class="grow"><b>${t('skT')}</b><div class="mut">${t('skRow')}</div></div><b style="color:var(--green-d)">${t('skAll')}</b>${ic('chev', 18)}</button>${lookRow()}</div>
   <div class="set"><div class="grow"><b>${t('playful')}</b><div class="mut">${t('playfulHint')}</div></div>${playful() ? Nafi('cheer', 46, level(), true) : ''}<button class="sw${playful() ? ' on' : ''}" role="switch" aria-checked="${playful()}" aria-label="${t('playful')}" data-a="playful"><i></i></button></div>
   ${sw('tree', !SE.ttOff, t('ttSetting'), t('ttSettingHint'))}
   ${sw('wkcard', !SE.wkOff, t('wcSet'), t('wcSetH'))}
  </div>`,
   tracking: () => `<div class="card" style="padding:4px 18px">
   ${pickRow('qGoal', 'goal-sel', [...new Set([3000, 4000, 5000, 6000, 7000, 8000, 10000, 12000, 15000, D.profile.goalSteps])].sort((a, b) => a - b).map((v) => [v, num(v)]), D.profile.goalSteps)}
   <div class="set" style="flex-direction:column;align-items:stretch;gap:8px"><div class="row"><div class="grow"><b>${t('soilMinT')}</b><div class="mut">${t('soilMinH')}</div></div>${ib('soil')}</div><select class="txt" data-a="soil-min" style="min-height:44px" aria-label="${t('soilMinT')}">${[300, 500, 1000, 2000, 3000].map((n) => `<option value="${n}" ${soilMin() === n ? 'selected' : ''}>${tf('soilMinN', { n: num(n) })}</option>`).join('')}</select></div>
   ${IOS ? '' : sw('auto', SE.auto, t('autoDetect'), native ? (S.autoOn ? t('autoOnHint') : t('autoHint')) : t('webPerms'))}
   ${SE.auto ? sw('autosave', SE.autoSave, t('autoSave'), t('autoSaveHint')) : ''}
   ${SE.auto && native && !IOS ? sw('autogps', !!SE.autoGps, t('autoGps'), SE.autoGps && S.gpsOk === false ? t('autoGpsNeed') : t('autoGpsHint')) : ''}
   ${sw('autopause', SE.autopause, t('autopause'), t('autopauseHint'))}
   ${sw('voiceupd', SE.voiceUpdates, t('voiceUpdates'), t('voiceUpdatesHint'))}
   ${sw('fusion', SE.fusion, t('fusion'), t('fusionHint'))}
   ${sw('saver', SE.saver, t('saver'), t('saverHint'))}
   ${native ? `<button class="btn soft" data-a="gps-page" style="width:100%;margin:10px 0">${ic('aim', 18)}${t('gpsPage')}</button><button class="btn soft" data-a="steps-page" style="width:100%;margin:0 0 10px">${ic('walk', 18)}${t('stT')}</button>` : ''}
   ${native ? `<div class="set"><div class="grow"><b>${t('permSteps')}</b><div class="mut">${t('steps_' + S.stepsState)}</div></div>${S.stepsState !== 'on' ? `<button class="btn sm soft" data-a="perm-steps">${t('turnOn')}</button>` : ''}</div>` : ''}
   ${IOS ? '' : `<div class="set"><div class="grow"><b>Health Connect</b><div class="mut">${D.settings.health ? t('hcOn') : t('hcOptional')}</div><button class="btn sm soft" data-a="hc-help" style="margin-top:6px">${t('hcHow')}</button></div>${D.settings.health ? `<span class="pill c-green">${ic('check', 16)}</span>` : `<button class="btn sm soft" data-a="hc">${t('connect')}</button>`}</div>`}</div>`,
   reminders: () => `<div class="card" style="padding:4px 18px">
   ${sw('notif', SE.notif, t('allNotif'), t('allNotifHint'))}
   ${SE.notif ? vNotifLevel() : ''}
   <div class="set" style="flex-direction:column;align-items:stretch;gap:8px"><div><b>${t('restT')}</b><div class="mut">${resting() ? tf('restUntil', { d: new Date(resting()[1] + 'T12:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }) }) : t('restH')}</div></div><select class="txt" data-a="rest-set" style="min-height:44px" aria-label="${t('restT')}"><option value="0">${t('restNo')}</option>${resting() ? `<option value="" selected>${t('restOn')}</option>` : ''}${[1, 3, 7, 14].map((n) => `<option value="${n}">${tf('restDays', { n: num(n) })}</option>`).join('')}</select></div>
   ${SE.notif ? `${sw('autonotify', SE.autoNotify, t('autoNotify'), t('autoNotifyHint'))}` : ''}
   ${SE.notif ? sw('remind', SE.remind, t('remind'), t('remindHint')) : ''}
   ${SE.notif && SE.remind ? `<div class="set"><b class="grow">${t('remindAt')}</b><select class="txt" data-a="remind-at" style="width:auto;min-height:44px">${['07:30', '12:30', '17:00', '18:00', '19:30', '21:00'].map((x) => `<option ${SE.remindAt === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>` : ''}
   ${SE.notif ? `<div class="tint col" id="hlCard" style="gap:6px;margin:8px 0"><b>${ic('heart', 18)} ${t('hlTitle')}</b><div class="mut" style="font-size:13px">${t('hlHint')}</div>${vCareMiss()}
     <div class="set"><b class="grow">${t('hlAwake')}</b><select class="txt" data-a="hl-wake" aria-label="${t('hlWake')}" style="width:auto;min-height:44px">${[6, 7, 8, 9, 10].map((h) => `<option value="${h}" ${SE.wakeH === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select>–<select class="txt" data-a="hl-sleep" aria-label="${t('hlSleep')}" style="width:auto;min-height:44px">${[20, 21, 22, 23].map((h) => `<option value="${h}" ${SE.sleepH === h ? 'selected' : ''}>${h}:00</option>`).join('')}</select></div>
     ${sw('move-on', SE.moveOn, t('hlMove'), t('hlMoveHint'))}
     ${SE.moveOn ? `<div class="set"><b class="grow">${t('hlMoveAfter')}</b><select class="txt" data-a="hl-move" style="width:auto;min-height:44px">${[45, 60, 90, 120].map((m) => `<option value="${m}" ${SE.moveMins === m ? 'selected' : ''}>${num(m)} ${t('uMin')}</option>`).join('')}</select></div>` : ''}
     ${sw('water', SE.water, t('water'), t('hlWaterHint'))}
     ${SE.water ? `<div class="set"><b class="grow">${t('hlWaterEvery')}</b><select class="txt" data-a="hl-water" style="width:auto;min-height:44px">${[2, 3, 4].map((h) => `<option value="${h}" ${SE.waterEvery === h ? 'selected' : ''}>${tf('hlHours', { n: num(h) })}</option>`).join('')}</select></div>` : ''}${native && (SE.moveOn || SE.water) ? `<p class="mut" style="margin:0;padding:10px 0">${t('snzHint')}</p>` : ''}</div>` : ''}
   <p class="mut" style="padding:8px 0">${t('notifNote')}</p>${notifOffCard()}${Cloud.enabled ? `<button class="btn soft" data-a="push-check" ${S.pushDiag === 'busy' ? 'disabled' : ''}>${ic('bell', 18)}${t('pushCheck')}</button>${vPushDiag()}` : ''}</div>`,
   privacy: () => `<div class="card" style="padding:4px 18px">
   ${sw('showlb', showLb(), t('showLb'), isYoung() ? t('showLbYoung') : '')}
   ${Cloud.enabled ? sw('searchable', SE.searchable !== false, t('searchable'), t('searchableHint')) : ''}
   ${Cloud.enabled ? sw('vis-photo', profVis().photo === 'friends', t('visPhoto'), t('visPhotoHint')) + sw('vis-stats', profVis().stats === 'friends', t('visStats'), t('visStatsHint')) : ''}
   ${Cloud.enabled ? sw('rr', SE.readReceipts !== false, t('readReceipts'), t('readReceiptsHint')) + sw('mall', SE.mentionAll !== false && !isYoung(), t('atAll'), t(isYoung() ? 'atAllYoung' : 'atAllH')) : ''}
   ${Cloud.enabled && !isYoung() ? `<div class="set" style="flex-direction:column;align-items:stretch;gap:6px"><div><b>${t('phoneT')}</b><div class="mut">${t('phoneHint')}</div></div>
     <div class="row"><input id="phoneIn" class="txt grow" type="tel" dir="ltr" maxlength="24" value="${esc(D.profile.phone || '')}" placeholder="+39 333 123 4567" aria-label="${t('phoneT')}"><button class="btn sm" data-a="phone-save">${t('save')}</button></div></div>
     ${D.profile.phone ? sw('vis-phone', (SE.vis || {}).phone === 'friends', t('visPhone'), '') : ''}` : ''}
   ${sw('ghost', SE.ghost || isYoung(), t('ghost'), isYoung() ? t('ghostYoung') : t('ghostHint'))}
   ${SE.ghost || isYoung() ? `<div class="set"><b class="grow">${t('hideDist')}</b><select class="txt" data-a="hide-m" style="width:auto;min-height:44px" aria-label="${t('hideDist')}">${[200, 400, 800].filter((m) => !isYoung() || m >= 400).map((m) => `<option value="${m}" ${hideM() === m ? 'selected' : ''}>${num(m)} ${t('uM')}</option>`).join('')}</select></div>` : ''}
   <div class="col" style="padding:12px 0;gap:8px"><b>${t('zonesTitle')}</b><div class="mut">${t('zonesHint')}</div>
    ${zones().map((z, i) => `<div class="row"><span class="icon" style="width:36px;height:36px">${ic('pin', 16)}</span><b class="grow">${tf('zoneN', { n: num(i + 1) })} · ${num(z.r || ZONE_R)} ${t('uM')}</b><button class="icon" data-a="zone-rm" data-v="${i}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('trash', 16)}</button></div>`).join('')}
    ${native ? `<button class="btn sm soft" data-a="zone-here">${ic('pin', 16)}${t('zoneHere')}</button>` : ''}</div></div>`
  };
  return subHead(t(SET_PARTS[part][0])).replace('<h2', part === 'general' ? '<h2 data-egg="7"' : '<h2').replace('</h2>', '</h2>' + SET_PARTS[part][1]()) + P[part]();
}
function vImpact() {
  const E = earth(), co2 = sum(D.acts, (a) => a.co2), treeDays = co2 / (21 / 365), km = sum(D.acts, (a) => a.km), i = S.slide || 0, last = 3;
  const tierRow = ([id, v]) => `<div class="tier"><div class="icon" style="background:rgba(255,255,255,.22);color:#fff">${ic(D.points >= v ? 'check' : 'trophy', 20)}</div><div class="grow col" style="gap:6px"><div class="row between"><b>${t('tier_' + id)}</b><span style="font-weight:800">${num(Math.min(D.points, v))}/${num(v)}</span></div><div class="bar"><i style="width:${Math.min(100, D.points / v * 100)}%"></i></div></div></div>`;
  const slides = [
    ['var(--b1)', `<div style="align-self:center" class="glass"><img src="logo.png" alt="" width="110" height="110" style="border-radius:28px;display:block"></div><h1>${t('imp1T')}</h1>${co2 > 0 ? `<div class="bignum">${num(co2, 1)} <span style="font-size:24px">kg CO₂</span></div>` : ''}<p>${co2 > 0 ? tf('imp1Trees', { n: num(Math.max(1, Math.round(treeDays))) }) : t('imp1Start')}</p>`],
    ['var(--b4)', `<div style="align-self:center">${Nafi('calm', 150, level(), true)}</div><h1>${t('imp2T')}</h1><p>${t('imp2P')}</p>${km > 0 ? `<div class="g2"><div class="glass"><div class="bignum" style="font-size:40px">${num(km, 1)}</div><div>${t('km')}</div></div><div class="glass"><div class="bignum" style="font-size:40px">${num(E.days)}</div><div>${t('activeDaysWeek')}</div></div></div>` : ''}`],
    ['var(--b3)', `<div style="align-self:center">${Nafi('cheer', 150, level(), true)}</div><h1>${t('imp3T')}</h1><p>${t('imp3P')}</p><button class="btn" data-a="invite" style="background:var(--card);color:var(--pink-d)">${ic('share', 18)}${t('inviteTitle')}</button>`],
    ['var(--b2)', `<h1>${t('imp4T')}</h1><p>${t('imp4P')}</p>${TIERS.map(tierRow).join('')}<p style="font-size:13px;opacity:.85">${t('imp4Note')}</p>`]
  ];
  return `<div class="scr" style="padding:0;gap:0;background:${slides[i][0]};transition:background .4s">
   <div class="row between" style="padding:16px 18px 0;color:#fff"><div class="dots">${slides.map((_, j) => `<i class="${j === i ? 'on' : ''}" style="${j === i ? 'background:#fff' : 'background:rgba(255,255,255,.4)'}"></i>`).join('')}</div><button class="wpill" data-a="impact-close" style="border:0">${t(S.impactFirst ? 'skip' : 'close')}</button></div>
   <div class="slides" id="slides"><section class="slide" aria-live="polite">${slides[i][1]}</section></div>
   <div style="padding:12px 22px 22px"><button class="btn" data-a="impact-next" style="width:100%;background:#fff;color:#111827">${i < last ? t('next') : S.impactFirst ? t('go') : t('done')}</button></div></div>`;
}
