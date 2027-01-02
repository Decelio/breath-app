// moving between screens, drawing the screen, phone pushes, the bell, pull to refresh
// ---------- navigation & render ----------
// Everything that can lie on top, topmost first (the reverse of render()): back closes exactly one of them.
const BACK = [['egg'], ['mailQ'], ['back'], ['sure'], ['gone'], ['gSee'], ['hold'], ['exit'], ['leave'], ['prMsg'], ['prom'], ['prInv'], ['skTry'], ['later'], ['trAsk'], ['ten'], ['daily'], ['life'], ['placeAsk'], ['duel'], ['gpEdit'], ['login', () => A['login-x']()], ['twin'], ['plan', () => planClose()], ['crop', () => cropEnd(null)], ['view'], ['bgAsk'], ['mapBig'], ['info'], ['hd'], ['why'], ['cof'], ['more'], ['up'], ['bell', () => closeBell()], ['tt'], ['shareTxt', () => A['shr-close']()],
  ['cv', () => { const c = S.cv, k = ['view', 'menu', 'info', 'muteAsk', 'micAsk', 'att', 'poll'].find((x) => c[x]); if (k) { c[k] = null; render(true); } else if (c.search != null) { c.search = null; render(true); } else Chat.close(); }],
  ['voice', () => voiceClose()], ['modNote'], ['rep'], ['likers'], ['fList'], ['pageEdit'], ['con'], ['postEdit', () => peLeave()], ['posting', () => postLeave()], ['post', () => A['post-close']()], ['gp', () => A['gp-x']()], ['avZoom'], ['personMore'], ['person', () => A['ppl-close']()], ['group', () => { S.group = null; chatPoll(false); render(true); }],
  ['remFor'], ['chBoard'], ['chNew'], ['chSee'], ['race'], ['mon'], ['joinAsk'], ['hcHelp'], ['pick'], ['share', () => { if (S.share.tool) { S.share.tool = ''; render(true); shSnap(S.share.tpl); } else A['sh-close'](); }], ['cheerFor'], ['report'], ['breathe', () => A['breathe-close']()], ['detail', () => A['detail-close']()], ['day'], ['voiceText'], ['cheerPick'], ['gForm'], ['cvNew'], ['gNew'], ['hSel']];
function goBack() {
  if (termsAsk()) { termsNo(); return 'closed'; }
  if (window.Mention && Mention.open()) { Mention.hide(); return 'closed'; }
  const b = BACK.find(([k]) => S[k]); if (b) { if (b[1]) b[1](); else { S[b[0]] = null; render(true); } return 'closed'; }
  if (S.screen === 'track') { trkClose(); return 'track'; }
  if (S.screen === 'ob') { if (S.ob > 0) { S.ob--; render(); } return 'ob'; }
  if (S.screen === 'me' && S.meSub) { A['me-back'](); return 'sub'; }
  if (S.screen === 'together' && S.meBack && S.togTab === 'feed') { const p = S.meBack; S.meBack = null; S.togTab = p.tg; go(p.s, true); if (p.m) { S.meSub = p.m; render(); } return 'prev'; }   // my page opened from Settings: back to Settings
  if (S.screen === 'together' && S.togTab !== 'guard') { A['tog-tab']({ dataset: { v: socUp() } }); return 'tab'; }
  if (S.screen === 'insights' && S.insTab !== 'history') { S.insTab = 'history'; render(); return 'tab'; }
  const p = NAV.pop(); if (p) { S.togTab = p.tg; S.insTab = p.it; go(p.s, true); if (p.m) { S.meSub = p.m; render(); } return 'prev'; }
  if (S.screen !== 'home') { go('home', true); return 'home'; }
  S.exit = 1; render(true); return 'ask';   // his wish of 2026-12-26: never out of the app without a question
}
// The browser's own back button and the swipe back (1.0.63; he tried the web version on 2027-01-02: back left the app, whatever was open). The browser only knows pages, so every level the person opens becomes
// one: back then closes that level. Only after a tap, because Chrome skips entries that were made without one. On the first page with nothing open, back leaves, after a word.
const webDepth = () => (termsAsk() ? 1 : 0) + BACK.filter(([k]) => S[k]).length + (S.screen === 'ob' ? S.ob || 0 : 0) + (S.screen === 'track' ? 1 : 0) + (S.meSub ? ME_UP[S.meSub] ? 2 : 1 : 0) + (S.screen === 'together' && S.togTab !== 'guard' ? 1 : 0) + (S.screen === 'insights' && S.insTab !== 'history' ? 1 : 0) + (S.screen !== 'home' && S.screen !== 'ob' ? Math.max(1, NAV.length) : 0);
let webAt = WEBAPP && history.state ? +history.state.n || 0 : 0;
function webTrail() { while (webDepth() > webAt) history.pushState({ n: ++webAt }, ''); }
function webBack(e) { const n = e.state ? +e.state.n || 0 : 0, was = webAt; webAt = n; if (n >= was) return; if (webDepth() > 0) { goBack(); return; } if (n > 0) history.go(-n); else toast(t('backOnce')); }
if (WEBAPP) { addEventListener('click', () => setTimeout(webTrail, 80)); addEventListener('popstate', webBack); }
const NAV = [];   // where the person came from: the phone's back button returns there
function go(screen, back) { if (!back && D.profile.onboarded && screen !== S.screen && ['home', 'insights', 'together', 'me'].includes(S.screen)) { NAV.push({ s: S.screen, m: S.meSub, tg: S.togTab, it: S.insTab }); if (NAV.length > 20) NAV.shift(); } if (screen === 'home') NAV.length = 0; if (window.Tree && D.profile.onboarded && screen !== 'together') setTimeout(() => Tree.greet(screen), 900); if (S.screen === 'track' && screen !== 'track') killMap(); if (screen !== 'me') S.meSub = null; S.screen = screen; S.confirmDel = false; render(); const s = app.querySelector('.scr'); if (s) s.scrollTop = 0; onEnter(screen); }
async function onEnter(screen) {
  if (screen === 'together' && Cloud.enabled) { loadFeed(); Chat.loadChats(); checkServer(); loadCoffee(); loadPeople(); loadGroups(); loadChallenges(); try { S.circle = await Cloud.circle(); S.cheersIn = await Cloud.cheers(); S.week = await Cloud.week().catch(() => S.week); S.offers = await Cloud.offers().catch(() => S.offers); } catch (e) { S.circle = S.circle || []; } if (S.screen === 'together') render(true); }
  if (screen === 'me' && Cloud.enabled) { const sig = () => (S.myPage ? [S.myPage.moderator, S.myPage.public].join() : ''), was = sig(); loadMyPage().then(() => { if (sig() !== was && S.screen === 'me' && !S.meSub) render(true); }); }   // the moderator's rows hang on it
  if (screen === 'home' || screen === 'together') loadProm(); if (screen === 'home') loadNews();
  if (screen === 'insights' && Cloud.enabled && S.insTab === 'ranks') loadRk();
}
// ---------- phone pushes (Firebase Cloud Messaging) ----------
// The phone's token goes to Supabase (push_register); the server's "push" function sends to it when the bell gets something new.
const Push = plug('PushNotifications'); let Sys = plug('BreathSystem');   // let: the tests put a phone in its place
const openSettings = (what) => Sys ? Sys.openSettings({ what }).catch(() => toast(t('pd_permHint'))) : toast(t('pd_permHint'));
// shown in the bell and in Settings when Android blocks Breath's notifications
const notifOffCard = () => S.pushPerm === 'denied' ? `<div class="tint c-sun col" style="gap:8px" role="status"><b>${ic('bell', 18)} ${t('notifOffT')}</b><div class="mut">${t('notifOffHint')}</div><button class="btn sm" data-a="open-notif-settings">${t('openSettings')}</button></div>` : '';
// "Check phone notifications": every link of the chain, with a plain verdict for each, plus a report to copy
function vPushDiag() { const P = S.pushDiag; if (!P || P === 'busy') return P === 'busy' ? `<div class="mut">${t('loading')}</div>` : '';
  const row = (ok, label, hint) => `<div class="row" style="gap:10px;align-items:flex-start;padding:4px 0"><b style="color:${ok ? '#15803D' : '#D93025'};width:20px">${ok ? '✓' : '✗'}</b><div class="grow"><b>${label}</b>${!ok && hint ? `<div class="mut">${hint}</div>` : ''}</div></div>`;
  const s = P.server || {}, last = (s.function_answers || [])[0], lg = (s.my_log || [])[0];
  return `<div class="tint col" style="gap:2px;margin-top:8px">
   ${row(P.native, t('pd_native'), t('pd_nativeHint'))}${row(P.perm === 'granted', t('pd_perm'), t('pd_permHint'))}${row(!!P.token, t('pd_token'), t('pd_tokenHint'))}
   ${row(+s.my_phones > 0, t('pd_phone'), t('pd_phoneHint'))}${row(!!s.pg_net, 'pg_net', t('pd_pgnetHint'))}${row(!!s.configured && !!s.url_ok && !!s.secret_set, t('pd_config'), t('pd_configHint'))}
   ${row(!!last && last.status_code === 200 && !/"sent":0/.test(last.answer || ''), t('pd_fn'), last ? esc((last.status_code || '') + ' ' + (last.answer || '') + (last.timed_out ? ' (timeout)' : '')) : t('pd_fnHint'))}
   ${row(!!P.arrived, t('pd_arrivedRow'), t('pd_arrivedHint'))}
   ${lg ? `<div class="mut" style="font-size:12px">${esc(lg.info)}</div>` : ''}
   <button class="btn sm soft" data-a="push-copy" style="margin-top:6px">${ic('copy', 16)}${t('pd_copy')}</button></div>`; }
async function pushCheck() {
  S.pushDiag = 'busy'; render(true);
  const P = { native: !!Push, perm: 'n/a', token: !!D.cloud.pushTok, at: new Date().toISOString(), app: (window.BREATH_CONFIG || {}).version };
  if (Push) { try { P.perm = (await Push.checkPermissions()).receive; } catch (e) { P.perm = 'error'; }
    if (P.perm !== 'denied') { await setupPush(true); await new Promise((r) => setTimeout(r, 2500)); P.perm = (await Push.checkPermissions().catch(() => ({}))).receive || P.perm; P.token = !!D.cloud.pushTok; } }
  const t0 = Date.now();
  try { P.server = await Cloud.pushTest(); await new Promise((r) => setTimeout(r, 5000)); P.server = await Cloud.pushStatus(); } catch (e) { P.server = { error: String(e.message) }; }
  P.arrived = !!(S.pushArrived && S.pushArrived >= t0);
  S.pushDiag = P; render(true);
}
async function setupPush(ask) {
  if (!Push || !Cloud.enabled || !D.profile.onboarded || !D.settings.notif || Cloud.needsNew()) return false;
  try {
    let p = await Push.checkPermissions();
    if (p.receive !== 'granted' && p.receive !== 'denied') { if (!ask) return false; p = await Push.requestPermissions(); }
    S.pushPerm = p.receive; S.pushOk = p.receive === 'granted'; if (!S.pushOk) return false;
    await Push.createChannel({ id: 'social', name: t('pushChannel'), description: t('pushChannelHint'), importance: 4, visibility: 0, vibration: true, lights: true }).catch(() => {});
    await Push.register(); return true;
  } catch (e) { return false; }
}
if (Push) {
  Push.addListener('registration', (tk) => { if (tk && tk.value) { D.cloud.pushTok = tk.value; save(); Cloud.pushRegister(tk.value).catch(() => {}); } });
  Push.addListener('registrationError', () => { S.pushOk = false; });
  // a push while Breath is open: no system banner, the bell and a toast show it
  Push.addListener('pushNotificationReceived', (n) => { const d = (n && n.data) || {};
    if (d.type === 'test') { S.pushArrived = Date.now(); if (S.pushDiag && typeof S.pushDiag === 'object') S.pushDiag.arrived = true; toast(t('pd_arrived')); haptic('success'); render(true); return; }
    if (d.type === 'group_msg' || d.type === 'dm') { if (S.cv) Chat.pull(); else toast(n.title ? n.title + ': ' + (n.body || '') : t('n_dm').replace('{name}', d.actor || '')); if (S.screen === 'together') Chat.loadChats(); }
    const u = unreadN(); loadNotifs().then(() => { if (unreadN() !== u) render(true); }); });
  // tapping a push opens the right place (chat, request, post, group, challenge)
  Push.addListener('pushNotificationActionPerformed', (a) => { const d = (a && a.notification && a.notification.data) || {};
    if (!d.type || !D.profile.onboarded) return; loadNotifs().then(() => render(true));
    notifGo({ type: d.type, actor: d.actor_id || null, actor_name: d.actor || '', ref: d.ref || null }); });
}

// ---------- notifications (bell), direct messages, profiles ----------
const NOTIF_T = { friend: 'n_friend', guard_you: 'n_guard_you', guard_me: 'n_guard_me', accepted: 'n_accepted', comment: 'n_comment', post_cheer: 'n_post_cheer', cheer: 'n_cheer', nudge: 'n_nudge', dm: 'n_dm', challenge: 'n_challenge', group: 'n_group', follow: 'n_follow', reshare: 'n_reshare', mod_removed: 'n_mod_removed', mod_done: 'n_mod_done', comment_reply: 'n_comment_reply', nudge_water: 'n_nudge_water', nudge_sit: 'n_nudge_sit', coffee: 'n_coffee', mention: 'n_mention', mention_g: 'n_mention_g', promise: 'n_promise', promise_ok: 'n_promise_ok', promise_ask: 'n_promise_ask', promise_end: 'n_promise_end', promise_mine: 'n_promise_mine', friend_post: 'n_friend_post' };
// Is the server's schema.sql as new as this app? ('' = function missing, i.e. older than 1.0.11; null = could not ask)
const vNum = (v) => String(v || '').split('.').map((x) => parseInt(x, 10) || 0).reduce((a, x) => a * 1000 + x, 0);
async function checkServer() { if (!Cloud.enabled || !D.profile.onboarded) return;   // never contact the server before onboarding
  let v = await Cloud.serverVersion(); if (v !== '' && typeof v !== 'string') v = null;
  const old = Cloud.serverOld() || v === '' || (v && vNum(v) < vNum((window.BREATH_CONFIG || {}).schema || (window.BREATH_CONFIG || {}).version));
  if (v !== null || Cloud.serverOld()) { if (!!S.serverOld !== !!old) { S.serverOld = !!old; render(true); } } }
const serverCard = () => S.serverOld || Cloud.serverOld() ? `<div class="card col c-sun" role="status"><h3>${ic('info', 20)} ${t('serverOldT')}</h3><p class="mut" style="margin:0">${t('serverOldHint')}</p></div>` : '';
const unreadN = () => (Array.isArray(S.notifs) ? S.notifs.filter((n) => !n.read).length : 0);
// a message that was read in its chat leaves the bell (1.0.40). D.chatSeen = { 'dm:<person>' | 'g:<group>': time of the newest message seen here }; read on another phone = the server says nothing is unread
const chatOfNotif = (n) => n.type === 'dm' ? 'dm:' + n.actor : n.type === 'mention_g' || n.type === 'group_msg' ? 'g:' + n.ref : '';
const inBell = (n) => { const k = chatOfNotif(n); return !k || !(new Date(n.created_at).getTime() <= ((D.chatSeen || {})[k] || 0) || (S.cv && !document.hidden && Array.isArray(S.cv.msgs) && k === (S.cv.k === 'dm' ? 'dm:' : 'g:') + S.cv.id)); };
async function bellList(N) { const L = N.filter(inBell); if (!L.some((n) => n.type === 'dm')) return L;
  try { const C = await Cloud.dmChats(); if (!Array.isArray(C)) return L; const open = new Set(C.filter((x) => +x.unread > 0).map((x) => x.other)); return L.filter((n) => n.type !== 'dm' || open.has(n.actor)); } catch (e) { return L; } }
function chatSeen(k, id, msgs) { const M = (msgs || []).filter((m) => !m.pending && !m.local), at = M.length ? new Date(M[M.length - 1].created_at).getTime() + 1500 : 0; if (!at) return false; const X = D.chatSeen = D.chatSeen || {}, key = (k === 'dm' ? 'dm:' : 'g:') + id; if (X[key] >= at) return false; X[key] = at; save();
  if (Array.isArray(S.notifs)) S.notifs = S.notifs.filter(inBell); return true; }
async function loadNotifs() {
  if (!Cloud.enabled || !D.profile.onboarded || Cloud.needsNew()) return;
  try { const before = unreadN(), first = !Array.isArray(S.notifs), N = await Cloud.notifs(); S.notifs = await bellList(N || []);
    const fresh = S.notifs.filter((n) => !n.read); if (!fresh.length) seenBar();   // all read, perhaps on another phone
    if (!first && fresh.length > before && fresh[0] && !S.bell) { toast(tf(NOTIF_T[fresh[0].type] || 'n_dm', { name: fresh[0].actor_name })); haptic('light'); }
    if (S.cv && fresh.some((n) => n.type === 'dm')) Chat.pull(); if (!first && fresh.length > before && fresh.some((n) => /^promise/.test(n.type))) loadProm(true);
    if (fresh.length > before && S.screen === 'together') Chat.loadChats();
    // a new request or an accepted one: refresh the People lists so the buttons match what the bell says
    if (!first && fresh.length > before && S.screen === 'together' && fresh.some((n) => ['friend', 'guard_you', 'guard_me', 'accepted'].includes(n.type))) loadPeople();
  } catch (e) { /* the bell just keeps what it had */ }
}
function bellBtn() { if (!Cloud.enabled || !D.profile.onboarded) return ''; const n = unreadN();
  return `<button class="mic" data-a="bell" aria-label="${t('notifsTitle')}${n ? ' (' + num(n) + ')' : ''}" style="position:relative">${ic('bell', 22)}${n ? `<span class="badge" aria-hidden="true">${n > 9 ? '9+' : num(n)}</span>` : ''}</button>`; }
function vBell() {
  const N = Array.isArray(S.notifs) ? S.notifs : null;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="bell-close"><div class="card col c-pink" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:8px;max-height:80vh;overflow-y:auto">
   <div class="row between"><h3>${ic('bell', 20)} ${t('notifsTitle')}</h3><button class="icon" data-a="bell-close" aria-label="${t('close')}">${ic('x', 20)}</button></div>
   ${serverCard()}${notifOffCard()}${N == null ? `<div class="col" style="gap:8px"><div class="skel" style="width:60%"></div><div class="skel"></div></div>` : N.length ? N.map((n, i) => `<div class="row" data-a="notif-go" data-v="${i}" role="button" tabindex="0" style="padding:10px 0;border-bottom:1.5px solid var(--line);cursor:pointer;gap:10px">
     <div class="icon" style="width:40px;height:40px;flex:none">${ic({ nudge: 'nudge', dm: 'chat', comment: 'chat', cheer: 'heart', post_cheer: 'heart', challenge: 'flag', group: 'users', reshare: 'repost', mod_removed: 'gavel', mod_done: 'check', comment_reply: 'chat', nudge_water: 'glass', nudge_sit: 'chair', mention: 'at', mention_g: 'at', coffee: 'cup', promise: 'hand', promise_ok: 'check', promise_ask: 'hand', promise_end: 'shield', promise_mine: 'shield', friend_post: 'camera' }[n.type] || 'user', 18)}</div>
     <div class="grow" style="min-width:0"><div style="${n.read ? '' : 'font-weight:800'}">${esc(tf(NOTIF_T[n.type] || 'n_dm', { name: n.actor_name }))}</div><div class="mut" style="font-size:12px">${lastSeen(n.created_at)}</div></div>
     ${n.read ? '' : `<span class="dot" style="background:var(--pink-d)" aria-label="${t('unread')}"></span>`}</div>`).join('') : `<div class="mut">${t('notifsNone')}</div>`}
  </div></div>`;
}
// 1.0.50 (his report): what was seen in Breath leaves the notification bar too. Chats go when the chat is opened (Sys.clearChat), also when it was still open and one comes back to it.
const seenBar = (what) => { if (Sys && Sys.clearSeen && !document.hidden) Sys.clearSeen({ what: what || 'social' }).catch(() => {}); };
function seenBack() { if (S.cv && Sys && Sys.clearChat) Sys.clearChat({ chat: (S.cv.k === 'dm' ? 'dm:' : 'g:') + S.cv.id }).catch(() => {}); if (S.bell) openBell(); }
async function openBell() { S.bell = true; render(true); await loadNotifs(); render(true); seenBar(); if (unreadN()) Cloud.notifsRead().catch(() => {}); }
function closeBell() { S.bell = false; (Array.isArray(S.notifs) ? S.notifs : []).forEach((n) => { n.read = true; }); render(true); }
function notifGo(n) {
  closeBell(); const who = n.actor;
  if (n.type === 'dm') return openDm(who, n.actor_name);
  if ((n.type === 'group_msg' || n.type === 'mention_g') && n.ref) { go('together'); S.togTab = 'chats'; S.chatK = 'g'; return Chat.open('g', n.ref, ''); }
  if (['comment', 'post_cheer', 'reshare', 'comment_reply', 'mention', 'friend_post'].includes(n.type) && n.ref) { go('together'); S.togTab = 'feed'; S.soc = n.type === 'friend_post' ? 'friends' : S.soc; return openPost(n.ref); }
  if (n.type === 'mod_removed') { S.modNote = 'loading'; render(true); return Cloud.modNotice(n.ref).then((x) => { S.modNote = x; render(true); }).catch(() => { S.modNote = null; toast(t('cloudErr')); render(true); }); }
  if (n.type === 'mod_done') return;
  if (n.type === 'coffee') return A.coffee();
  if (/^promise/.test(n.type)) return guardGo(['promise_ok', 'promise_ask', 'promise_mine'].includes(n.type) ? 'me' : 'i');
  if (n.type === 'nudge_water' || n.type === 'nudge_sit' || n.type === 'nudge') { go('home'); return; }
  if (n.type === 'challenge') { go('together'); S.togTab = 'ranks'; render(true); return loadChallenges(); }
  if (n.type === 'group') { go('together'); S.togTab = 'chats'; S.chatK = 'g'; render(true); return loadGroups(); }
  go('together'); S.togTab = 'people'; render(true); openPerson(who, n.actor_name);
}
// A person's page (my own too): the public side from page_view(), and for friends and Guardians the private side from profile_view()
async function openPerson(id, name) { if (Cloud.enabled && !Array.isArray(S.reqs)) loadPeople(); const again = S.person === id, mine = id === D.cloud.uid;
  Object.assign(S, { person: id, personName: name || '', post: null, likers: null, fList: null, unfriendAsk: null, blockAsk: null }); if (!again) Object.assign(S, { page: null, prof: null, profPosts: null, profActs: null, pDay: null, pOpen: false }); render(true);
  try { const [pg, pv, ps, pa] = await Promise.all([Cloud.page(id).catch((e) => { if (e.network) throw e; return null; }), mine ? null : Cloud.profile(id), Cloud.postsOf(id).catch(() => 'err'), mine ? [] : Cloud.friendActs(id, 60).catch((e) => (e.status && e.status < 500 ? [] : 'err'))]); if (S.person !== id) return; if (!mine && pv && (pv.friend || pv.i_guard || pv.guards_me)) Cloud.postBell(id).then((on) => { S.pBell = Object.assign({}, S.pBell, { [id]: !!on }); if (S.person === id) render(true); }).catch(() => {});
    endNo('page'); S.page = pg; if (mine) { S.myPage = pg; if (Array.isArray(ps)) { S.mePosts = ps; endNo('me'); } } if (pv && pv.i_guard) loadGarden(id); S.prof = pv || { user_id: id, none: true }; S.profPosts = ps || []; if (pg && +pg.posts > 0 && Array.isArray(ps) && !ps.length) S.profPosts = 'err'; S.profActs = pa || []; }
  catch (e) { if (S.person === id) S.prof = { user_id: id, err: true }; }
  if (S.person === id) render(true); }
async function openPost(id) { S.post = id; S.comments = 'loading'; render(true);
  try { if (!findPost(id)) { S.onePost = await Cloud.postGet(id); if (!S.onePost) { S.post = null; toast(t('postGone')); render(true); return; } } S.comments = await Cloud.comments(id); loadFaces(S.comments.map((c) => c.author)); } catch (e) { S.comments = []; toast(t('cloudErr')); } render(true); }
async function loadMyPage() { if (!Cloud.enabled || !D.cloud.uid) return; try { S.myPage = await Cloud.page(D.cloud.uid); } catch (e) {} }

// Direct messages open the messenger-style chat (chat.js)
function openDm(who, name) { const f = (Array.isArray(S.friends) ? S.friends : []).find((x) => x.user_id === who); return Chat.open('dm', who, name, { avatar: f && f.avatar, sub: f && f.handle ? '@' + f.handle : '' }); }
function closeDm() { Chat.close(); }

// ---------- pull to refresh (every screen and open sheet) ----------
async function refreshNow() {
  const jobs = [];
  if (Cloud.enabled) jobs.push(cloudSync().catch(() => {}), Cloud.flush().catch(() => {}));
  if (S.group) jobs.push(loadGroupTab());
  else if (S.post) jobs.push(Cloud.comments(S.post).then((c) => { S.comments = c; }).catch(() => {}));
  else if (S.screen === 'together') jobs.push(onEnter('together'), Chat.loadChats());
  else if (S.screen === 'insights') { if (Cloud.enabled && S.insTab === 'ranks') jobs.push(loadRk()); }
  else if (S.screen === 'home') { if (AutoDet && D.settings.auto) jobs.push(pullAuto()); jobs.push(syncDaily().catch(() => {})); }
  if (S.cv) jobs.push(Chat.pull());
  if (S.person) jobs.push(openPerson(S.person, S.personName));
  if (Cloud.enabled) jobs.push(loadNotifs(), checkServer());
  await Promise.all(jobs); render(true);
}
(function pullToRefresh() {
  let y0 = null, el = null, dy = 0; const ind = document.createElement('div');
  ind.className = 'ptr'; ind.setAttribute('aria-hidden', 'true'); document.body.appendChild(ind);
  const scroller = (t) => t && t.closest && !t.closest('.pth, .ov[style*="flex-end"]') && t.closest('.ov, .scr');   // never inside a window that slid up: there a pull is only a scroll
  app.addEventListener('touchstart', (e) => { el = scroller(e.target); y0 = el && el.scrollTop <= 0 && !S.trk ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  app.addEventListener('touchmove', (e) => { if (e.touches.length > 1) y0 = null; if (y0 == null) { if (dy) { dy = 0; ind.style.transform = 'translate(-50%,-50px)'; ind.style.opacity = 0; } return; } dy = Math.max(0, e.touches[0].clientY - y0); if (el && el.scrollTop > 0) { y0 = null; dy = 0; }
    ind.style.transform = `translate(-50%, ${Math.min(dy, 90) - 50}px) rotate(${dy * 3}deg)`; ind.style.opacity = Math.min(1, dy / 70); }, { passive: true });
  app.addEventListener('touchend', async () => { const go = y0 != null && dy > 75; y0 = null; dy = 0;
    if (!go) { ind.style.transform = 'translate(-50%,-50px)'; ind.style.opacity = 0; return; }
    ind.classList.add('spin'); ind.style.transform = 'translate(-50%, 24px)'; ind.style.opacity = 1; haptic('light');
    try { await refreshNow(); } finally { ind.classList.remove('spin'); ind.style.transform = 'translate(-50%,-50px)'; ind.style.opacity = 0; } });
})();
async function peopleReq(id, kind) { if (S.gForm) S.gForm = null;
  try { const r = await Cloud.request(id, kind); toast(t(r === 'accepted' ? 'reqAccepted' : r === 'already' ? (kind === 'friend' ? 'isFriend' : 'alreadyGuard') : r === 'waiting' ? 'reqWaiting' : 'reqSentToast')); haptic('success'); }
  catch (e) { const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('not_found') ? 'reqNotFound' : e.network ? 'netErr' : 'cloudErr')); }
  if (S.found) S.found = await Cloud.search(S.pplQ).catch(() => S.found); refreshPeople();
}
async function refreshPeople() { render(true); await loadPeople(); try { S.circle = await Cloud.circle(); } catch (e) {} await loadProm(true); render(true); }
async function loadFeed() { if (S.screen === 'together' && S.togTab === 'feed' && socK() === 'me') loadMe(); if (!Cloud.enabled) return; await socLast(); if (!Array.isArray(S.feedList)) { const was = S.feedList; S.feedList = 'loading'; if (was === 'error' && S.screen === 'together') render(true); }
  try { S.feedList = await Cloud.feed(null) || []; S.feedOld = false; endNo('feed'); socKeep(); loadFaces(S.feedList.flatMap((x) => [x.author, x.orig && x.orig.author])); } catch (e) { if (!Array.isArray(S.feedList)) S.feedList = 'error'; } if (S.screen === 'together') render(true); }
// Social opens with what was there last time (1.0.47), the new things follow. Kept on this phone only, for this account only; "delete everything" takes it away with the pictures.
let socRead = null, socTm = 0;
const socLast = () => socRead || (socRead = (async () => { try { const x = await Pics.get('soc-last'); if (!x || x.uid !== D.cloud.uid) return; let n = 0; if (!Array.isArray(S.feedList) && x.feed) { S.feedList = x.feed; S.feedOld = true; n = 1; } if (!Array.isArray(S.mePosts) && x.me) { S.mePosts = x.me; S.myPage = S.myPage || x.pg || null; n = 1; } if (!Array.isArray(S.dmchats) && x.dm) { S.dmchats = x.dm; S.gchats = S.gchats || x.g || []; n = 1; } if (n && S.screen === 'together') render(true); } catch (e) { /* the server has it */ } })());
function socKeep() { clearTimeout(socTm); socTm = setTimeout(() => { if (D.cloud.uid) Pics.put('soc-last', { uid: D.cloud.uid, me: Array.isArray(S.mePosts) ? S.mePosts.slice(0, 20) : null, pg: S.myPage || null, feed: Array.isArray(S.feedList) && !S.feedOld ? S.feedList.slice(0, 20) : null, dm: Array.isArray(S.dmchats) ? S.dmchats.slice(0, 40) : null, g: Array.isArray(S.gchats) ? S.gchats.slice(0, 40) : null }); }, 1500); }
async function loadGroups() { if (!Cloud.enabled) return; try { const [g, i] = await Promise.all([Cloud.myGroups(), Cloud.groupInvites()]); S.groups = g || []; S.gInvites = i || []; } catch (e) {} if (S.screen === 'together') render(true); }
async function loadGroupTab() { const id = S.group; if (!id) return;
  try { if (S.gTab === 'feed') { S.gFeed = 'loading'; render(true); S.gFeed = await Cloud.feed(id); endNo('group'); loadFaces((S.gFeed || []).map((x) => x.author)); }
    else if (S.gTab === 'rank') { S.gRank = null; render(true); S.gRank = await Cloud.groupRank(id); }
    else if (S.gTab === 'chat') { S.chat = await Cloud.chat(id); }
    else { S.gMembers = await Cloud.groupMembers(id); if (!Array.isArray(S.friends)) await loadPeople(); Cloud.groupLink(id).then((c) => { S.gLink = Object.assign({}, S.gLink, { [id]: c }); if (S.group === id) render(true); }).catch(() => {}); } } catch (e) { if (S.gTab === 'feed') S.gFeed = 'error'; }
  if (S.group === id) { render(true); const b = document.getElementById('chatBox'); if (b) b.scrollTop = b.scrollHeight; } }
let chatTimer = null;
function chatPoll(on) { clearInterval(chatTimer); chatTimer = null; if (on) chatTimer = setInterval(async () => { if (!S.group || S.gTab !== 'chat' || document.hidden) return;
  try { const C = await Cloud.chat(S.group); if (JSON.stringify(C.map((m) => m.id)) !== JSON.stringify((S.chat || []).map((m) => m.id))) { const typing = (document.getElementById('chatIn') || {}).value || ''; S.chat = C; render(true); const i = document.getElementById('chatIn'); if (i) { i.value = typing; } const b = document.getElementById('chatBox'); if (b) b.scrollTop = b.scrollHeight; } } catch (e) {} }, 8000); }
async function morePosts(where) { const L = where === 'page' ? S.profPosts : where === 'me' ? S.mePosts : where === 'all' ? S.explore : where === 'group' ? S.gFeed : S.feedList; if (!Array.isArray(L) || !L.length || S.moreBusy) return; S.moreBusy = true; render(true); const last = L[L.length - 1].created_at;
  try { const N = (where === 'page' ? await Cloud.postsOf(S.person, last) : where === 'me' ? await Cloud.postsOf(D.cloud.uid, last) : where === 'all' ? await Cloud.explore(last) : await Cloud.feed(where === 'group' ? S.group : null, last)) || [], add = N.filter((x) => !L.some((y) => y.id === x.id)); if (N.length < 30) (S.ends = S.ends || {})[where] = true; L.push(...add); loadFaces(add.map((x) => x.author)); } catch (e) { toast(t('cloudErr')); } S.moreBusy = false; render(true); }
// a list that is loaded anew begins with its first 30 posts, so its end is not known any more
const endNo = (...where) => { S.ends = S.ends || {}; where.forEach((w) => { S.ends[w] = false; }); };
const moreBtn = (L, where) => Array.isArray(L) && L.length >= 30 && !(S.ends || {})[where] ? `<button class="btn soft" data-a="more-posts" data-v="${where}" ${S.moreBusy ? 'disabled' : ''}>${t('olderPosts')}</button>` : '';
// small round photos for posts and comments: asked once per person, only where they show it to me
S.faces = {};
async function loadFaces(ids) { const L = [...new Set(ids)].filter((x) => x && S.faces[x] === undefined); if (!L.length || !Cloud.enabled) return; L.forEach((x) => { S.faces[x] = ''; });
  try { (await Cloud.faces(L) || []).forEach((x) => { if (okAv(x.avatar)) S.faces[x.user_id] = x.avatar; }); if (L.some((x) => S.faces[x])) render(true); } catch (e) { /* initials stay */ } }
const face = (id, name, cls) => Chat.avatar(id === D.cloud.uid && okAv(mainPhoto()) ? mainPhoto() : S.faces[id], name, id, cls);
const rtf = () => { try { return new Intl.RelativeTimeFormat(LOC(), { numeric: 'auto', style: 'short' }); } catch (e) { return null; } };
function ago(ts) { const s2 = (Date.now() - new Date(ts).getTime()) / 1000, f = rtf(); if (!f || s2 > 6 * 864e2) return new Date(ts).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' }); if (s2 < 60) return t('justNow'); return s2 < 3600 ? f.format(-Math.floor(s2 / 60), 'minute') : s2 < 86400 ? f.format(-Math.floor(s2 / 3600), 'hour') : f.format(-Math.floor(s2 / 86400), 'day'); }
function eachPost(id, fn) { new Set([].concat(Array.isArray(S.feedList) ? S.feedList : [], Array.isArray(S.gFeed) ? S.gFeed : [], Array.isArray(S.explore) ? S.explore : [], Array.isArray(S.profPosts) ? S.profPosts : [], Array.isArray(S.mePosts) ? S.mePosts : [], (S.gp && S.gp.posts) || [], S.onePost || [])).forEach((x) => { if (x.id === id) fn(x); }); }
function findPost(id) { return [].concat(Array.isArray(S.feedList) ? S.feedList : [], Array.isArray(S.gFeed) ? S.gFeed : [], Array.isArray(S.explore) ? S.explore : [], Array.isArray(S.profPosts) ? S.profPosts : [], Array.isArray(S.mePosts) ? S.mePosts : [], (S.gp && S.gp.posts) || [], S.onePost || []).find((x) => x.id === id); }
async function loadChallenges() { loadDuels(); if (!Cloud.enabled) return; if (S.chs == null) S.chs = 'loading'; try { S.chs = await Cloud.myChallenges(); } catch (e) { S.chs = []; } if (S.screen === 'together') render(true); }
async function loadPeople() {
  try { await cloudSync(); const [f, r, m] = await Promise.all([Cloud.friends(), Cloud.requests(), Cloud.dmList().catch(() => S.dms)]); S.friends = f || []; S.reqs = r || []; S.dms = m || []; } catch (e) { S.friends = S.friends || 'error'; }
  if (S.screen === 'together') render(true);
}
async function loadBoard() { const k = S.boardK = rkSpan() + S.rankKind; S.board = 'loading'; render(true); let L; try { L = await Cloud.board(rkDays(), S.rankKind === 'total' ? null : S.rankKind); } catch (e) { L = 'error'; } if (S.boardK !== k) return; S.board = L;   // a year takes longer than a week: a late answer must not land under another button
  if (S.screen === 'insights' || S.screen === 'together') render(true); }

let barSig = '';
function paintBars() { if (!Sys || !Sys.bars) return; const cs = getComputedStyle(document.documentElement), hx = (n, f) => { const v = cs.getPropertyValue(n).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : f; }, dk2 = isDark();
  const c = S.view || S.crop ? '#000000' : S.share ? '#101A15' : S.screen === 'track' && !S.cv ? hx('--card', dk2 ? '#1A231E' : '#FFFFFF') : hx('--bg', dk2 ? '#0E1512' : '#F6F1E6'), d = dk2 || c === '#000000' || c === '#101A15'; if (barSig === c + d) return; barSig = c + d; Sys.bars({ color: c, dark: d }).catch(() => {}); }
// An open chat stays in the page while everything around it is drawn anew (1.0.40). Before, every tick, message or notice made a new text box:
// the phone closed and opened the keyboard each time, and a text that was not in focus was lost. The box (#cvIn) and its button (#cvGo) are never touched here.
function morph(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.id === 'cvIn' || a.id === 'cvGo') return;
  for (const x of [...a.attributes]) if (!b.hasAttribute(x.name) && !(x.name === 'src' && b.dataset.media === a.dataset.media)) a.removeAttribute(x.name);
  for (const x of [...b.attributes]) if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value);
  const key = (n) => n.nodeType !== 1 ? '#' + n.nodeType : n.tagName + '|' + (n.id || n.dataset.mid || (n.getAttribute('class') || '').split(' ')[0]);
  if (a.id === 'cvBox') return;   // the messages: Chat.after() draws only the rows that changed
  let at = a.firstChild;
  for (const n of [...b.childNodes]) { const k = key(n); let o = at; while (o && key(o) !== k) o = o.nextSibling;
    if (!o) { a.insertBefore(n, at); continue; }
    while (at !== o) { const x = at.nextSibling; at.remove(); at = x; }
    at = o.nextSibling; morph(o, n); }
  while (at) { const x = at.nextSibling; at.remove(); at = x; }
}
// An open sheet or page stays where it was scrolled to (his fault of 2026-12-26: a tap in the post window jumped to the top). Same window = same place and same heading.
const OVS = '.card,.scr,.car,.hrow,.kchips', ovSig = (o) => o.className + '|' + ((o.querySelector('h2,h3') || {}).textContent || '');
function ovScroll() { return [...app.querySelectorAll(':scope > .ov:not(.tg)')].map((o) => ({ sig: ovSig(o), at: [o, ...o.querySelectorAll(OVS)].map((e, i) => [i, e.scrollTop, e.scrollLeft, e.className]).filter((x) => x[1] || x[2]) })).filter((x) => x.at.length); }
function ovScrollBack(L) { const O = [...app.querySelectorAll(':scope > .ov:not(.tg)')]; L.forEach((x) => { const o = O.find((q) => ovSig(q) === x.sig); if (!o) return; const E = [o, ...o.querySelectorAll(OVS)]; x.at.forEach(([i, y, l, c]) => { const e = E[i]; if (e && e.className === c) { if (y) e.scrollTop = y; if (l) e.scrollLeft = l; } }); }); }
// 1.0.42 ("the chat lags, it is not as smooth as Telegram"): while a chat covers everything, only the chat is drawn, and of it only what changed.
// The page below waits until the chat closes. O_CHAT = the windows before and after the chat, as text; they are touched only when that text changes.
let O_CHAT = '';
const chatNode = () => { const o = S.cv && app.querySelector(':scope > .ov.tg'); return o && o.dataset.cv === S.cv.k + ':' + S.cv.id && [...app.childNodes].some((n) => n.nodeType === 8 && n.data === 'o') ? o : null; };
function chatOnly(old, pre, chat, post) { const same = O_CHAT === pre + '<!--cv-->' + post, box = document.createElement('template');
  if (!same) { killMap(); let after = false; [...app.childNodes].forEach((n) => { if (n.nodeType === 8 && n.data === 'o') after = true; else if (after && n !== old && n.id !== 'toast') n.remove(); }); box.innerHTML = pre; app.insertBefore(box.content, old); box.innerHTML = post; old.after(box.content); O_CHAT = pre + '<!--cv-->' + post; }
  if (old._h !== chat) { box.innerHTML = chat; morph(old, box.content.querySelector('.ov.tg')); old._h = chat; } return same; }
function render(keepScroll) {
  const root = document.documentElement, dr = D.lang === 'fa' ? 'rtl' : 'ltr'; if (root.lang !== D.lang) root.lang = D.lang; if (root.dir !== dr) root.dir = dr; dressRoot(root);
  app.classList.toggle('playful', playful());
  const sc = app.querySelector('.scr'), top = keepScroll && sc ? sc.scrollTop : 0;
  const oldC = chatNode(); let preC = ''; if (!oldC) killMap();
  const V = { ob: vOb, home: vHome, track: vTrack, summary: vSummary, insights: vInsights, together: vTogether, me: vMe, impact: vImpact }[S.screen];
  let html = oldC ? '' : vMini() + V() + (['home', 'insights', 'together', 'me'].includes(S.screen) ? vNav() + (window.Tree && S.screen !== 'home' && !(S.screen === 'insights' && (S.hSel || S.insTab === 'mapTab')) ? Tree.fab() : '') : '') + (S.cv ? '<!--o-->' : '');
  if (S.back) html += vBack(); if (S.login) html += vLogin(); if (S.twin) html += vTwin(); if (S.more) html += vMore(); if (S.chSee) html += vChSee(); if (S.hold) html += vHold(); if (S.gSee) html += vGSee(); if (S.mailQ) html += vMailQ(); if (S.egg) html += vEgg(); if (S.race) html += vRace(); if (S.mon) html += vMon(); if (S.up) html += vUp(); if (S.plan) html += vPlan(); if (S.gForm) html += vGForm(); if (S.con) html += vCon(); if (S.cheerPick) html += vCheerPick(); if (S.voiceText) html += vVoiceText();
  if (S.day) html += vDay(); if (S.detail) html += vDetail(); if (S.ten) html += vTen(); if (S.trAsk) html += vTrAsk(); if (S.daily) html += vDaily(); if (S.prom) html += vPromSheet(); if (S.prInv) html += vPrInv(); if (S.hd) html += vHide(); if (S.prMsg) html += vPromMsg(); if (S.skTry) html += vSkTry(); if (S.breathe) html += vBreathe(); if (S.report) html += vReport(); if (S.cheerFor) html += vCheer(); if (S.share) html += vShare(); if (S.pick) html += vPick(); if (S.hcHelp) html += vHcHelp(); if (S.joinAsk && D.profile.onboarded && S.screen !== 'ob' && S.screen !== 'impact') html += vJoinAsk(); if (S.chNew) html += vChNew(); if (S.chBoard) html += vChBoard(); if (S.remFor) html += vRemind(); if (S.group) html += vGroup(); if (S.gp) html += vGPage(); if (S.person) html += vPerson(); if (S.post) html += vPostSheet(); if (S.posting) html += vPosting(); if (S.gpEdit) html += vGpEdit(); if (S.duel) html += vDuelNew(); if (S.placeAsk) html += vPlaceAsk(); if (S.pageEdit) html += vPageEdit(); if (S.fList) html += vFollowList(); if (S.likers) html += vLikers(); if (S.rep) html += vRep(); if (S.modNote) html += vModNote(); html += vListening(); let chatC = ''; if (S.cv) { chatC = Chat.vChat(); preC = html; html = ''; } if (S.shareTxt) html += Chat.vShare(); if (S.tt) html += Tree.vSheet(); if (S.bell) html += vBell(); if (S.why) html += vWhy(); if (S.life) html += vLife(); if (S.later) html += vLater(); if (S.cof) html += vCof(); if (S.info) html += vInfo(); if (S.bgAsk) html += vBgAsk(); if (S.leave) html += vLeave(); if (S.exit) html += vExit(); if (S.view) html += vView(); if (S.crop) html += vCrop(); if (S.gone) html += vGone(); if (S.sure) html += vSure();
  if (termsAsk()) html += vTerms();
  // a refresh in the background (new chat message, bell) must not wipe what the person is typing
  const ae = document.activeElement, keep = ae && ae.id && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && app.contains(ae) ? { id: ae.id, v: ae.value, a: ae.selectionStart, b: ae.selectionEnd } : null;
  const at = keepScroll ? ovScroll() : null;
  let quiet = false; if (oldC) quiet = chatOnly(oldC, preC, chatC, html); else { app.innerHTML = preC + chatC + html; if (S.cv) { O_CHAT = preC.split('<!--o-->')[1] + '<!--cv-->' + html; app.querySelector(':scope > .ov.tg')._h = chatC; } }
  if (at) ovScrollBack(at); paintToast(); if (!quiet) refreshLive(); fillMedia();
  if (keep) { const n = document.getElementById(keep.id); if (n && n !== ae) { n.value = keep.v; n.focus(); try { n.setSelectionRange(keep.a, keep.b); } catch (e) {} } }
  const s2 = app.querySelector('.scr'); if (s2 && top) s2.scrollTop = top;
  if (window.NafiLive) { const h = S.screen === 'home' && app.querySelector('.hr .tree:not(.sk)'); if (h) NafiLive.mount(h, h.dataset.m, level()); }
  if (S.cv) Chat.after(); if (quiet) { if (window.Mention) Mention.after(); fillPics(); paintBars(); return; }
  if (window.Mention) Mention.after();
  if (S.plan) makePlanMap(); else if (S.screen === 'track' && S.trk) { makeTrackMap(); updateTrack(); }
  if (S.screen === 'summary' && S.sum && (S.sum.a.pts || []).length > 1) makeMap('sMap', S.sum.a);
  if (S.detail) { const a = D.acts.find((x) => x.id === S.detail); if (a && a.pts && a.pts.length > 1) makeMap('dMap', a); }
  else if (S.screen === 'insights' && S.insTab === 'mapTab') makeMultiMap('allMap');
  if (window.BMap) BMap.settle(); fillCards(); fillMoving(); fillPics(); if (S.crop) cropMount(); if (S.view) viewMount();
  paintBars();
  if (S.screen === 'impact') { const el = document.getElementById('slides'); let x0 = null;
    if (el) { el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      el.addEventListener('touchend', (e) => { if (x0 == null) return; let dx = e.changedTouches[0].clientX - x0; x0 = null; if (D.lang === 'fa') dx = -dx;
        if (dx < -50 && S.slide < 3) { S.slide++; render(); } else if (dx > 50 && S.slide > 0) { S.slide--; render(); } }, { passive: true }); } }
}
