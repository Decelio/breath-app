// invite links, Guardians, streak shields
// ---------- invite links ----------
// t = 's': "support me" (whoever taps joins my circle as a supporter); t = 'g': "I'll be your Guardian".
function joinLink(kind) { return JOIN_URL + '?c=' + encodeURIComponent(D.cloud.code || '') + '&t=' + kind + '&l=' + D.lang; }
function onLink(url) {
  // a tapped chat notification: breath://open?chat=dm:<id>|g:<id>&name=…
  if (/^breath:\/\/open/.test(String(url))) { let q; try { q = new URL(String(url).replace(/^breath:\/\//, 'https://breath/')).searchParams; } catch (e) { return; }
    const chat = q.get('chat') || '', id = chat.slice(chat.indexOf(':') + 1), name = q.get('name') || '';
    if (!D.profile.onboarded || !/^[0-9a-f-]{36}$/.test(id)) return;
    S.bell = false; go('together'); S.togTab = 'chats';
    if (chat.startsWith('g:')) Chat.open('g', id, name); else openDm(id, name);
    return; }
  let u; try { u = new URL(String(url).replace(/^breath:\/\//, 'https://breath/')); } catch (e) { return; }
  if (u.searchParams.get('t') === 'p') { const h = (u.searchParams.get('h') || '').toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 40); if (h.length < 2 || !D.profile.onboarded || !Cloud.enabled) return;
    go('together'); cloudSync().then(() => h === D.cloud.handle ? [{ user_id: D.cloud.uid, name: D.profile.name, handle: h }] : Cloud.search(h)).then((L) => { const x = (L || []).find((y) => y.handle === h); if (x) openPerson(x.user_id, x.name); else toast(t('searchNone')); }).catch(() => toast(t('cloudErr'))); return; }
  const c = (u.searchParams.get('c') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12), k = u.searchParams.get('t') === 'g' ? 'g' : u.searchParams.get('t') === 'gr' ? 'gr' : 's';
  if (c.length < 4) return;
  S.joinAsk = { c, k, msg: '' }; if (D.profile.onboarded) render(true);
  if (k === 'gr' && Cloud.enabled && D.profile.onboarded) cloudSync().then(() => Cloud.groupByCode(c)).then((g) => { if (S.joinAsk && S.joinAsk.c === c) { S.joinAsk.g = g; if (!g) S.joinAsk.msg = t('linkInvalid'); render(true); } }).catch(() => {});
}
async function acceptJoin() {
  const J = S.joinAsk; if (!J) return;
  if (!Cloud.enabled) { J.msg = t('liveSoon'); render(true); return; }
  J.busy = true; render(true);
  if (J.k === 'gr') return joinGroupCode(J.c);
  try { await cloudSync(); const name = J.k === 'g' ? await Cloud.acceptInviter(J.c) : await Cloud.join(J.c);
    S.joinAsk = null; toast(tf(J.k === 'g' ? 'acceptedGuardian' : 'joined', { n: name })); haptic('success'); confetti(); go('together'); }
  catch (e) { const m = String(e.message); J.busy = false; J.msg = m.includes('own_code') ? t('ownCode') : m.includes('not_found') ? t('linkInvalid') : m.includes('too_many') ? t('tooManyTries') : m.includes('circle_full') ? t('circleFull') : t('cloudErr'); render(true); }
}
function vJoinAsk() { const J = S.joinAsk;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-pink" style="border-radius:32px 32px 0 0;padding:24px">
  <div style="align-self:center">${Nafi('wave', 96, level(), true)}</div>
  <h3>${J.k === 'gr' ? esc(J.g ? tf('joinAskGr', { n: J.g.name }) : t('joinAskGr0')) : t(J.k === 'g' ? 'joinAskG' : 'joinAskS')}</h3><p style="margin:0">${J.k === 'gr' ? (J.g ? esc(tf('nMembers', { n: num(+J.g.members) })) + (J.g.about ? ' · ' + esc(J.g.about) : '') : '') : t(J.k === 'g' ? 'joinAskGHint' : 'joinAskSHint')}</p>
  ${J.msg ? `<div class="tint c-sun" style="font-weight:700">${esc(J.msg)}</div>` : ''}
  <button class="btn" data-a="join-yes" ${J.busy || (J.k === 'gr' && J.msg) ? 'disabled' : ''}>${t(J.k === 'g' ? 'acceptBtn' : 'joinBtn')}</button><button class="btn line" data-a="join-no">${t('notNow')}</button></div></div>`; }

// ---------- group invite links (1.0.13): decelio.com/join.html?c=CODE&t=gr — the code alone works too ----------
const groupLinkUrl = (code) => JOIN_URL + '?c=' + encodeURIComponent(code) + '&t=gr&l=' + D.lang;
const codeFrom = (v) => { const m = String(v || '').match(/[?&]c=([A-Za-z0-9]+)/); return (m ? m[1] : String(v || '')).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
const looksLikeCode = (v) => /[?&]c=/.test(v || '') || /^[A-Za-z0-9]{8}$/.test(String(v || '').trim());
async function lookGroupCode(raw) {
  const c = codeFrom(raw); if (c.length < 6) { toast(t('linkInvalid')); return; }
  try { await cloudSync(); const g = await Cloud.groupByCode(c); if (!g) { toast(t('linkInvalid')); return; }
    if (g.joined) { S.cvNew = false; Chat.open('g', g.id, g.name, { sub: tf('nMembers', { n: num(+g.members) }) }); return; }
    S.cvNew = false; S.joinAsk = { c, k: 'gr', g, msg: '' }; render(true); }
  catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); }
}
async function joinGroupCode(c) {
  const J = S.joinAsk; if (J) { J.busy = true; render(true); }
  try { await cloudSync(); const id = await Cloud.groupJoinCode(c); S.joinAsk = null; haptic('success'); confetti(); await loadGroups();
    go('together'); S.togTab = 'chats'; const g = (S.groups || []).find((x) => x.id === id); Chat.open('g', id, g ? g.name : (J && J.g ? J.g.name : ''), { sub: g ? tf('nMembers', { n: num(+g.members) }) : '' }); }
  catch (e) { const m = String(e.message); if (J) { J.busy = false; J.msg = t(m.includes('young_link') ? 'gYoungLink' : m.includes('not_found') ? 'linkInvalid' : m.includes('too_many') ? 'tooManyTries' : 'cloudErr'); render(true); } else toast(t('cloudErr')); }
}

// ---------- guardians ----------
async function openLink(url) { try { if (Sys && /^https:\/\/(www\.)?decelio\.com\//.test(url)) { await Sys.openWeb({ url }); return true; } if (Launcher) { await Launcher.openUrl({ url }); return true; } window.open(url, '_blank'); return true; } catch (e) { return false; } }
async function sendTo(g, text) {
  const ph = (g.phone || '').replace(/[^\d+]/g, ''); let url = null;
  if (g.via === 'whatsapp' && ph) url = 'https://wa.me/' + ph.replace(/^\+/, '').replace(/^00/, '') + '?text=' + encodeURIComponent(text);
  else if (g.via === 'sms' && ph) url = 'sms:' + ph + '?body=' + encodeURIComponent(text);
  else if (g.via === 'email' && g.email) url = 'mailto:' + g.email + '?subject=' + encodeURIComponent('Breath') + '&body=' + encodeURIComponent(text);
  if (!url || !(await openLink(url))) await shareText(text);
  D.checkins.push(Date.now()); save();
}
function avatarOf(p, cls) { return p && p.photo ? `<img class="av ${cls || ''}" src="${p.photo}" alt="">` : `<div class="av ${cls || ''}" style="background:${['var(--green)', 'var(--pink)', 'var(--purple)', 'var(--sun)', 'var(--sky)'][((p && p.name) || 'x').length % 5]}">${esc(((p && p.name) || '?')[0].toUpperCase())}</div>`; }
function myAvatar(cls) { const ph = D.photos[D.avatar] || D.photos[0]; return ph ? `<img class="av ${cls || ''}" src="${ph}" alt="">` : `<div class="av ${cls || ''}">${esc((D.profile.name || 'B')[0].toUpperCase())}</div>`; }
function compress(file, max, q) { return new Promise((res) => { const img = new Image(); img.onload = () => { const sc = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas');
  c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', q)); };
  img.onerror = () => res(null); img.src = URL.createObjectURL(file); }); }
const multiIn = document.createElement('input'); multiIn.type = 'file'; multiIn.accept = 'image/*'; multiIn.multiple = true; multiIn.hidden = true; document.body.appendChild(multiIn);
const oneIn = document.createElement('input'); oneIn.type = 'file'; oneIn.accept = 'image/*'; oneIn.hidden = true; document.body.appendChild(oneIn);
multiIn.addEventListener('change', async () => { const files = [...(multiIn.files || [])].slice(0, 9 - D.photos.length); multiIn.value = ''; let n = 0;
  for (const f of files) { const full = await compress(f, 2400, 0.92); if (!full) { toast(t('mediaErr')); continue; } const big = await cropAsk(full, 1, null, true); if (!big) continue;
    const d = await scaleTo(big, 560, 0.84); await Pics.put(strKey(d), big); D.photos.push(d); D.gal.push(''); n++; save(); render(true); }
  if (n) { toast(tf('photosAdded', { n: num(n) })); photosChanged(); } });
const scaleTo = (u, z, q) => new Promise((ok) => { const i = new Image(); i.onload = () => { const k = Math.min(1, z / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; i.onerror = () => ok(u); i.src = u; });
oneIn.addEventListener('change', async () => { const f = oneIn.files && oneIn.files[0]; oneIn.value = ''; if (!f || !S.gForm) return; S.gForm.photo = await compress(f, 240, 0.78); render(true); });

// ---------- streak shields & adaptive goal ----------
function updateShields() {
  const y = daysAgo(1), y2 = daysAgo(2);
  if (!restDay(y) && !activeDay(y) && activeDay(y2) && D.shields > 0 && !D.shielded[y]) { D.shielded[y] = 1; D.shields--; S.shieldMsg = true; }
  const sk = streak(); if (sk > 0 && sk % 7 === 0 && D.shieldAt !== today() && activeDay(today())) { D.shieldAt = today(); if (D.shields < 2) { D.shields++; toast(t('shieldEarned')); } }
  save();
}
function goalAdvice() {
  if (!native) return null; const days = [1, 2, 3, 4, 5, 6, 7].map((i) => D.stepHist[daysAgo(i)]).filter((v) => v != null); if (days.length < 5) return null;
  const avg = sum(days, (v) => v) / days.length, wk = daysAgo(0).slice(0, 8) + Math.floor(new Date().getDate() / 7);
  if (D.goalHint === wk) return null; const g = D.profile.goalSteps;
  if (avg < g * 0.5) return { down: true, n: Math.max(2000, Math.round(avg * 1.1 / 500) * 500), wk };
  if (avg > g * 1.25) return { down: false, n: Math.round(avg / 500) * 500, wk };
  return null;
}
