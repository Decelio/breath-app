// feed, pages, moderation, challenges, groups
// ---------- Breath feed ----------
// A posted route is only the privacy-trimmed line (start/end and private zones removed), at most 300 points.
function postRoute(a) { const segs = actPriv(a, Math.max(200, hideM())).segs; const n = sum(segs, (x) => x.length), step = Math.max(1, Math.ceil(n / (a.list ? 700 : 300)));
  return segs.length ? segs.map((sg) => sg.filter((q, i) => i % step === 0 || i === sg.length - 1).map((q) => [+q[0].toFixed(5), +q[1].toFixed(5)])) : null; }
// for each piece of a post's route: type and number of the activity, so everyone sees the same colours and widths
function postSk(a) { if (!a.list) return null; const o = []; actPriv(a, Math.max(200, hideM())).byAct.forEach((x, i) => x.segs.forEach(() => o.push([x.kind, i]))); return o.length > 1 && o.length < 200 ? o : null; }
function postLines(route, sk) { if (!Array.isArray(sk) || sk.length !== route.length) return null; const G = new Map(); route.forEach((s, i) => { const e = Array.isArray(sk[i]) ? sk[i] : [], id = Number(e[1]) || 0; if (!G.has(id)) G.set(id, { id, kind: KINDS[e[0]] ? e[0] : 'walk', segs: [] }); G.get(id).segs.push(s); });
  const L = [...G.values()]; return Routes.passes(L, kindsIn(L).length > 1 ? 'kind' : 'act').lines; }
function postSvg(route, kind, w, h, sk) {
  if (!Array.isArray(route) || !route.length) return ''; w = w || 320; h = h || 240;
  const all = route.flat(), xs = all.map((q) => merc(q[0], q[1])[0]), ys = all.map((q) => merc(q[0], q[1])[1]), hex = KIND_HEX[kind] || '#2F7D4F';
  const mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys), k = Math.min((w - 64) / Math.max(1e-9, mxx - mnx), (h - 72) / Math.max(1e-9, mxy - mny));
  const P = (q) => { const m = merc(q[0], q[1]); return (w / 2 + (m[0] - (mnx + mxx) / 2) * k).toFixed(1) + ',' + (h / 2 + (m[1] - (mny + mxy) / 2) * k).toFixed(1); };
  const ln = (c, sw) => route.map((sg) => `<polyline points="${sg.map(P).join(' ')}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  const many = postLines(route, sk), lm = many && ((c) => many.map((l) => `<polyline points="${l.seg.map(P).join(' ')}" fill="none" stroke="${c || l.c}" stroke-width="${(4 * l.w + (c ? 4 : 0)).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`).join(''));
  return `<svg class="rmap" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${t('routeLbl')}"><rect width="${w}" height="${h}" fill="var(--rm)"/><g fill="none" stroke="var(--rm2)" stroke-width="1.5"><path d="M-10 ${h * .2}C${w * .3} ${h * .05} ${w * .5} ${h * .42} ${w + 10} ${h * .18}M-10 ${h * .42}C${w * .3} ${h * .28} ${w * .55} ${h * .66} ${w + 10} ${h * .4}M-10 ${h * .64}C${w * .3} ${h * .5} ${w * .6} ${h * .9} ${w + 10} ${h * .62}M-10 ${h * .88}C${w * .35} ${h * .72} ${w * .6} ${h * 1.1} ${w + 10} ${h * .84}"/></g>${many ? lm('var(--card)') + lm('') : ln('var(--card)', 10) + ln(hex, 5.5)}</svg>`;
}
// Photos of posts are private files: fetched with my sign-in after drawing, then kept
const pmUrls = new Map();
const pmImg = (path, alt) => `<img class="pm" data-pm="${esc(path)}" alt="${esc(alt || '')}"${pmUrls.has(path) ? ` src="${pmUrls.get(path)}"` : ''}>`;
function fillMedia() { app.querySelectorAll('img[data-pm]:not([src])').forEach((im) => { const k = im.dataset.pm; Cloud.postMedia(k).then((u) => { pmUrls.set(k, u); im.src = u; }).catch(() => { im.alt = t('mediaErr'); }); }); }
const VIS_IC = { me: 'lock', friends: 'users', public: 'globe' };
const okRoute = (r) => Array.isArray(r) && r.length;
function pStats(p) { const X = p.extra || {}, it = (i, v) => `<span>${ic(i, 15)}${v}</span>`; return `<div class="pst">${X.n > 1 ? it('list', tf('cardActsN', { n: num(X.n) })) : ''}${it(KINDS[p.kind].ic, (p.estimated ? '≈ ' : '') + num(+p.km, 2) + ' ' + t('km'))}${it('clock', clock(p.seconds || 0))}${+p.co2_kg > 0 ? it('leaf', num(+p.co2_kg, 2) + ' kg CO₂') : ''}${+X.gain > 0 ? it('mountain', num(X.gain) + ' m') : ''}</div>`; }
function pMedia(p) { const K = KINDS[p.kind], X = p.extra || {}, rt = okRoute(p.route), ph = Array.isArray(p.photos) && p.photos.length ? p.photos : p.photo ? [p.photo] : [], id = esc(p.id), ar = ph.length ? Math.max(0.8, Math.min(1.91, +X.ar || 0.8)) : 1;
  const sl = slidesOf(ph.length, rt, X.ra).map((x) => x === 'm' ? rMap(p.route, p.kind, X.nomap, X.sk) : pmImg(ph[x], tf('photoOf', { n: p.name })));
  if (!sl.length) return K ? `<div class="pmw flat k-${p.kind}" data-dt="${id}">${ic(K.ic, 74)}</div>${bigStats(p)}` : '';
  return `<div class="pmw" data-dt="${id}" style="--ar:${ar}">${sl.length > 1 ? `<div class="car">${sl.map((x) => `<div class="csl">${x}</div>`).join('')}</div><div class="cdots">${sl.map((x, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><em class="cnum">${num(1)}/${num(sl.length)}</em>` : sl[0]}</div>${K ? bigStats(p) : ''}`; }
// The three numbers that matter, large, like the cards of sport apps
function bigStats(p) { const X = p.extra || {}, e = p.estimated ? '≈ ' : '', L = [[e + num(+p.km, 2), t('km'), t('sDist')]]; if (p.seconds) L.push([clock(p.seconds), '', t('time')]);
  if (+p.co2_kg > 0) L.push([+p.co2_kg >= 1 ? num(+p.co2_kg, 1) : num(Math.round(p.co2_kg * 1000)), +p.co2_kg >= 1 ? 'kg' : 'g', t('sCo2')]); if (+X.gain > 20) L.push([num(X.gain), t('uM'), t('sClimb')]);
  return `<div class="bst">${L.slice(0, 4).map(([v, u, l]) => `<div><span>${l}</span><b>${v}${u ? ` <small>${u}</small>` : ''}</b></div>`).join('')}</div>${Array.isArray(X.items) && X.items.length > 1 ? kindPills(X.items.filter((q) => q && KINDS[q.kind]).map((q) => ({ k: q.kind, km: +q.km || 0 }))) : ''}`; }
// A route on a real map. The line shows at once; the map picture is drawn by the phone, kept, and slides in underneath.
const rmQ = new Map();
const rmOpt = (kind, sk) => ({ w: 800, h: 800, look: 'std', color: sk ? 'm' + JSON.stringify(sk) : KIND_HEX[kind] || '#2F7D4F', pad: 120 });
function rMap(route, kind, plain, sk) { sk = Array.isArray(sk) && sk.length === route.length ? sk : null; const o = rmOpt(kind, sk); if (plain || !mapsOn() || isYoung()) return postSvg(route, kind, 0, 0, sk); const u = BMap.cardKey(route, o); if (u) return `<img class="rmap rmi" src="${u}" alt="${t('routeLbl')}">`;
  const k = 'r' + rmQ.size + '_' + Date.now() % 1e6; rmQ.set(k, { route, o, sk }); return `<div class="rmh" data-rm="${k}">${postSvg(route, kind, 0, 0, sk)}</div>`; }
function fillCards() { if (!mapsOn()) return; document.querySelectorAll('[data-rm]').forEach((el) => { const q = rmQ.get(el.dataset.rm); if (!q || el.dataset.go) return; el.dataset.go = '1';
  const many = q.sk && postLines(q.route, q.sk);
  BMap.card(q.route, many ? Object.assign({ segs: many.map((l) => l.seg) }, q.o) : q.o, (x, segs) => paintLine(x, segs, many ? { w: 13, casing: '#fff', cw: 7, meta: many } : { w: 11, color: q.o.color, casing: '#fff', cw: 9, ends: true })).then((u) => { rmQ.delete(el.dataset.rm); if (u) document.querySelectorAll(`[data-rm="${el.dataset.rm}"]`).forEach((n) => { n.innerHTML = `<img class="rmap rmi" src="${u}" alt="${t('routeLbl')}">`; }); }).catch(() => {}); }); }
// Post card: who on top, a full-width picture or route, then like / comment / reshare and the words
function postCard(p, full) {
  const K = KINDS[p.kind] || null, o = p.orig, id = esc(p.id), X = p.extra || {};
  const act = (a, icon, on, label) => `<button class="pa${on ? ' on' : ''}" data-a="${a}" data-v="${id}" aria-label="${esc(label)}"${a === 'post-cheer' ? ` aria-pressed="${!!on}"` : ''}>${ic(icon, 26)}</button>`;
  const others = +p.cheers - (p.liker ? 1 : 0), liked = !+p.cheers ? '' : `<button class="plk" data-a="post-likers" data-v="${id}">${p.liker ? (others > 0 ? tf('likedBy', { n: esc(p.liker), m: num(others) }) : tf('likedOne', { n: esc(p.liker) })) : tf('likesN', { n: num(+p.cheers) })}</button>`;
  const kindT = X.name ? esc(X.name) : X.n > 1 ? esc(X.title || tf('cardActsN', { n: num(X.n) })) : K ? (X.part ? tf('partOf', { k: t(p.kind) }) : t(p.kind)) : '';
  return `<article class="pcard" data-pid="${id}">
   <div class="ph"><button class="row grow" data-a="${p.page ? 'gp-open' : 'ppl-open'}" data-v="${esc(p.page ? p.group_id : p.author)}" data-n="${esc(p.name)}" aria-label="${esc(tf('openProfileOf', { n: p.name }))}">${p.page ? gAv({ avatar: p.page_avatar }) : `<span class="fr">${face(p.author, p.name)}</span>`}
    <div class="grow"><b dir="auto">${esc(p.name)}</b><div class="mut">${o ? ic('repost', 13) + ' ' + t('resharedLbl') + ' · ' : kindT ? kindT + ' · ' : ''}${ago(p.created_at)}${p.edited_at ? ' · ' + t('edited') : ''}${p.commute ? ' · ' + t('commuteTag') : ''}${p.mine && !p.group_id && p.visibility ? ` · ${ic(VIS_IC[p.visibility], 13)}<span class="sr">${t('vis_' + p.visibility)}</span>` : ''}</div></div></button>
    <button class="icon" data-a="post-menu" data-v="${id}" aria-label="${t('moreOpts')}" style="background:none;color:var(--mut)">${ic('dots', 22)}</button></div>
   ${S.postMenu === p.id ? `<div class="row wrap" style="gap:8px;padding:0 16px 12px">${p.mine ? `${p.group_id || !p.visibility ? '' : ['me', 'friends'].concat(S.myPage && S.myPage.public ? 'public' : []).map((v) => `<button class="chip${p.visibility === v ? ' on' : ''}" data-a="post-vis" data-v="${id}" data-w="${v}">${ic(VIS_IC[v], 15)} ${t('vis_' + v)}</button>`).join('')}<button class="btn sm soft" data-a="post-edit" data-v="${id}">${ic('edit', 16)}${t('edit')}</button><button class="btn sm c-pink" data-a="post-del" data-v="${id}">${ic('trash', 16)}${t('del1')}</button>` : `${p.can_del ? `<button class="btn sm c-pink" data-a="post-del" data-v="${id}">${ic('trash', 16)}${t('del1')}</button>` : ''}<button class="btn sm soft" data-a="post-report" data-v="${id}">${ic('flag', 16)}${t('reportBtn')}</button>`}</div>` : ''}
   ${S.postEdit === p.id ? `<div class="col" style="padding:0 16px 14px;gap:8px"><textarea id="peBody" class="txt" rows="3" maxlength="500" aria-label="${t('postPlaceholder')}">${esc(S.pe ? S.pe.body : p.body || '')}</textarea>${vStrip('edit')}<div class="row"><button class="btn sm grow" data-a="pe-save" data-v="${id}">${t('save')}</button><button class="btn sm line grow" data-a="pe-x">${t('cancel')}</button></div></div>` : ''}
   ${o ? `${p.body && S.postEdit !== p.id ? `<div class="pb" dir="auto">${at(p.body)}</div>` : ''}<div class="porig">${o.gone ? `<div class="mut" style="padding:16px">${t('postGone')}</div>` : `<button class="po-h" data-a="ppl-open" data-v="${esc(o.author)}" data-n="${esc(o.name)}"><b dir="auto">${esc(o.name)}</b> <span class="mut" dir="ltr">${o.handle ? '@' + esc(o.handle) : ''}</span></button>${pMedia(o)}${o.body ? `<div class="pb" dir="auto">${at(o.body)}</div>` : ''}`}</div>` : pMedia(p)}
   <div class="pas">${p.can_react === false ? `<span class="mut">${t('reactAdults')}</span>` : `${act('post-cheer', 'heart', p.cheered, t('likeBtn') + ' ' + num(+p.cheers))}${full ? '' : act('post-open', 'chat', false, t('commentsTitle') + ' ' + num(+p.comments))}${p.can_reshare ? act('post-re', 'repost', false, t('reshareBtn')) : ''}${K ? act('post-send-to', 'send', false, t('sendToFriends')) : ''}`}</div>
   ${liked}${p.body && !o && S.postEdit !== p.id ? `<div class="pb" dir="auto"><b>${esc(p.name)}</b> ${at(p.body)}</div>` : ''}
   ${!full && +p.comments > 0 ? `<button class="pcm" data-a="post-open" data-v="${id}">${p.last_comment ? `<span dir="auto"><b>${esc(p.last_comment.name)}</b> ${esc(p.last_comment.body)}</span>` : ''}<span class="mut">${tf('seeComments', { n: num(+p.comments) })}</span></button>` : ''}</article>`;
}
// double tap = like, with a heart that opens over the picture; a single tap opens the post
let dtLast = 0, dtId = '', dtTimer = null;
app.addEventListener('click', (e) => { const el = e.target.closest('[data-dt]'); if (!el || e.target.closest('[data-a]') || el.closest('.csheet')) return; const id = el.dataset.dt, now = Date.now(), p = findPost(id); if (!p) return;
  if (dtId === id && now - dtLast < 320) { clearTimeout(dtTimer); dtLast = 0; if (p.can_react === false) return; if (!p.cheered) A['post-cheer']({ dataset: { v: id } }); const box = document.querySelector(`[data-dt="${CSS.escape(id)}"]`); if (box) { const h = document.createElement('div'); h.className = 'hburst'; h.innerHTML = ic('heart', 110); box.appendChild(h); setTimeout(() => h.remove(), 900); } haptic('light'); return; }
  dtLast = now; dtId = id; clearTimeout(dtTimer); dtTimer = setTimeout(() => { if (S.post !== id && !S.postEdit) openPost(id); }, 330); });
// One swipe = one photo, however hard (his fault of 2026-12-26: five went by). CSS scroll-snap-stop does it on most phones; where the browser still runs on, it is stopped here.
let swC = null, swI = 0; document.addEventListener('touchstart', (e) => { const c = e.touches.length === 1 && e.target.closest && e.target.closest('.car'); swC = c || null; if (c) swI = Math.round(Math.abs(c.scrollLeft) / Math.max(1, c.clientWidth)); }, { capture: true, passive: true });
function swStop(c) { if (c !== swC) return; const w = Math.max(1, c.clientWidth), p = Math.abs(c.scrollLeft) / w, to = p > swI + 1.01 ? swI + 1 : p < swI - 1.01 ? swI - 1 : null; if (to == null) return;
  const x = (c.scrollLeft < 0 ? -1 : 1) * to * w; c.style.overflowX = 'hidden'; c.scrollLeft = x; clearTimeout(c._sw); c._sw = setTimeout(() => { c.style.overflowX = ''; c.scrollLeft = x; }, 160); }   // it stays on guard until the next touch
document.addEventListener('scroll', (e) => { const c = e.target; if (!c.classList || !c.classList.contains('car')) return; swStop(c); const i = Math.round(Math.abs(c.scrollLeft) / Math.max(1, c.clientWidth)), d = c.parentElement.querySelector('.cdots'); if (d) [...d.children].forEach((x, k) => x.classList.toggle('on', k === i)); const n = c.parentElement.querySelector('.cnum'); if (n) n.textContent = num(i + 1) + '/' + num(c.children.length); }, true);
function vLikers() { const L = S.likers.list; return sheet('likers-x', `<h3>${ic('heart', 20)} ${t('likersT')}</h3>${L == null ? '<div class="skel"></div>' : L.length ? L.map((x) => `<button class="row" data-a="ppl-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" style="min-height:52px;text-align:start">${face(x.user_id, x.name)}<div class="grow"><b dir="auto">${esc(x.name)}</b><div class="mut" dir="ltr">${x.handle ? '@' + esc(x.handle) : ''}</div></div></button>`).join('') : `<div class="mut">${t('flEmpty')}</div>`}`); }
// friends and groups in a row; a coloured ring = something new in the last two days. The first circle is mine: a new post
function vRings(L) { const at0 = Date.now() - 2 * 864e5, seen = new Set(), add = [], isNew = (x) => Date.parse(x.created_at) > at0;
  for (const p of L) { const k = p.page ? 'g' + p.group_id : 'p' + p.author; if (p.mine || p.author === D.cloud.uid || seen.has(k)) continue; seen.add(k); add.push({ g: !!p.page, id: p.page ? p.group_id : p.author, name: p.name, avatar: p.page ? p.page_avatar : null, on: isNew(p) }); }
  for (const f of Array.isArray(S.friends) ? S.friends : []) if (!seen.has('p' + f.user_id)) { seen.add('p' + f.user_id); add.push({ id: f.user_id, name: f.name, on: false }); }
  add.sort((a, b) => b.on - a.on);
  return `<div class="rings"><button data-a="new-post" data-v=""><span class="rg me">${face(D.cloud.uid, D.profile.name)}<i>${ic('plus', 14)}</i></span><b>${t('newPost')}</b></button>${add.slice(0, 20).map((x) => `<button data-a="${x.g ? 'gp-open' : 'ppl-open'}" data-v="${esc(x.id)}" data-n="${esc(x.name)}"><span class="rg${x.on ? ' on' : ''}">${x.g ? gAv(x) : face(x.id, x.name)}</span><b dir="auto">${esc(x.name)}</b></button>`).join('')}</div>`; }
function vFeed(gid) {
  const L = gid ? S.gFeed : S.feedList;
  if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
  if (L === 'loading' || L == null) return `<div class="card mut">${t('loading')}</div>`;
  if (L === 'error') return `<div class="card mut">${t('cloudErr')}</div>`;
  return `${!gid ? vRings(L) : Cloud.enabled ? `<button class="newp" data-a="new-post" data-v="${esc(gid || '')}">${face(D.cloud.uid, D.profile.name)}<span class="grow">${t('newPostH')}</span><i>${ic('plus', 22)}</i></button>` : ''}${gid || (L && L.length) ? '' : `<div class="card row c-green">${Nafi('wave', 56, level())}<div class="grow mut">${t('feedHint')}</div></div>`}
   ${L.length ? L.map((p) => postCard(p)).join('') + moreBtn(L, gid ? 'group' : 'feed') : `<div class="card mut">${t(gid ? 'groupFeedEmpty' : 'feedEmpty')}</div>${gid || isYoung() ? '' : `<button class="btn soft" data-a="tog-tab" data-v="pages">${ic('globe', 18)}${t('tog_pages')}</button>`}`}`;
}
const at = (x) => window.Mention ? Mention.text(x) : esc(x);
function cmt(c, p, sub) { const id = esc(c.id), who = `data-a="ppl-open" data-v="${esc(c.author)}" data-n="${esc(c.name)}"`, like = !(c.likes == null || p.can_react === false);
  return `<div class="cmt${sub ? ' sub' : ''}${c.id === 'tmp' ? ' tmp' : ''}"><button class="cf" ${who} aria-label="${esc(tf('openProfileOf', { n: c.name }))}">${face(c.author, c.name)}</button><div class="grow">
   <div class="cn"><b dir="auto">${esc(c.name)}</b>${c.author === p.author ? `<i>${t('cmtAuthor')}</i>` : ''}<span>${ago(c.created_at)}</span></div><div class="cb" dir="auto">${at(c.body)}</div>
   <div class="cmta">${p.can_react === false ? '' : `<button data-a="cmt-reply" data-v="${id}" data-n="${esc(c.name)}">${t('reply')}</button>`}${c.can_delete ? `<button data-a="cmt-del" data-v="${id}">${t('del1')}</button>` : ''}${c.mine ? '' : `<button data-a="cmt-report" data-v="${id}">${t('reportBtn')}</button>`}</div></div>
   ${like ? `<button class="cl${c.liked ? ' on' : ''}" data-a="cmt-like" data-v="${id}" aria-label="${t('likeBtn')}" aria-pressed="${!!c.liked}">${ic('heart', 17)}<small>${+c.likes ? num(+c.likes) : ''}</small></button>` : ''}</div>`; }
// replies stay folded under their comment (more than two), like on Instagram
function cmtThread(c, p, all) { const R = all.filter((x) => x.parent === c.id), open = R.length < 3 || (S.cmtOpen || {})[c.id] || R.some((x) => x.id === 'tmp');
  return cmt(c, p) + (open ? R.map((x) => cmt(x, p, true)).join('') : '') + (R.length > 2 ? `<button class="cmore" data-a="cmt-more" data-v="${esc(c.id)}" aria-expanded="${!!open}">${open ? t('repliesHide') : tf('repliesSee', { n: num(R.length) })}</button>` : ''); }
function vPostSheet() {
  const p = findPost(S.post); if (!p) return S.comments === 'loading' ? `<div class="ov" style="background:var(--bg)"><div class="scr"><div class="skel" style="height:260px"></div><div class="skel"></div></div></div>` : '';
  const C = S.comments;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-pink" style="background:transparent">
   <div class="row between"><button class="icon" data-a="post-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><h2 style="font-size:20px">${t('commentsTitle')}</h2><span style="width:48px"></span></div>
   ${postCard(p, true)}
   ${C === 'loading' || !C ? '<div class="skel" style="width:70%"></div><div class="skel"></div>' : C.length ? `<div class="cmts">${C.filter((c) => !c.parent).map((c) => cmtThread(c, p, C)).join('')}</div>` : `<div class="mut" style="text-align:center;padding:14px">${t('noComments')}</div>`}
   ${p.can_react === false ? '' : `<div class="cbar"><div class="hrow">${['❤️', '🌿', '👏', '🔥', '😍', '💪'].map((e) => `<button class="emo" data-a="cmt-emo" data-v="${e}" aria-label="${e}">${e}</button>`).join('')}</div>
     <div class="cpill">${S.cmtTo ? (() => { const q = (Array.isArray(C) ? C : []).find((x) => x.id === S.cmtTo.id); return `<div class="cto" style="--c:${Chat.colorOf(q ? q.author : '')}"><span class="grow"><b dir="auto">${tf('replyTo', { n: esc(S.cmtTo.n) })}</b><small dir="auto">${esc(q ? q.body : '')}</small></span><button class="icon" data-a="cmt-unreply" aria-label="${t('cancel')}">${ic('x', 16)}</button></div>`; })() : ''}
     <div class="cline">${face(D.cloud.uid, D.profile.name)}<input id="cmtIn" class="grow" dir="auto" maxlength="500" autocomplete="off" placeholder="${t('writeComment')}" aria-label="${t('writeComment')}"><button class="cgo" data-a="cmt-send" aria-label="${t('send')}">${ic('send', 19)}</button></div></div></div>`}</div></div>`;
}
function vPosting() {
  const P = S.posting, a = P.ro ? null : findAct(P.id), o = P.ro ? findPost(P.ro) : null; if (P.ro && !o) return '';
  const groups = Array.isArray(S.groups) ? S.groups : [], r = a && postRoute(a), pub = !!(S.myPage && S.myPage.public);
  const vis = (v) => `<button class="vchip${!P.grp && P.vis === v ? ' on' : ''}" data-a="post-pick" data-v="${v}" aria-pressed="${!P.grp && P.vis === v}"${v === 'public' && !pub ? ' data-off="1"' : ''}>${ic(VIS_IC[v], 20)}<b>${t('vis_' + v)}</b><span>${t('visH_' + v)}</span></button>`;
  return `<div class="ov" data-ask="1" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-green" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:12px;max-height:92%;overflow-y:auto">
   <h3>${t(o ? 'reshareT' : 'postTitle')}</h3>
   ${o ? `<div class="porig" style="margin:0">${pMedia(o)}<div class="pb"><b>${esc(o.name)}</b> ${esc(o.body || '')}</div></div>` : `
   ${P.photos.length || r ? `<div class="car">${slidesOf(P.photos.length, r, P.ra).map((i) => { if (i === 'm') return `<div class="csl">${rMap(r, a.kind, P.noMap, postSk(a))}</div>`; const u = P.photos[i]; return `<div class="csl"><img class="pm" src="${u}" alt=""><button class="icon cx" data-a="post-photo-x" data-v="${i}" aria-label="${t('remove')}">${ic('x', 16)}</button><button class="icon cx l" data-a="post-photo-crop" data-v="${i}" aria-label="${t('cropT')}">${ic('crop', 18)}</button></div>`; }).join('')}</div>` : ''}
   ${vStrip('post')}
   ${a ? `<div class="row" style="gap:8px;flex-wrap:wrap"><b>${esc(actName(a))} · ${approx(a)}${num(a.km, 2)} ${t('km')}</b><span class="mut">${clock(a.secs)}</span></div>${a.list && Object.keys(a.by).length > 1 ? kindPills(kindRow(a.list)) : ''}` : ''}
   ${isYoung() ? '' : `<div class="row" style="gap:8px"><button class="btn sm soft" data-a="post-photo" ${P.photos.length > 5 ? 'disabled' : ''}>${ic('photo', 18)}${t('postAddPhoto')}${P.photos.length ? ' (' + num(P.photos.length) + '/' + num(6) + ')' : ''}</button></div>`}
   <div class="mut">${!a ? '' : r ? tf('sharePrivacy', { m: num(Math.max(200, hideM())) }) : t('postNoRoute')}</div>${r && !isYoung() ? `<div class="set" style="padding:0"><div class="grow"><b>${t('postMapSw')}</b><div class="mut">${t('postMapH')}</div></div>${sw2('post-map', !P.noMap, t('postMapSw'))}</div>` : ''}`}
   <textarea id="postBody" class="txt" rows="2" maxlength="500" placeholder="${t('postPlaceholder')}" aria-label="${t('postPlaceholder')}">${esc(P.body || '')}</textarea>
   <b>${t('visWho')}</b><div class="vchips">${['me', 'friends', 'public'].filter((v) => !(isYoung() && v === 'public')).map(vis).join('')}</div>
   ${groups.length ? `<label class="mut" for="postTo">${t('postToGroup')}</label><select id="postTo" class="txt"><option value="">–</option>${groups.map((g) => `<option value="${esc(g.id)}" ${P.grp === g.id && !P.page ? 'selected' : ''}>${esc(g.name)}</option>${g.role !== 'member' && (g.is_page || (S.gp && S.gp.id === g.id)) ? `<option value="${esc(g.id)}|page" ${P.grp === g.id && P.page ? 'selected' : ''}>${esc(tf('gpAs', { n: g.name }))}</option>` : ''}`).join('')}</select>` : ''}
   <button class="btn" data-a="post-send" ${P.busy ? 'disabled' : ''}>${ic('send', 18)}${t(o ? 'reshareBtn' : 'postBtn')}</button><button class="btn line" data-a="posting-close">${t('cancel')}</button></div></div>`;
}
const sheet = (close, body) => `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-green" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:12px;max-height:90%;overflow-y:auto">${body}<button class="btn line" data-a="${close}">${t('close')}</button></div></div>`;
// ---------- my page ----------
function vPageEdit() { const E = S.pageEdit, adult = ['18-24', '25-34', '35-49', '50+'].includes(D.profile.age);
  return sheet('page-edit-x', `<h3>${t('pageEdit')}</h3>
   <label class="mut" for="pgBio">${t('pageBio')}</label><textarea id="pgBio" class="txt" rows="3" maxlength="160" placeholder="${t('pageBioPh')}">${esc(E.bio || '')}</textarea>
   <div class="set"><div class="grow"><b>${t('pagePublic')}</b><div class="mut">${t(adult ? 'pagePublicH' : isYoung() ? 'pageYoung' : 'pageNoAge')}</div></div>${adult ? sw2('page-pub', E.pub, t('pagePublic')) : ''}</div>
   ${E.pub && adult ? `<div class="tint c-sky mut" style="color:var(--ink)">${t('pageWhat')}</div>` : ''}
   <button class="btn soft" data-a="page-photos">${ic('camera', 18)}${t('profilePhotos')}</button>
   <button class="btn" data-a="page-save" ${E.busy ? 'disabled' : ''}>${t('save')}</button>`); }
function vFollowList() { const F = S.fList, L = F.list;
  return sheet('fl-x', `<h3>${t('friends')}</h3>${L == null ? '<div class="skel"></div><div class="skel"></div>' : L.length ? L.map((x) => `<div class="row"><button class="row grow" data-a="ppl-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" style="min-height:48px;text-align:start"><div class="tg-av" style="background:${Chat.colorOf(x.user_id)}" aria-hidden="true">${esc((x.name || '?')[0].toUpperCase())}</div><div class="grow"><b>${esc(x.name)}</b><div class="mut" dir="ltr">${x.handle ? '@' + esc(x.handle) : ''}</div></div></button><button class="btn sm soft" data-a="fl-rm" data-v="${esc(x.user_id)}">${t('remove')}</button></div>`).join('') : `<div class="mut">${t('flEmpty')}</div>`}`); }
// ---------- reports and moderation ----------
const REP_WHY = ['spam', 'rude', 'sexual', 'violence', 'private', 'fake', 'other'];
function vRep() { return sheet('rep-x', `<h3>${t('repT')}</h3><p class="mut" style="margin:0">${t('repH')}</p>${REP_WHY.map((k) => `<button class="lrow" data-a="rep-go" data-v="${k}">${t('why_' + k)}<span class="chev">${ic('chev', 18)}</span></button>`).join('')}`); }
const whyT = (r) => String(r || '').split(' · ').map((x) => REP_WHY.includes(x) ? t('why_' + x) : x).join(' · ');
function vModNote() { const N = S.modNote; return sheet('mod-note-x', N === 'loading' ? '<div class="skel"></div>' : `<h3>${ic('gavel', 20)} ${t(N.action === 'suspend' ? 'mnSuspend' : 'mnRemoved')}</h3><div><b>${t('mnWhy')}</b><div>${esc(whyT(N.reason))}</div></div>${N.snippet ? `<div class="tint mut" dir="auto">${esc(N.snippet)}</div>` : ''}<div class="mut">${t('mnAppeal')}</div><a class="btn soft" href="mailto:contact@decelio.com?subject=Breath%20moderation">contact@decelio.com</a>`); }
async function modDo(i, act, why) { const q = S.modQ[i]; try { await Cloud.modDecide(q.target, q.target_id, act, why); toast(t('modDone')); } catch (e) { toast(t('cloudErr')); } S.modAsk = null; loadMod(); }
async function postingReady() { const jobs = []; if (!Array.isArray(S.groups)) jobs.push(loadGroups()); if (!S.myPage) jobs.push(loadMyPage()); if (!jobs.length) return; await Promise.all(jobs);
  if (S.posting) { keepBody(); if (S.posting.vis === 'public' && !(S.myPage && S.myPage.public)) S.posting.vis = 'friends'; render(true); } }
async function loadMod() { try { S.modQ = await Cloud.modQueue(); } catch (e) { S.modQ = 'error'; } render(true); }
function vMod() { const Q = S.modQ;
  return `${subHead(t('modT'))}<p class="mut" style="margin:0">${t('modH')}</p>
  ${Q == null ? '<div class="skel" style="height:120px"></div>' : Q === 'error' ? `<div class="card mut">${t('cloudErr')}</div>` : !Q.length ? `<div class="card row c-green">${Nafi('happy', 60, level())}<b class="grow">${t('modNone')}</b></div>` : Q.map((q, i) => `<div class="card col" style="gap:10px">
    <div class="row between"><b>${t('mt_' + q.target)}</b><span class="pill c-pink">${ic('flag', 14)}${num(q.reports)}</span></div>
    <button data-a="ppl-open" data-v="${esc(q.author)}" data-n="${esc(q.name)}" style="text-align:start;min-height:44px"><b>${esc(q.name)}</b> <span class="mut" dir="ltr">${q.handle ? '@' + esc(q.handle) : ''}</span>${q.before ? `<div class="mut">${tf('modBefore', { n: num(q.before) })}</div>` : ''}</button>
    ${q.photo ? `<div class="pmw">${pmImg(q.photo)}</div>` : ''}${okAv(q.avatar) ? `<img class="av" src="${q.avatar}" alt="">` : ''}${q.body ? `<div class="tint" dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(q.body)}</div>` : ''}
    <div class="mut">${(q.reasons || []).map((r) => esc(whyT(r))).join(' · ')}${q.hidden ? ' · ' + t('modHidden') : ''}</div>
    ${S.modAsk && S.modAsk.i === i ? `<label class="mut" for="modWhy">${t('modWhy')}</label><textarea id="modWhy" class="txt" rows="2" maxlength="400">${esc((q.reasons || []).map(whyT).join(' · '))}</textarea><div class="row"><button class="btn grow c-pink" data-a="mod-yes">${t(S.modAsk.act === 'suspend' ? 'modSuspend' : 'modRemove')}</button><button class="btn grow line" data-a="mod-no">${t('cancel')}</button></div>`
    : `<div class="row wrap" style="gap:8px"><button class="btn sm soft" data-a="mod-keep" data-v="${i}">${t('modKeep')}</button><button class="btn sm c-pink" data-a="mod-ask" data-v="${i}" data-w="remove">${t('modRemove')}</button><button class="btn sm line c-pink" data-a="mod-ask" data-v="${i}" data-w="suspend">${t('modSuspend')}</button></div>`}</div>`).join('')}`; }
// "+": what is the post about?
function vPick() { const P = S.pick, n = Object.keys(P.sel).length, L = D.acts.slice().sort((x, y) => y.ts - x.ts).slice(0, 40);
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-green" style="background:transparent">
   <div class="row between"><button class="icon" data-a="pk-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><h2 style="font-size:20px">${t('newPost')}</h2><button class="btn sm" data-a="pk-next" ${n ? '' : 'disabled'}>${t('next')}</button></div>
   <button class="saopt" data-a="pk-free"><span>${ic('photo', 22)}</span><div class="grow"><b>${t(isYoung() ? 'pkWords' : 'pkFree')}</b><div class="mut">${t('pkFreeH')}</div></div>${ic('chev', 18)}</button>
   ${vDrafts()}
   ${L.length ? `<b>${t('pkActs')}</b><div class="hrow">${[['today', 'today'], ['week', 'last7'], ['month', 'monthTitle']].map(([k, l]) => `<button class="chip" data-a="pk-range" data-v="${k}" style="flex:none;min-height:44px">${t(l)}</button>`).join('')}</div>
   <div class="card col" style="padding:6px 14px;gap:0">${L.map((a) => selRow(a, P.sel, 'pk-tog')).join('')}</div><button class="btn" data-a="pk-next" style="position:sticky;bottom:10px" ${n ? '' : 'disabled'}>${n > 1 ? tf('pkNextN', { n: num(n) }) : t('next')}</button>` : `<div class="mut">${t('noActs')}</div>`}</div></div>`; }
function selRow(a, sel, act) { const on = !!sel[a.id]; return `<button class="row" data-a="${act}" data-v="${esc(a.id)}" role="checkbox" aria-checked="${on}" style="width:100%;text-align:start;padding:10px 0;border-bottom:1px solid var(--line)"><span class="tick${on ? ' on' : ''}">${on ? ic('check', 16) : ''}</span><div class="icon k-${a.kind}" style="width:38px;height:38px;color:#fff">${ic(KINDS[a.kind].ic, 18)}</div><div class="grow"><b>${t(a.kind)} · ${approx(a)}${num(a.km, 2)} ${t('km')}</b><div class="mut">${new Date(a.ts).toLocaleString(LOC(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(a.secs)}</div></div></button>`; }
// ---------- challenges ----------
// 'together': a shared walk/ride at a time and place (a written meeting place, never a live location);
// 'distance': reach X car-free km together by a date. Only measured activities count.
// ---------- challenge calendar + reminders (1.0.13) ----------
// "Add to calendar" opens the phone's calendar with the event filled in; reminders are Breath's own notifications
// (suggested: 1 day and 2 hours before), kept on this phone in D.chRem.
const Cal = plug('BreathCalendar');
const REM_OPTS = [1440, 120, 60, 30, 0];   // minutes before
const chWhen = (c) => new Date(c.type === 'together' ? c.meet_at : c.ends_at).getTime();
function remIds(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const b = 700000 + (h % 90000) * 8; return REM_OPTS.map((_, i) => b + i); }
async function setReminders(c, offs) {
  D.chRem = D.chRem || {}; const at = chWhen(c), ids = remIds(c.id);
  if (Notif) await Notif.cancel({ notifications: ids.map((id) => ({ id })) }).catch(() => {});
  const list = REM_OPTS.map((m, i) => ({ m, id: ids[i] })).filter((x) => offs.includes(x.m) && at - x.m * 6e4 > Date.now() + 3e4)
    .map((x) => ({ id: x.id, title: c.title, body: x.m ? tf('remBody', { when: remLabel(x.m) }) + (c.meet_place ? ' · ' + c.meet_place : '') : t('remNow'), schedule: { at: new Date(at - x.m * 6e4), allowWhileIdle: true } }));
  if (offs.length) D.chRem[c.id] = { offs, at }; else delete D.chRem[c.id]; save();
  if (!list.length) return offs.length ? 'past' : 'off';
  if (!Notif) return 'web';
  try { let p = await Notif.checkPermissions(); if (p.display !== 'granted') p = await Notif.requestPermissions(); if (p.display !== 'granted') return 'denied';
    await Notif.schedule({ notifications: list }); return 'ok'; } catch (e) { return 'err'; }
}
const remLabel = (m) => m >= 1440 ? t('rem1d') : m >= 60 ? tf('remHours', { n: num(m / 60) }) : m ? tf('remMins', { n: num(m) }) : t('remAtStart');
async function addToCalendar(c) {
  const at = chWhen(c), tog = c.type === 'together', title = c.title, desc = tf('calDesc', { by: c.creator_name || '' }) + (c.goal_km ? ' · ' + num(+c.goal_km) + ' ' + t('km') : '');
  if (Cal) { try { await Cal.add({ title, begin: tog ? at : at - 60 * 6e4, end: tog ? at + 90 * 6e4 : at, location: c.meet_place || '', description: desc }); return; } catch (e) { /* no calendar app: fall through */ } }
  const f = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  openLink('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + f(tog ? at : at - 36e5) + '/' + f(tog ? at + 54e5 : at) + '&details=' + encodeURIComponent(desc) + '&location=' + encodeURIComponent(c.meet_place || ''));
}
function vRemind() { const R = S.remFor, c = R.c, on = R.offs, past = chWhen(c) < Date.now();
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="rem-close"><div class="card col c-sky" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:10px">
   <h3>${ic('alarm', 20)} ${t('remTitle')}</h3><p class="mut" style="margin:0">${esc(c.title)} · ${new Date(chWhen(c)).toLocaleString(LOC(), { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
   ${R.suggest ? `<div class="tint">${t('remSuggest')}</div>` : ''}
   <div class="row" style="gap:8px;flex-wrap:wrap">${REM_OPTS.map((m) => `<button class="chip ${on.includes(m) ? 'on' : ''}" data-a="rem-t" data-v="${m}" aria-pressed="${on.includes(m)}" style="${on.includes(m) ? 'background:var(--sky);color:#fff;border-color:var(--sky)' : ''}">${on.includes(m) ? ic('check', 14) + ' ' : ''}${remLabel(m)}</button>`).join('')}</div>
   ${past ? `<div class="mut">${t('remPast')}</div>` : ''}
   <button class="btn" data-a="rem-save" ${past ? 'disabled' : ''}>${t('save')}</button>
   <button class="btn soft" data-a="cal-add" data-v="${esc(c.id)}">${ic('cal', 18)}${t('calAdd')}</button>
   <button class="btn line" data-a="rem-close">${t('close')}</button></div></div>`; }
const openRemind = (c, suggest) => { const have = D.chRem && D.chRem[c.id]; S.remFor = { c, offs: have ? have.offs.slice() : [1440, 120], suggest: !!suggest && !have }; render(true); };
const findCh = (id) => (Array.isArray(S.chs) ? S.chs : []).find((x) => x.id === id);

// Challenge card, Meetup-style: a calendar tile with the day, title, when and where, who's going, and clear RSVP buttons
// a challenge looks like a message in a chat: who sent it, what it is, and the buttons under it
const tgMsg = (from, color, body, keys, foot) => `<div class="tgm"><div class="tgm-b"><b class="tgm-n" style="--c:${color}" dir="auto">${from}</b>${body}${foot ? `<small class="tgm-f">${foot}</small>` : ''}</div>${keys ? `<div class="tgk">${keys}</div>` : ''}</div>`;
function chCard(c) {
  const K = c.kind ? KINDS[c.kind] : null, left = Math.max(0, Math.ceil((new Date(c.ends_at) - Date.now()) / 864e5)), pct = c.goal_km ? Math.min(100, +c.total_km / +c.goal_km * 100) : 0;
  const tog = c.type === 'together', d = new Date(tog ? c.meet_at : c.ends_at), future = chWhen(c) > Date.now(), id = esc(c.id), key = (a, i, l, lbl) => `<button data-a="${a}" data-v="${id}"${lbl ? ` aria-label="${lbl}"` : ''}>${ic(i, 18)}${l}</button>`;
  const body = `<b class="tgm-t" dir="auto">${esc(c.title)}</b><div class="tgm-l">${ic(tog ? 'cal' : 'clock', 16)}<span>${tog ? esc(d.toLocaleString(LOC(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) : tf(left === 1 ? 'dayLeft1' : 'chLeft', { n: num(left) })}</span></div>${c.meet_place ? `<div class="tgm-l">${ic('pin', 16)}<span dir="auto">${esc(c.meet_place)}</span></div>` : ''}${K ? `<div class="tgm-l">${ic(K.ic, 16)}<span>${t(c.kind)}</span></div>` : ''}
   ${tog ? '' : `<div class="tgm-p"><div class="row between"><b>${num(+c.total_km, 1)} / ${num(+c.goal_km)} ${t('km')}</b><span>${tf('chMine', { km: num(+c.my_km, 1) })}</span></div><div class="bar"><i style="width:${pct}%;background:#34A853"></i></div></div>`}`;
  const keys = c.my_status === 'invited' ? key('chx-yes', 'check', t(tog ? 'rsvpGoing' : 'joinBtn')) + key('chx-no', 'x', t(tog ? 'rsvpNo' : 'decline')) + key('chx-open', 'users', t('chBoard'))
    : key('chx-open', 'users', t('chBoard')) + key('ch-share', 'share', t('share')) + (future ? key('rem-open', 'alarm', D.chRem && D.chRem[c.id] ? num(D.chRem[c.id].offs.length) : '', t('remTitle')) + key('cal-add', 'cal', '', t('calAdd')) : '') + (c.mine ? key('chx-del', 'trash', '', t('del1')) : '');
  return tgMsg(`${esc(c.creator_name)}${c.group_name ? ' · ' + esc(c.group_name) : ''}`, Chat.colorOf(c.creator_name || ''), body, keys, `${c.my_status === 'invited' ? '' : ic('check', 13) + ' ' + t(tog ? 'rsvpYouGo' : 'chYouIn') + ' · '}${tf('chJoined', { n: num(+c.joined || 0) })}`);
}
function vChallenges() {
  if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
  const L = S.chs; if (L == null || L === 'loading') return `<div class="card mut">${t('loading')}</div>`;
  const list = Array.isArray(L) ? L : [];
  const D2 = S.duels || [];
  return `<div class="tg-day">${t('chHint')} ${ib('challenges')}</div><div class="tgnew"><button class="btn grow" data-a="chx-new">${ic('plus', 18)}${t('chNew')}</button>${(S.groups || []).some((g) => g.role !== 'member') ? `<button class="btn soft grow" data-a="duel-new">${ic('flag', 18)}${t('duT')}</button>` : ''}</div>${D2.map(duelCard).join('')}${list.map(chCard).join('')}${list.length || D2.length ? '' : `<div class="tg-day">${t('chNone')}</div>`}`;
}
function vChNew() {
  const N = S.chNew, F = Array.isArray(S.friends) ? S.friends : [], G = Array.isArray(S.groups) ? S.groups : [], tog = N.type === 'together';
  const soon = new Date(Date.now() + 2 * 864e5); soon.setHours(9, 0, 0, 0);
  const dt = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-sun" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:10px;max-height:92%;overflow-y:auto">
   <h3>${t('chNew')}</h3>
   <div class="seg">${['together', 'distance'].map((k) => `<button class="${N.type === k ? 'on' : ''}" data-a="chn-type" data-v="${k}">${t('chType_' + k)}</button>`).join('')}</div>
   <div class="mut">${t('chTypeHint_' + N.type)}</div>
   <input id="chTitle" class="txt" maxlength="60" placeholder="${t(tog ? 'chTitleEgT' : 'chTitleEgD')}" aria-label="${t('chName')}" value="${esc(N.title || '')}">
   <select id="chKind" class="txt" aria-label="${t('chKind')}"><option value="">${t('chAnyKind')}</option>${KIND_IDS.map((k) => `<option value="${k}" ${N.kind === k ? 'selected' : ''}>${t(k)}</option>`).join('')}</select>
   ${tog ? `<label class="mut" for="chWhen">${t('chWhen')}</label><input id="chWhen" class="txt" type="datetime-local" min="${dt(new Date())}" value="${dt(soon)}"><input id="chPlace" class="txt" maxlength="80" placeholder="${t('chPlaceHint')}" aria-label="${t('chPlace')}"><div class="mut">${t('chPlaceSafety')}</div>`
     : `<label class="mut" for="chGoal">${t('chGoal')}</label><input id="chGoal" class="txt" type="number" min="1" max="10000" value="50" inputmode="numeric"><label class="mut" for="chEnd">${t('chEnd')}</label><input id="chEnd" class="txt" type="date" min="${dt(new Date()).slice(0, 10)}" value="${dt(new Date(Date.now() + 7 * 864e5)).slice(0, 10)}">`}
   <label class="mut" for="chGroup">${t('chWho')}</label><select id="chGroup" class="txt"><option value="">${t('chFriendsPick')}</option>${G.map((g) => `<option value="${esc(g.id)}" ${N.grp === g.id ? 'selected' : ''}>${t('chWholeGroup')}: ${esc(g.name)}</option>`).join('')}</select>
   ${F.length ? `<div class="col" style="gap:0">${F.map((f) => `<label class="row" style="padding:8px 0;gap:10px;min-height:44px"><input type="checkbox" class="chF" value="${esc(f.user_id)}" ${N.inv && N.inv.includes(f.user_id) ? 'checked' : ''} style="width:22px;height:22px"><b class="grow">${esc(f.name)}</b></label>`).join('')}</div>` : `<div class="mut">${t('noFriends')}</div>`}
   <button class="btn" data-a="chn-go" ${N.busy ? 'disabled' : ''}>${t('chCreate')}</button><button class="btn line" data-a="chn-close">${t('cancel')}</button></div></div>`;
}
function vChBoard() { const B = S.chBoard;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="chb-close"><div class="card col c-sun" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:8px;max-height:80%;overflow-y:auto">
   <h3>${t('chBoard')}</h3>${Array.isArray(B) ? B.map((r, i) => `<div class="row" style="padding:8px 0;border-bottom:1.5px solid var(--line)"><b style="width:28px">${num(i + 1)}</b><b class="grow">${esc(r.name)}</b><span class="mut">${r.status === 'joined' ? num(+r.km, 1) + ' ' + t('km') : t('chInvited')}</span></div>`).join('') : `<div class="mut">${t('loading')}</div>`}
   <button class="btn line" data-a="chb-close">${t('close')}</button></div></div>`; }
// ---------- groups ----------
// a row of Telegram's settings: a coloured square with a picture, then the words
const tgRow = (a, v, i, c, h, end) => `<button class="tgrow" data-a="${a}" data-v="${esc(v)}"><i style="background:${c}">${ic(i, 20)}</i><span class="grow">${h}</span>${end || ''}${ic('chev', 16)}</button>`;
function vGroups() {
  if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
  const G = Array.isArray(S.groups) ? S.groups : [], I = Array.isArray(S.gInvites) ? S.gInvites : [];
  return `${I.length ? `<div class="card col c-sun"><h3>${t('groupInvites')}</h3>${I.map((i) => `<div class="col" style="gap:6px"><b>${esc(i.name)}</b><div class="mut">${tf('invitedBy', { n: esc(i.invited_by) })}</div>
     <div class="row" style="gap:8px"><button class="btn sm" data-a="ginv-yes" data-v="${esc(i.id)}">${t('joinG')}</button><button class="btn sm soft" data-a="ginv-no" data-v="${esc(i.id)}">${t('decline')}</button></div></div>`).join('')}</div>` : ''}
   <div class="card col tg-list" style="gap:0;padding:6px 12px"><div class="row" style="gap:6px;padding:8px 4px"><h3>${t('myGroups')}</h3>${ib('groups')}</div>
    ${G.length ? G.map((g) => { const c = (Array.isArray(S.gchats) ? S.gchats : []).find((x) => x.id === g.id) || {}, line = c.last_body != null || c.last_kind ? (c.last_mine ? t('you') : c.last_name) + ': ' + Chat.preview(c.last_kind, c.last_body) : t(g.visibility === 'public' ? 'gPublic' : 'gInvite') + (g.role !== 'member' ? ' · ' + t('role_' + g.role) : '');
      return `<div class="r" data-a="g-open" data-v="${esc(g.id)}" role="button" tabindex="0">${okAv(g.avatar) ? `<img class="tg-av lg" src="${g.avatar}" alt="">` : `<div class="tg-av lg" style="background:${Chat.colorOf(g.id)}">${esc((g.name || '?').trim()[0].toUpperCase())}</div>`}<div class="mid"><div class="top"><b dir="auto">${esc(g.name)}</b><small>${tf('nMembers', { n: num(+g.members) })}</small></div><div class="bot"><span dir="auto">${esc(line)}</span>${+c.unread ? `<b class="un">${num(+c.unread)}</b>` : ''}</div></div></div>`; }).join('') : `<p class="mut" style="margin:0;padding:4px 4px 12px">${t('noGroups')}</p>`}
    ${tgRow('g-new', '', 'plus', '#34A853', t('groupNew'))}${tgRow('rk-open', 'groups', 'trophy', '#E0932F', t('rkT'))}</div>
   ${S.gNew ? `<div class="card col c-purple"><h3>${t('groupNew')}</h3><input id="gName" class="txt" maxlength="40" placeholder="${t('groupName')}" aria-label="${t('groupName')}"><textarea id="gAbout" class="txt" rows="2" maxlength="300" placeholder="${t('groupAbout')}" aria-label="${t('groupAbout')}"></textarea>
     <select id="gVis" class="txt" aria-label="${t('groupVis')}"><option value="invite">${t('gInvite')}</option>${isYoung() ? '' : `<option value="public">${t('gPublic')}</option>`}</select><div class="mut">${t('groupVisHint')}</div>
     <button class="btn" data-a="g-create">${t('groupCreate')}</button></div>` : ''}
   <div class="card col"><h3>${ic('link', 20)} ${t('gJoinCodeT')}</h3><div class="row"><input id="gCode" class="txt grow" dir="ltr" maxlength="200" autocapitalize="characters" placeholder="${t('gCodeHint')}" aria-label="${t('gCodeHint')}"><button class="btn" data-a="g-code-look">${t('joinG')}</button></div></div>
   ${isYoung() ? '' : `<div class="card col"><h3>${t('findGroups')}</h3><div class="row"><input id="gQ" class="txt grow" placeholder="${t('groupSearchHint')}" aria-label="${t('findGroups')}"><button class="btn" data-a="g-search" aria-label="${t('findGroups')}">${ic('search', 18)}</button></div>
     ${S.gFound ? (S.gFound.length ? S.gFound.map((g) => `<div class="row" style="padding:8px 0"><div class="grow"><b>${esc(g.name)}</b><div class="mut">${tf('nMembers', { n: num(+g.members) })}${g.about ? ' · ' + esc(g.about) : ''}</div></div>${g.joined ? `<span class="pill c-green">${t('joinedCh')}</span>` : `<button class="btn sm" data-a="g-join" data-v="${esc(g.id)}">${t('joinG')}</button>`}</div>`).join('') : `<div class="mut">${t('searchNone')}</div>`) : ''}</div>`}`;
}
function vGroupLink(g) { const c = S.gLink && S.gLink[g.id];
  return `<div class="card col c-sky" style="gap:8px"><h3>${ic('link', 20)} ${t('gLinkT')}</h3><p class="mut" style="margin:0">${t(isYoung() ? 'gLinkHintYoung' : 'gLinkHint')}</p>
   ${c ? `<div class="tint" dir="ltr" style="font-weight:800;overflow-wrap:anywhere;text-align:start">${esc(groupLinkUrl(c))}</div><div class="mut">${t('gCodeIs')} <b dir="ltr">${esc(c)}</b></div>
   <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-a="g-link-share">${ic('share', 16)}${t('share')}</button><button class="btn sm soft" data-a="g-link-copy">${ic('copy', 16)}${t('copy')}</button>${g.role !== 'member' ? `<button class="btn sm soft" data-a="g-link-new">${t('gLinkRenew')}</button>` : ''}</div>` : `<div class="col" style="gap:8px"><div class="skel" style="width:60%"></div><div class="skel"></div></div>`}</div>`; }
function vGroup() {
  const g = (Array.isArray(S.groups) ? S.groups : []).find((x) => x.id === S.group); if (!g) return '';
  const tab = (k) => `<button role="tab" aria-selected="${S.gTab === k}" class="${S.gTab === k ? 'on' : ''}" data-a="g-tab" data-v="${k}">${t('gTab_' + k)}</button>`, admin = g.role !== 'member';
  const M = Array.isArray(S.gMembers) ? S.gMembers : [], F = (Array.isArray(S.friends) ? S.friends : []).filter((f) => !M.some((m) => m.user_id === f.user_id));
  let body = '';
  if (S.gTab === 'feed') body = vFeed(g.id); else if (S.gTab === 'rank') body = vGRank();
  else body = `<div class="card col tg-list" style="gap:0;padding:4px 14px">${M.map((m) => `<div class="row" style="padding:8px 0;border-bottom:1.5px solid var(--line)"><button class="row grow" data-a="${m.user_id === D.cloud.uid ? 'noop' : 'ppl-open'}" data-v="${esc(m.user_id)}" data-n="${esc(m.name)}" style="gap:10px;background:none;border:0;padding:0;text-align:start;color:inherit;font:inherit;min-width:0">${face(m.user_id, m.name)}<div class="grow" style="min-width:0"><b dir="auto">${esc(m.name)}</b><div class="mut">${m.role === 'member' ? '' : `<b style="color:#34A853;font-weight:600">${t('role_' + m.role)}</b>${m.handle ? ' · ' : ''}`}${m.handle ? '<bdi dir="ltr">@' + esc(m.handle) + '</bdi>' : ''}</div></div></button>
     ${admin && m.role !== 'owner' && m.user_id !== D.cloud.uid ? `${g.role === 'owner' ? `<button class="btn sm soft" data-a="g-admin" data-v="${esc(m.user_id)}" data-k="${m.role === 'admin' ? '0' : '1'}">${t(m.role === 'admin' ? 'gUnadmin' : 'gMakeAdmin')}</button>` : ''}<button class="icon" data-a="g-kick" data-v="${esc(m.user_id)}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('x', 16)}</button>` : ''}</div>`).join('')}</div>
    <div class="card col"><h3>${t('gInviteFriends')}</h3>${F.length ? F.map((f) => `<div class="row" style="padding:6px 0"><b class="grow">${esc(f.name)}</b><button class="btn sm" data-a="g-invite" data-v="${esc(f.user_id)}">${t('inviteBtn')}</button></div>`).join('') : `<div class="mut">${t('gNoFriendsToInvite')}</div>`}</div>${vGroupLink(g)}
    ${S.gLeaveAsk ? `<button class="btn c-pink" data-a="g-leave">${t('removeSure')}</button>` : `<button class="btn line" data-a="g-leave-ask">${t('gLeave')}</button>`}`;
  const sq = (a, v, i, l) => `<button data-a="${a}" data-v="${esc(v)}">${ic(i, 24)}<span>${l}</span></button>`;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-green tgi" style="background:transparent">
   <div class="tgi-h"><button class="icon" data-a="g-close" aria-label="${t('close')}">${ic('back', 22)}</button>${okAv(g.avatar) ? `<img class="tg-av" src="${g.avatar}" alt="">` : `<div class="tg-av" style="background:${Chat.colorOf(g.id)}">${esc((g.name || '?').trim()[0].toUpperCase())}</div>`}<h2 dir="auto">${esc(g.name)}</h2><div class="mut">${tf('nMembers', { n: num(+g.members) })}</div>${g.about ? `<p dir="auto">${esc(g.about)}</p>` : ''}</div>
   <div class="tgsq">${sq('g-chat', '', 'chat', t('openChat'))}${sq('chx-new', g.id, 'flag', t('chShort'))}${sq('gp-open', g.id, 'globe', t('gpT'))}</div>
   <div class="ptabs" role="tablist">${tab('members')}${tab('feed')}${tab('rank')}</div>${body}</div></div>`;
}
// Friends and Guardians: find people by Breath ID (or name, adults only), send requests, answer them.
// how I stand to somebody: friend (both ways, or a request was accepted), follow, sent, received, none
function relOf(id) { const G = S.page && S.page.user_id === id ? S.page : null, L = (x) => Array.isArray(x) ? x : [], F = L(S.friends).find((x) => x.user_id === id), R = L(S.reqs).filter((r) => r.other === id && r.kind === 'friend'); if (G && G.rel) return G.rel;
  return F || (S.prof && S.prof.user_id === id && S.prof.friend) ? 'friend' : R.some((r) => r.incoming) ? 'received' : R.length ? 'sent' : G && G.i_follow ? 'follow' : 'none'; }
const followBtn = (id, rel, cls) => `<button class="btn ${cls || 'sm'} ${rel === 'none' ? '' : 'soft'}" data-a="pg-follow" data-v="${esc(id)}" data-r="${rel}">${ic({ none: 'plus', sent: 'clock' }[rel] || 'check', cls === 'grow' ? 18 : 16)}${t({ sent: 'reqSent', follow: 'isFriend', friend: 'isFriend' }[rel] || 'reqFriend')}</button>`;
// somebody asks to be my friend: only my page, or my activities too
const reqYes = (r, cls) => r.kind === 'friend' ? `<button class="btn ${cls}" data-a="req-yes" data-v="${esc(r.id)}">${t('yesFriend')}</button><button class="btn ${cls} soft" data-a="req-yes" data-v="${esc(r.id)}" data-g="${esc(r.other)}">${ic('shield', 16)}${t('addBoth')}</button>` : `<button class="btn ${cls}" data-a="req-yes" data-v="${esc(r.id)}">${t('acceptBtn')}</button>`;
const REQ_T = { friend: 'reqFriend', guard_you: 'reqGuardYou', guard_me: 'reqGuardMe' };
function vPeople() {
  if (!Cloud.enabled) return `<div class="card col c-pink"><h3>${t('friends')}</h3><p class="mut" style="margin:0">${t('liveSoon')}</p></div>`;
  if (Cloud.needsNew()) return `<div class="card col c-sun"><h3>${t('signedOutT')}</h3><p style="margin:0;line-height:1.7">${t('signedOutHint')}</p><button class="btn" data-a="login-open">${ic('mail', 18)}${t('signedIn')}</button>${S.newSure ? `<div class="tint">${t('signedOutQ')}</div>` : ''}<button class="btn line" data-a="${S.newSure ? 'cloud-new' : 'cloud-new-q'}">${t('signedOutBtn')}</button></div>`;
  const F = Array.isArray(S.friends) ? S.friends : [], R = Array.isArray(S.reqs) ? S.reqs : [], inc = R.filter((r) => r.incoming), out = R.filter((r) => !r.incoming);
  const rel = (x) => x.relation === 'received' ? `<button class="btn sm" data-a="ppl-open" data-v="${esc(x.user_id)}">${t('reqAnswer')}</button>` : followBtn(x.user_id, x.relation || 'none');
  // Telegram-style contact rows: round photo or coloured initial, name, @ID
  const who = (x, tags) => `${Chat.avatar(x.avatar, x.name, x.user_id || x.other)}<div class="grow" style="min-width:0"><b dir="auto" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:${D.lang === 'fa' ? 'right' : 'left'}">${esc(x.name)}</b><div class="mut" dir="ltr" style="text-align:${D.lang === 'fa' ? 'right' : 'left'};font-size:13.5px">${x.handle ? '@' + esc(x.handle) : ''}</div>${tags ? `<div class="row wrap ptag">${tags}</div>` : ''}</div>`;   // what we are to each other stands under the name, never beside it (his picture of 2026-12-27: two of them covered the name)
  return `<div class="card col c-pink"><div class="row" style="gap:6px"><h3>${t('friends')}</h3>${ib('friends')}</div>
   <div class="row between" style="gap:8px;flex-wrap:wrap"><div><div class="mut">${t('myBreathId')}</div><b dir="ltr" style="font-size:18px">@${esc(D.cloud.handle || '…')}</b></div>
    <div class="row" style="gap:6px"><button class="btn sm soft" data-a="id-edit">${ic('edit', 16)}${t('edit')}</button><button class="btn sm" data-a="id-share">${ic('share', 16)}${t('share')}</button></div></div>
   ${S.idEdit ? `<div class="row"><input id="idInput" class="txt grow" dir="ltr" maxlength="20" value="${esc(D.cloud.handle || '')}" autocapitalize="none" aria-label="${t('myBreathId')}"><button class="btn" data-a="id-save">${t('save')}</button></div><div class="mut">${S.idMsg ? esc(S.idMsg) : t('idRules')}</div>` : ''}
   <div class="row"><input id="pplQ" class="txt grow" placeholder="${t(isYoung() ? 'searchHintYoung' : 'searchHint')}" value="${esc(S.pplQ || '')}" autocapitalize="none" aria-label="${t('searchPeople')}"><button class="btn" data-a="ppl-search" aria-label="${t('searchPeople')}" ${S.pplBusy ? 'disabled' : ''}>${S.pplBusy ? '…' : ic('search', 18)}</button></div>
   ${conRow()}
   ${S.found ? (S.found.length ? `<div class="col" style="gap:0">${S.found.map((x) => `<div class="row" style="padding:8px 0;border-bottom:1.5px solid var(--line)"><button class="row grow" data-a="ppl-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" style="min-height:48px;min-width:0;text-align:start">${who(x)}</button>${rel(x)}</div>`).join('')}</div>` : `<div class="mut">${t('searchNone')}</div>`) : ''}
   ${inc.length ? `<b style="margin-top:6px">${t('reqIncoming')} (${num(inc.length)})</b>${inc.map((r) => `<div class="tint col" style="gap:8px"><div class="row">${who(r)}</div><div>${t(REQ_T[r.kind] + 'In')}</div>
     <div class="row" style="gap:8px;flex-wrap:wrap">${reqYes(r, 'sm')}<button class="btn sm soft" data-a="req-no" data-v="${esc(r.id)}">${t('decline')}</button></div></div>`).join('')}` : ''}
   ${out.length ? `<b style="margin-top:6px">${t('reqOutgoing')}</b>${out.map((r) => `<div class="row" style="padding:6px 0">${who(r)}<span class="mut">${t(REQ_T[r.kind])}</span><button class="icon" data-a="req-cancel" data-v="${esc(r.id)}" aria-label="${t('cancel')}" style="width:40px;height:40px;background:var(--line);color:var(--mut)">${ic('x', 16)}</button></div>`).join('')}` : ''}
   <b style="margin-top:6px">${t('myFriends')} (${num(F.length)})</b>
   ${F.length ? `<div class="col tg-list" style="gap:0">${F.map((x) => `<div class="r" data-a="ppl-open" data-v="${esc(x.user_id)}" role="button" tabindex="0">${who(x, (x.guards_me ? `<span class="pill c-purple">${t('tagGuardsMe')}</span>` : '') + (x.i_guard ? `<span class="pill c-sky">${t('tagIGuard')}</span>` : ''))}<button class="icon" data-a="dm-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" aria-label="${t('sendMsg')}" style="width:40px;height:40px;background:none;color:#34A853">${ic('chat', 20)}</button></div>`).join('')}</div>` : `<p class="mut" style="margin:0">${t('noFriends')}</p>`}</div>`;
}
// pages of people and groups that can be followed: Social, +, Pages to follow
function vPages() { const L = S.pagesL, me = isYoung() ? 'pgYoung' : D.profile.age ? '' : 'fwAge';
  if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
  if (me) return `<div class="card col c-sun"><p style="margin:0;line-height:1.7">${tf(me, { name: '' })}</p>${me === 'fwAge' ? `<button class="btn" data-a="edit-ob">${t('fwAgeB')}</button>` : ''}</div>`;
  const row = (x, i) => `<div class="row" style="padding:10px 0;border-bottom:1.5px solid var(--line)"><button class="row grow" data-a="${x.sort === 'group' ? 'gp-open' : 'ppl-open'}" data-v="${esc(x.id)}" data-n="${esc(x.name)}" style="min-height:48px;text-align:start;min-width:0">${x.sort === 'group' ? gAv(x) : Chat.avatar(x.avatar, x.name, x.id)}<div class="grow" style="min-width:0"><b dir="auto">${esc(x.name)}</b><div class="mut" style="font-size:13.5px">${[x.sort === 'group' ? t('pgGroup') + (x.city ? ' · <bdi>' + esc(x.city) + '</bdi>' : '') : x.handle ? `<bdi dir="ltr">@${esc(x.handle)}</bdi>` : t('pgPerson'), tf(x.sort === 'group' ? 'gpFollowers' : 'nFriends', { n: num(+x.followers || 0) })].join(' · ')}</div></div></button><button class="btn sm${x.i_follow ? ' soft' : ''}" data-a="pgs-follow" data-v="${i}" aria-pressed="${!!x.i_follow}">${ic(x.i_follow ? 'check' : 'plus', 16)}${t(x.sort === 'group' ? (x.i_follow ? 'following1' : 'followBtn') : x.i_follow ? 'isFriend' : 'reqFriend')}</button></div>`;
  return `<div class="card col"><p class="mut" style="margin:0;line-height:1.7">${t('pgsH')}</p><div class="row"><input id="pgsQ" class="txt grow" type="search" enterkeyhint="search" maxlength="40" value="${esc(S.pagesQ || '')}" placeholder="${t('pgsPh')}" aria-label="${t('pgsPh')}"><button class="btn" data-a="pgs-find" aria-label="${t('pgsPh')}">${ic('search', 18)}</button></div>
   ${L == null || L === 'loading' ? '<div class="skel"></div><div class="skel"></div>' : L === 'old' ? `<div class="tint c-sun">${t('gpServer')}</div>` : L === 'error' ? `<div class="tint c-sun">${t('cloudErr')}</div>` : L.length ? `<div class="col" style="gap:0">${L.map(row).join('')}</div>` : `<div class="mut">${t(S.pagesQ ? 'searchNone' : 'pgsNone')}</div>`}</div>`; }
async function loadPages() { const el = document.getElementById('pgsQ'); if (el) S.pagesQ = el.value.trim(); const q = S.pagesQ || ''; if (!Array.isArray(S.pagesL)) S.pagesL = 'loading'; render(true); let L;
  try { L = (await Cloud.pagesFind(q)) || []; } catch (e) { L = /404|find the function/i.test(String(e.message)) || e.status === 404 ? 'old' : 'error'; } if (q !== (S.pagesQ || '')) return; S.pagesL = L; if (S.screen === 'together' && S.togTab === 'pages') render(true); }
// ---------- posts of a page as a puzzle (owner, 2026-12-25): 4, 3 or 2 in a row, or one below the other; two fingers or the buttons change it, the phone remembers ----------
const gridN = () => Math.max(1, Math.min(4, D.settings.gridN || 3));
const postTile = (x, mine) => { const o = x.orig && !x.orig.gone ? x.orig : x, K = KINDS[o.kind]; return `<button class="gt${o.photo || okRoute(o.route) ? '' : ' flat k-' + (o.kind || 'walk')}" data-a="post-open" data-v="${esc(x.id)}" aria-label="${K ? t(o.kind) + ' ' + num(+o.km || 0, 1) + ' ' + t('km') : t('postTitle')}, ${lastSeen(x.created_at)}">${o.photo && !(okRoute(o.route) && !(+(o.extra || {}).ra > 0)) ? pmImg(o.photo) : okRoute(o.route) ? rMap(o.route, o.kind, (o.extra || {}).nomap, (o.extra || {}).sk) : ic(K ? K.ic : 'leaf', 40)}${x.orig ? `<i class="tr">${ic('repost', 16)}</i>` : mine && x.visibility && x.visibility !== 'friends' ? `<i class="tr">${ic(VIS_IC[x.visibility], 16)}</i>` : ''}${K ? `<em>${num(+o.km || 0, 1)} ${t('km')}</em>` : ''}</button>`; };
function postGrid(L, mine, first) { const n = gridN(), b = (d, i, off) => `<button class="icon" data-a="pg-zoom" data-v="${d}" aria-label="${t(d > 0 ? 'pgIn' : 'pgOut')}" ${off ? 'disabled' : ''}>${ic(i, 22)}</button>`;
  return `<div class="pgbar"><span>${t(n === 1 ? 'pgOne' : 'pgHint')}</span>${b(-1, 'zoomout', n === 4)}${b(1, 'zoomin', n === 1)}</div><div class="${n === 1 ? 'pgl' : 'pgr g' + n}" data-pz="1">${n === 1 ? L.map((x) => postCard(x)).join('') : (first || '') + L.map((x) => postTile(x, mine)).join('')}</div>`; }
function gridZoom(d) { const n = gridN(), m = Math.max(1, Math.min(4, n - d)); if (m === n) return; const s = document.querySelector('.ov .scr'), g = document.querySelector('[data-pz]'), top = g ? g.getBoundingClientRect().top : 0; D.settings.gridN = m; save(); haptic('light'); render(true);
  const h = document.querySelector('[data-pz]'), sc = h && h.closest('.scr'); if (h) { h.classList.add(d > 0 ? 'pin' : 'pout'); if (sc && s && top < 0) sc.scrollTop += h.getBoundingClientRect().top - 60; } }
{ let d0 = 0, r = 1, el = null; const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  app.addEventListener('touchstart', (e) => { const g = e.touches.length === 2 && e.target.closest && !e.target.closest('.pmw') && e.target.closest('[data-pz]'); if (!g) return; el = g; d0 = dist(e); r = 1; const b = g.getBoundingClientRect(); g.style.transformOrigin = `${(e.touches[0].clientX + e.touches[1].clientX) / 2 - b.left}px ${(e.touches[0].clientY + e.touches[1].clientY) / 2 - b.top}px`; }, { passive: true });
  app.addEventListener('touchmove', (e) => { if (!el || e.touches.length !== 2) return; e.preventDefault(); r = dist(e) / Math.max(1, d0); el.style.transform = `scale(${Math.max(0.8, Math.min(1.3, 1 + (r - 1) * 0.6)).toFixed(3)})`; }, { passive: false });
  const end = () => { if (!el) return; el.style.transform = ''; el = null; if (r > 1.2) gridZoom(1); else if (r < 0.83) gridZoom(-1); }; app.addEventListener('touchend', end); app.addEventListener('touchcancel', () => { r = 1; end(); }); }
// Actions for one person (from search results or the friends list)
function vPerson() {
  const mine = S.person === D.cloud.uid, G = S.page, id = S.person, F = (Array.isArray(S.friends) ? S.friends : []).find((x) => x.user_id === id), Fd = (S.found || []).find((x) => x.user_id === id);
  const Pv = S.prof && S.prof.user_id === id && !S.prof.err && !S.prof.none ? S.prof : null;
  const p = Object.assign({ name: S.personName || '?' }, Pv || {}, Fd || {}, F || {}, G || {}, Pv && Pv.avatar ? { avatar: Pv.avatar } : {}, mine && okAv(mainPhoto()) ? { avatar: mainPhoto() } : {});
  const R = (Array.isArray(S.reqs) ? S.reqs : []).filter((r) => r.other === id), inc = R.find((r) => r.incoming);
  const b = (a, label, cls) => `<button class="btn ${cls || 'soft'}" data-a="${a}" data-v="${esc(id)}">${label}</button>`;
  const iGuard = !!((F && F.i_guard) || (Pv && Pv.i_guard)), guardsMe = !!((F && F.guards_me) || (Pv && Pv.guards_me)), isF = !!(F || (Pv && Pv.friend)), linked = isF || iGuard || guardsMe;
  const phone = Pv && Pv.phone ? String(Pv.phone) : '', digits = phone.replace(/[^0-9]/g, '');
  const tags = [guardsMe ? `<span class="pill c-purple">${t('tagGuardsMe')}</span>` : '', iGuard ? `<span class="pill c-sky">${t('tagIGuard')}</span>` : ''].join('');
  const tile = (v, l, k) => v == null ? '' : `<button data-a="why" data-v="${k}" class="tint col" style="gap:2px;align-items:center;padding:10px 6px"><b style="font-size:18px">${v}</b><span class="mut" style="font-size:12px;text-align:center">${l}</span></button>`;
  const gW = S.gg && S.gg.id === id && S.gg.d && Array.isArray(S.gg.d.ways) ? S.gg.d.ways : [], A = Array.isArray(S.profActs) ? gW.length ? gW.concat(S.profActs).sort((x, y) => (x.started_at < y.started_at ? 1 : -1)) : S.profActs : null;
  const apx = (A || []).some((x) => x.estimated) ? '≈ ' : '', hasStats = Pv && (Pv.total_pts != null || Pv.activities != null);
  const profErr = S.prof && S.prof.err ? `<div class="tint c-sun row" style="gap:8px"><span class="grow">${t('profErr')}</span><button class="btn sm" data-a="ppl-open" data-v="${esc(id)}" data-n="${esc(p.name)}">${t('tryAgain')}</button></div>` : '';
  const stats = !iGuard ? '' : !S.prof ? '<div class="col" style="gap:8px"><div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:80%"></div></div>' : hasStats ? `<b>${t('pStats')}</b><div class="g3" style="gap:8px">${[
      tile(Pv.week_km != null ? apx + num(+Pv.week_km, 1) : null, t('pWeek'), 'km'), tile(Pv.total_km != null ? apx + num(+Pv.total_km, 1) : null, t('pTotal'), 'km'), tile(num(+Pv.total_pts || 0), t('pPts'), 'points'),
      tile(apx + num(+Pv.total_co2 || 0, 1), t('pCo2'), 'co2'), tile(num(+Pv.active_days_30 || 0), t('pDays'), 'days'), tile(num(+Pv.activities || 0), t('pActs'), 'acts')].join('')}</div>`
    : Pv ? `<div class="mut">${tf('statsHidden', { name: esc(p.name) })}</div>` : profErr;
  // two choices (owner, 2026-12-24): a friend sees my page, a friend and Guardian also sees my activities. A public page is added at once, a private one is asked
  const rel = mine ? '' : relOf(id), pub = !!(G && G.public);
  const flwAsk = mine ? (G && !G.public && !isYoung() ? `<div class="tint c-sky row" style="gap:10px"><div class="grow">${t('fwMine')}</div><button class="btn sm" data-a="page-edit">${t('fwMineB')}</button></div>` : '')
    : S.unfriendAsk === id ? `<div class="tint c-sun col" style="gap:8px"><div>${tf('unfAsk', { name: `<bdi>${esc(p.name)}</bdi>` })}</div><div class="row" style="gap:8px"><button class="btn sm" data-a="pg-follow" data-v="${esc(id)}" data-yes="1">${t('unfYes')}</button><button class="btn sm soft" data-a="unf-no">${t('unfNo')}</button></div></div>`
    : S.prof && ['none', 'sent', 'follow'].includes(rel) ? `<div class="mut" style="line-height:1.6">${tf(rel === 'sent' ? 'fwSent' : rel === 'follow' ? 'fwOne' : pub && !isYoung() && D.profile.age ? 'fwPub' : 'fwPriv', { name: `<bdi>${esc(p.name)}</bdi>` })}</div>` : '';
  const flw = mine || rel === 'received' ? '' : followBtn(id, rel, 'grow') + (rel === 'none' && !guardsMe && !R.some((x) => !x.incoming && x.kind === 'guard_me') ? `<button class="btn soft grow" data-a="pg-guard" data-v="${esc(id)}">${ic('shield', 18)}${t('addBoth')}</button>` : '');
  const contact = mine ? `<div class="row" style="gap:8px"><button class="btn soft grow" data-a="page-edit">${ic('edit', 18)}${t('pageEdit')}</button><button class="btn soft grow" data-a="page-share">${ic('share', 18)}${t('pageShare')}</button></div>` : linked ? `<div class="row wbtn">${flw}
      <button class="btn grow" data-a="dm-open" data-v="${esc(id)}" data-n="${esc(p.name)}">${ic('chat', 18)}${t('sendMsg')}</button>
      ${phone ? `<a class="btn soft" href="tel:${esc(phone.replace(/[^0-9+]/g, ''))}">${ic('call', 18)}${t('callBtn')}</a>${digits.length >= 8 ? `<a class="btn soft" href="https://wa.me/${digits}" target="_blank" rel="noopener">${ic('chat', 18)}WhatsApp</a>` : ''}` : ''}
      ${b('cheer-open', ic('heart', 18) + t('sendCheer')).replace('data-v=', `data-n="${esc(p.name)}" data-v=`)}</div>` : flw ? `<div class="row wbtn">${flw}</div>` : '';
  const guard = iGuard ? `<div class="tint col" style="gap:8px"><b>${tf('guardTools', { name: esc(p.name) })}</b><div class="mut">${t('guardToolsHint')}</div>${vGuardGarden({ id, name: p.name })}
      ${Pv && Pv.week_km != null ? `<div>${tf('guardWeek', { km: num(+Pv.week_km, 1) })}</div>` : ''}
      <div class="row" style="gap:8px;flex-wrap:wrap">${S.nudged === id ? `<span class="pill c-green">${ic('check', 14)}${t('nudgeSent')}</span>` : `<button class="btn sm" data-a="nudge" data-v="${esc(id)}">${ic('nudge', 16)}${t('nudgeBtn')}</button>`}${[['water', 'glass'], ['sit', 'chair']].map(([w, i2]) => S.nudged2 === id + w ? `<span class="pill c-green">${ic('check', 14)}${t('nudgeSent')}</span>` : `<button class="btn sm soft" data-a="nudge-care" data-v="${esc(id)}" data-w="${w}">${ic(i2, 16)}${t('nudge_' + w)}</button>`).join('')}
       <button class="btn sm soft" data-a="chx-with" data-v="${esc(id)}">${ic('walk', 16)}${t('walkTogether')}</button></div></div>`
    : linked ? `<button class="btn soft" data-a="chx-with" data-v="${esc(id)}">${ic('walk', 18)}${t('walkTogether')}</button>` : '';
  const askIn = inc ? `<div class="tint">${t(REQ_T[inc.kind] + 'In')}</div><div class="row wbtn">${reqYes(inc, 'grow')}</div>` : '';
  const askOut = `<div class="row wrap" style="gap:8px">
   ${R.filter((r) => !r.incoming && r.kind !== 'friend').map((r) => `<div class="tint row" style="gap:10px;width:100%">${ic('clock', 18)}<span class="grow">${t(REQ_T[r.kind])}: ${t('reqSent')}</span><button class="btn sm line" data-a="req-cancel" data-v="${esc(r.id)}">${t('cancel')}</button></div>`).join('')}
   ${rel !== 'none' && !guardsMe && !inc && !R.some((r) => !r.incoming && r.kind === 'guard_me') ? b('ppl-req-guardme', t('reqGuardMe'), 'sm soft grow') : ''}
   ${!iGuard && !R.some((r) => !r.incoming && r.kind === 'guard_you') ? b('ppl-req-guardyou', t('reqGuardYou'), 'sm soft grow') : ''}</div>`;
  const more = `<button class="btn line" data-a="prof-report" data-v="${esc(id)}">${ic('flag', 18)}${t('repPage')}</button>${guardsMe || iGuard ? b('live-rm-yes', t('endGuardian')) : ''}
   ${S.blockAsk === id ? `<div class="mut">${t('blockHint')}</div>` + b('ppl-block', t('blockSure'), 'c-pink') : b('ppl-block-ask', t('block'), 'line')}`;
  const GP = G && Array.isArray(G.photos) ? G.photos : [];
  const big = GP.length ? `<button data-a="view" data-g="page" data-i="0" aria-label="${esc(tf('photoOf', { n: p.name }))}" class="bigav">${pmImg(GP[0])}</button>` : okAv(p.avatar) ? `<button data-a="av-zoom" aria-label="${esc(tf('photoOf', { n: p.name }))}" style="border:0;padding:0;background:none;border-radius:50%;cursor:zoom-in"><img class="av" src="${p.avatar}" alt="" style="width:88px;height:88px;border-radius:50%;object-fit:cover"></button>`
    : `<div aria-hidden="true" style="width:88px;height:88px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:900;color:#fff;background:var(--green-d)">${esc((p.name || '?').slice(0, 1).toUpperCase())}</div>`;
  const days = []; for (let i = 0; i < 14; i++) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); const k = dk(d.getTime()), L = (A || []).filter((x) => dk(new Date(x.started_at).getTime()) === k); days.push({ k, ts: d.getTime(), km: sum(L, (x) => +x.km), n: L.length, L }); }
  const mxD = Math.max(1, ...days.map((d) => d.km));
  const sel = days.find((d) => d.k === S.pDay), gSt = (d) => iGuard && S.gg && S.gg.id === id && S.gg.d && S.gg.d.steps ? +S.gg.d.steps[d.k] || 0 : 0;
  if (A) setTimeout(() => { const b = document.getElementById('pdays'); if (b && !b.dataset.s) { b.dataset.s = 1; b.scrollLeft = document.documentElement.dir === 'rtl' ? -b.scrollWidth : b.scrollWidth; } }, 0);
  const fRow = (x) => { const K = KINDS[x.kind] || KINDS.walk; return `<div class="row c-${K.c}" style="padding:10px 0;border-bottom:1.5px solid var(--line)"><div class="icon k-${x.kind}" style="width:40px;height:40px;color:#fff">${ic(K.ic, 18)}</div><div class="grow"><b>${t(x.kind)}</b><div class="mut">${new Date(x.started_at).toLocaleString(LOC(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${num(Math.max(1, Math.round(x.seconds / 60)))} ${t('uMin')}</div></div><b style="white-space:nowrap">${x.estimated ? '≈ ' : ''}${num(+x.km, 1)} ${t('km')}</b></div>`; };
  const daysHtml = !iGuard || !hasStats || !A ? '' : `<div class="card col" style="gap:10px"><b>${t('pDays14')}</b>
     <div class="hrow" id="pdays">${days.slice().reverse().map((d) => `<button class="dchip${S.pDay === d.k ? ' on' : ''}${d.n || gSt(d) ? '' : ' no'}" data-a="p-day" data-v="${d.k}" aria-label="${esc(new Date(d.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}: ${num(d.km, 1)} ${t('km')}${gSt(d) ? ', ' + num(gSt(d)) + ' ' + t('steps') : ''}"><span>${new Date(d.ts).toLocaleDateString(LOC(), { weekday: 'short' })}</span><b>${num(new Date(d.ts).getDate())}</b><i style="height:${d.n ? Math.max(4, Math.round(d.km / mxD * 26)) : 2}px"></i><span>${d.n ? num(d.km, 1) : gSt(d) ? ic('walk', 13) : '–'}</span></button>`).join('')}</div>
     ${sel ? (sel.L.length ? sel.L.map(fRow).join('') : `<div class="mut">${t('pDayNone')}</div>`) : ''}</div>
    <div class="card col" style="gap:0"><b style="margin-bottom:6px">${t('pRecent')}</b>${A.length ? A.slice(0, 8).map(fRow).join('') : `<div class="mut">${t('pNoActs')}</div>`}</div>`;
  const PP = S.profPosts, cnt = (v, l, a) => `<${a ? `button data-a="fl-open" data-v="${a}"` : 'div'} class="cnt"><b>${v == null ? '–' : num(v)}</b><span>${l}</span></${a ? 'button' : 'div'}>`;
  const grid = PP == null ? `<div class="pgr g${gridN()}">${'<div class="skel" style="aspect-ratio:1;border-radius:0"></div>'.repeat(6)}</div>` : PP.length ? postGrid(PP, mine, mine ? `<button class="gt add" data-a="new-post" aria-label="${t('newPost')}">${ic('plus', 40)}</button>` : '') + moreBtn(PP, 'page') : `<div class="col" style="align-items:center;text-align:center;padding:26px 20px;gap:8px;color:var(--mut)">${ic(!linked && !mine && !(G && G.public) ? 'lock' : 'camera', 40)}${mine ? `<button class="btn" data-a="new-post">${ic('plus', 18)}${t('newPost')}</button>` : ''}<div>${mine ? t('pageEmptyMe') : !linked && !(G && G.public) ? tf('pagePrivate', { name: esc(p.name) }) : t('noPostsYet')}</div></div>`;
  return `<div class="ov ig" style="background:var(--card)"><div class="scr c-green" style="background:transparent">
   <div class="row between"><button class="icon" data-a="ppl-close" aria-label="${t('back')}">${ic('back', 20)}</button><b dir="ltr">${p.handle ? '@' + esc(p.handle) : t('profileT')}</b>${mine ? '<span style="width:44px"></span>' : `<button class="icon" data-a="prof-more" aria-label="${t('moreOpts')}" aria-expanded="${!!S.personMore}" style="background:var(--card)">${ic('dots', 20)}</button>`}</div>
   ${S.personMore && !mine ? `<div class="card col" style="gap:10px">${more}</div>` : ''}
   <div class="row" style="gap:18px">${big}<div class="row grow" style="justify-content:space-around;gap:4px">${cnt(G ? +G.posts : PP && PP.length, t('cPosts'))}${cnt(G && (G.friends != null ? G.friends : G.followers), t('friends'), mine ? 'friends' : '')}</div></div>
   <div class="col" style="gap:6px"><h2 style="font-size:20px" dir="auto">${esc(p.name)}</h2>${p.bio ? `<div dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.bio)}</div>` : ''}
    ${G && +G.km ? `<div class="mut">${ic('leaf', 14)} ${tf('pageEarth', { km: num(+G.km, 1), co2: num(+G.co2, 1) })}</div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap">${mine && G ? `<span class="pill">${ic(G.public ? 'globe' : 'lock', 14)}${t(G.public ? 'pageIsPub' : 'pageIsPriv')}</span>` : tags}</div></div>
   ${mine && G && G.suspended_until ? `<div class="tint c-pink">${tf('suspendedMe', { d: new Date(G.suspended_until).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }) })}</div>` : ''}
   ${contact}${flwAsk}${mine ? '' : askIn + profErr}
   ${mine || (!linked && !askOut.includes('data-a')) ? '' : `<button class="pfold" data-a="p-open" aria-expanded="${!!S.pOpen}">${ic(iGuard ? 'stats' : 'shield', 22)}<span class="grow">${tf(iGuard ? 'pFoldG' : 'pFold', { name: `<bdi>${esc(p.name)}</bdi>` })}</span>${ic('down', 20)}</button>${S.pOpen ? `<div class="col" style="gap:12px">${iGuard ? `${vGuardDay({ id, name: p.name }, sel || days[0])}<div class="card col" style="gap:10px">${stats}</div>${daysHtml}` : ''}${guard}${askOut}</div>` : ''}`}
   ${grid}</div>
   ${S.avZoom ? `<div class="ov" data-a="av-zoom-close" style="background:rgba(0,0,0,.92);justify-content:center;z-index:90">${GP.length ? `<div class="car" id="avCar">${GP.map((x) => `<div class="csl full">${pmImg(x, p.name)}</div>`).join('')}</div>${GP.length > 1 ? `<div class="mut" style="text-align:center;color:#fff;padding:12px">${tf('photosN', { n: num(GP.length) })}</div>` : ''}` : `<img src="${p.avatar}" alt="${esc(p.name)}" style="align-self:center;width:min(80vw,320px);border-radius:24px">`}<button class="icon" data-a="av-zoom-close" aria-label="${t('close')}" style="position:absolute;top:18px;inset-inline-end:18px;background:rgba(255,255,255,.15);color:#fff">${ic('x', 22)}</button></div>` : ''}</div>`;
}
const SOC_TABS = ['feed', 'chats', 'people', 'guard'];   // finding people and the Guardians belong to the first layer (his words, 2026-12-26)
const inReqs = () => (Array.isArray(S.reqs) ? S.reqs.filter((r) => r.incoming).length : 0), gInvN = () => (Array.isArray(S.gInvites) ? S.gInvites.length : 0);
function vTogether() {
  const P = D.profile, SE = D.settings, now = new Date(), ym = now.getFullYear() + '-' + now.getMonth(), monthKm = sum(D.acts.filter((a) => { const d = new Date(a.ts); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }), (a) => a.km), goal = 50, joined = !!(D.chJoined || {})[ym];
  const lastCheck = D.checkins.length ? lastSeen(D.checkins[D.checkins.length - 1]) : t('never');
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => new Date(2024, 0, 7 + d).toLocaleDateString(LOC(), { weekday: 'long' }));
  const sw = (a, on, label) => `<button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-a="${a}"><i></i></button>`;
  let live = '';
  if (Cloud.enabled) {
    const people = S.circle;
    live = `<div class="card col c-pink"><div class="row" style="gap:6px"><h3>${t('liveCircle')}</h3>${ib('live')}</div>
     ${SE.shareGuardian ? `<div class="row between" style="flex-wrap:wrap;gap:8px"><b style="font-size:24px;letter-spacing:3px;color:var(--pink-d)" dir="ltr">${esc(D.cloud.code || '········')}</b><div class="row" style="gap:6px"><button class="btn sm" data-a="share-code">${ic('share', 18)}${t('share')}</button><button class="btn sm soft" data-a="new-code">${t('newCode')}</button></div></div><p class="mut" style="margin:0">${t('codeHint')} ${t('newCodeHint')}</p>`
       : `<p style="margin:0">${t('consentText')}</p><button class="btn" data-a="consent">${t('consentBtn')}</button>`}
     <div class="row"><input id="joinCode" class="txt grow" maxlength="8" autocapitalize="characters" placeholder="ABCD2345" dir="ltr" aria-label="${t('addByCode')}"><button class="btn" data-a="join">${t('add')}</button></div>${S.joinMsg ? `<div class="mut" style="font-weight:700">${esc(S.joinMsg)}</div>` : ''}
     ${people && people.length ? people.map((x) => { const info = [t(x.role === 'member' ? 'roleYouSupport' : 'roleGuardian')].concat(x.week_km != null ? [num(x.week_km, 1) + ' ' + t('km')] : [], x.last_active ? [lastSeen(x.last_active)] : []).join(' · ');
       return `<div class="row" style="padding:8px 0"><div class="av sm" style="background:var(--pink)">${esc((x.name || '?')[0])}</div><button class="grow" data-a="ppl-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" style="border:0;background:none;color:inherit;font:inherit;text-align:start;min-height:44px;padding:0;cursor:pointer"><b>${esc(x.name)}</b><div class="mut">${info}</div></button>
       ${S.rmLive === x.user_id ? `<button class="btn sm c-pink" data-a="live-rm-yes" data-v="${esc(x.user_id)}">${t('removeSure')}</button><button class="btn sm soft" data-a="live-rm-no">${t('no')}</button>`
       : `<button class="btn sm soft" data-a="cheer-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" aria-label="${t('sendCheer')}">${ic('heart', 18)}</button><button class="icon" data-a="live-rm" data-v="${esc(x.user_id)}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('trash', 16)}</button>`}</div>`; }).join('') : ''}
     ${S.cheersIn && S.cheersIn.length ? `<b>${t('cheersIn')}</b>${S.cheersIn.slice(0, 3).map((c) => `<div class="mut">${esc(c.from_name)}: ${t('cheer' + c.kind)} · ${lastSeen(c.created_at)}</div>`).join('')}` : ''}
     <div class="col" style="gap:0"><b style="margin-top:6px">${t('guardSees')}</b>${['km', 'last', 'garden'].map((k) => `<div class="set"><span>${t('sees_' + k)}</span>${sw('sees-' + k, SE.sees[k], t('sees_' + k))}</div>`).join('')}</div></div>`;
  }
  return `<div class="scr s-pink c-pink${{ feed: ' ig feed', chats: ' tgl', people: ' soc', guard: ' soc', groups: ' tgl', challenges: ' tgw' }[S.togTab] || ''}">
  ${SOC_TABS.includes(S.togTab) ? `<div class="row between"><div class="row" style="gap:6px"><h2>${t('scrSocial')}</h2>${ib({ chats: 'chats', people: 'friends', guard: 'guardians' }[S.togTab] || 'feed')}</div><div class="row" style="gap:8px">${Cloud.enabled && D.cloud.uid ? `<button data-a="my-page" class="mypg" aria-label="${t('myPageB')}">${face(D.cloud.uid, D.profile.name)}</button>` : ''}${bellBtn()}<button class="icon" data-a="more" data-v="tog" aria-label="${t('moreT')}" style="position:relative;background:var(--card);color:var(--ink);width:44px;height:44px">${ic('plus', 22)}${gInvN() ? `<b class="badge">${num(gInvN())}</b>` : ''}</button></div></div>
  <div class="seg stabs" role="tablist">${SOC_TABS.map((k) => { const n = k === 'chats' ? Chat.unreadTotal() : k === 'people' ? inReqs() : k === 'guard' ? promL().filter((p) => !p.mine && p.running && !p.heard).length : 0; return `<button class="${S.togTab === k ? 'on' : ''}" data-a="tog-tab" data-v="${k}">${t('tog_' + k)}${n ? ` <b class="badge" style="position:static;display:inline-flex">${n > 99 ? '99+' : num(n)}</b>` : ''}</button>`; }).join('')}</div>` : moreHead('tog-tab', Cloud.enabled ? 'feed' : 'chats', t('tog_' + S.togTab), S.togTab === 'pages' ? 'pages' : '')}
  ${S.togTab === 'feed' ? vFeed() : S.togTab === 'chats' ? Chat.vChats() : S.togTab === 'groups' ? vGroups() : S.togTab === 'challenges' ? vChallenges() : S.togTab === 'pages' ? vPages() : S.togTab === 'guard' ? `${vGuardTop()}<h3 style="margin:8px 0 0">${t('prRest')}</h3>
  <div class="card col"><div class="row between"><div class="row" style="gap:6px"><h3>${t('myGuardians')}</h3>${ib('guardians')}</div><!-- people who follow my progress --><button class="btn sm soft" data-a="g-add" data-k="g">${ic('plus', 16)}${t('add')}</button></div>
   ${D.guardians.length ? `<div class="col" style="gap:0">${D.guardians.map((g) => personRow(g, 'g')).join('')}</div><button class="btn" data-a="send-all">${ic('send', 18)}${t('sendUpdateAll')}</button>`
     : myGuards().length ? myGuards().map((g) => `<button class="row" data-a="ppl-open" data-v="${esc(g.id)}" data-n="${esc(g.name)}" style="min-height:52px;text-align:start;gap:12px;color:var(--ink)">${Chat.avatar(null, g.name, g.id)}<b class="grow" dir="auto">${esc(g.name)}</b>${ic('chev', 18)}</button>`).join('') : `<div class="row">${Nafi('wave', 60, level())}<div class="grow mut" style="color:var(--ink)">${t('noGuardians')}</div></div><button class="btn" data-a="g-add" data-k="g">${ic('plus', 18)}${t('addFirstGuardian')}</button>`}
   ${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t('youngGuardian')}</div>` : ''}</div>

  <div class="card col c-purple"><div class="row" style="gap:6px"><h3>${t('keepOnTrack')}</h3>${ib('keep')}</div>
   <div class="set"><div class="grow"><b>${t('checkin')}</b><div class="mut">${tf('lastUpdate', { t: lastCheck })}</div></div>${sw('ck-on', SE.checkin.on, t('checkin'))}</div>
   ${SE.checkin.on ? `<div class="row"><select class="txt grow" data-a="ck-day" aria-label="${t('day')}">${days.map((d, i) => `<option value="${i}" ${SE.checkin.day === i ? 'selected' : ''}>${d}</option>`).join('')}</select><select class="txt" style="width:auto" data-a="ck-time" aria-label="${t('time')}">${['08:00', '12:30', '18:00', '19:00', '20:30'].map((x) => `<option ${SE.checkin.time === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>` : ''}
   <div class="set"><div class="grow"><b>${t('quietTitle')}</b><div class="mut">${t('quietHint')}</div></div><select class="txt" style="width:auto;min-height:44px" data-a="quiet" aria-label="${t('quietTitle')}">${[0, 2, 3, 5].map((n) => `<option value="${n}" ${SE.quiet === n ? 'selected' : ''}>${n ? tf('nDays', { n: num(n) }) : t('off')}</option>`).join('')}</select></div>
   <div class="set"><div class="grow"><b>${t('milestones')}</b><div class="mut">${t('milestonesHint')}</div></div>${sw('ms-on', SE.milestoneShare, t('milestones'))}</div></div>

  <div class="card col"><div class="row between"><div class="row" style="gap:6px"><h3>${t('iSupport')}</h3>${ib('support')}</div><button class="btn sm soft" data-a="g-add" data-k="s">${ic('plus', 16)}${t('add')}</button></div>
   ${D.supported.length ? `<div class="col" style="gap:0">${D.supported.map((x) => personRow(x, 's')).join('')}</div>` : iGuardL().length ? '' : `<p class="mut" style="margin:0">${t('noSupported')}</p>`}
   <button class="btn soft" data-a="be-guardian">${t('beGuardianBtn')}</button></div>

  ${live || `<div class="tint c-sky row"><div class="icon" style="background:var(--card)">${ic('sparkle')}</div><div class="mut grow" style="color:var(--ink);font-weight:700">${t('liveSoon')}</div></div>`}` : `${serverCard()}${vPeople()}
  ${vWeekRace()}
  ${vRewards()}

  <div class="card col c-sun"><div class="row between"><div class="row" style="gap:6px"><h3>${t('monthChallenge')}</h3>${ib('month')}</div><span class="pill">${num(Math.min(100, monthKm / goal * 100))}%</span></div><div class="bar"><i style="width:${Math.min(100, monthKm / goal * 100)}%;background:linear-gradient(90deg,var(--sun),var(--sun-d))"></i></div><div class="mut">${tf('monthProgress', { a: num(monthKm, 1), b: num(goal) })}</div>
   <button class="btn ${joined ? 'soft' : ''}" data-a="ch-join">${joined ? ic('check', 18) + t('joinedCh') : t('joinCh')}</button></div>
  <button class="banner b-green" data-a="invite"><div class="icon" style="background:rgba(255,255,255,.2);color:#fff">${ic('gift')}</div><div class="grow"><b style="font-size:16px">${t('inviteTitle')}</b><div style="font-size:13px;opacity:.92">${t('inviteHint')}</div></div>${ic('share', 22)}</button>`}</div>`;
}
function vGForm() { const F = S.gForm;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-pink" style="background:transparent">
  <div class="row between"><h2>${F.id ? t('edit') : F.k === 'g' ? t('addGuardian') : t('addSupported')}</h2><button class="icon" data-a="gf-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button></div>
  ${Cloud.enabled && D.cloud && D.cloud.uid && !F.id && !F.contact ? `<div class="card col" style="gap:10px"><b>${t(F.k === 'g' ? 'gFindT' : 'sFindT')}</b><div class="mut">${t('gFindHint')}</div>
    <div class="row"><input id="gfQ" class="txt grow" dir="auto" autocapitalize="none" placeholder="${t(isYoung() ? 'searchHintYoung' : 'searchHint')}" value="${esc(S.gfQ || '')}" aria-label="${t('searchPeople')}"><button class="btn" data-a="gf-search" aria-label="${t('searchPeople')}">${ic('search', 18)}</button></div>
    ${S.gFound ? (S.gFound.length ? S.gFound.map((x) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)">${avHtml(x.avatar, x.name, 'sm')}<div class="grow" style="min-width:0"><b dir="auto">${esc(x.name)}</b><div class="mut" dir="ltr" style="text-align:start">@${esc(x.handle || '')}</div></div><button class="btn sm" data-a="${F.k === 'g' ? 'ppl-req-guardme' : 'ppl-req-guardyou'}" data-v="${esc(x.user_id || x.id)}">${t(F.k === 'g' ? 'reqGuardMe' : 'reqGuardYou')}</button></div>`).join('') : `<div class="mut">${t('gNoMatch')}</div>`) : ''}
    <button class="btn soft" data-a="invite">${ic('share', 18)}${t('gInviteNew')}</button>
    <button class="btn line" data-a="gf-contact">${t('gContactOnly')}</button></div>` : ''}
  ${Cloud.enabled && D.cloud && D.cloud.uid && !F.id && !F.contact ? '' : `<div class="row"><button data-a="gf-photo" style="flex:none" aria-label="${t('addPhoto')}">${F.photo ? `<img class="av" src="${F.photo}" alt="">` : `<div class="av" style="background:var(--pink-t);color:var(--pink-d)">${ic('camera', 28)}</div>`}</button><p class="mut grow" style="margin:0">${t('gPhotoHint')}</p></div>
  <label for="gfName"><b>${t('gName')}</b></label><input id="gfName" class="txt" maxlength="30" value="${esc(F.name || '')}" placeholder="${t('gNamePh')}">
  <b>${t('gRel')}</b><div class="row wrap" style="gap:8px">${['parent', 'partner', 'friend', 'sibling', 'child', 'coach', 'other'].map((r) => `<button class="chip${F.rel === r ? ' on' : ''}" data-a="gf-rel" data-v="${r}">${t('rel_' + r)}</button>`).join('')}</div>
  <b>${t('gVia')}</b><div class="row wrap" style="gap:8px">${['whatsapp', 'sms', 'email', 'share'].map((r) => `<button class="chip${F.via === r ? ' on' : ''}" data-a="gf-via" data-v="${r}">${t('via_' + r)}</button>`).join('')}</div>
  ${F.via === 'whatsapp' || F.via === 'sms' ? `<label for="gfPhone"><b>${t('gPhone')}</b></label><input id="gfPhone" class="txt" type="tel" dir="ltr" value="${esc(F.phone || '')}" placeholder="+39 351 000 0000">` : ''}
  ${F.via === 'email' ? `<label for="gfEmail"><b>${t('gEmail')}</b></label><input id="gfEmail" class="txt" type="email" dir="ltr" value="${esc(F.email || '')}" placeholder="name@example.com">` : ''}
  <p class="mut" style="margin:0">${t('gPrivacy')}</p>
  ${F.contact ? `<p class="mut" style="margin:0">${t('gContactNote')}</p>` : ''}<button class="btn" data-a="gf-save">${t('save')}</button>${F.id ? `<button class="btn line c-pink" data-a="gf-del">${t('remove')}</button>` : ''}`}</div></div>`; }
function vCheerPick() { const x = S.cheerPick; return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-pink" style="border-radius:32px 32px 0 0;padding:24px">
  <h3>${tf('cheerTo', { n: esc(x.name) })}</h3>${[1, 2, 3, 4].map((k) => `<button class="chip" data-a="cheer-pick" data-v="${k}" style="text-align:start">${t('cheer' + k)}</button>`).join('')}<button class="btn line" data-a="cheerpick-close">${t('close')}</button></div></div>`; }
function vVoiceText() { return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-sky" style="border-radius:32px 32px 0 0;padding:24px">
  <h3>${ic('mic', 20)} ${t('voiceTitle')}</h3><p class="mut" style="margin:0">${t('voiceDemo')}</p>
  <div class="row"><input id="vtIn" class="txt grow" placeholder="${t('voiceEx1')}" aria-label="${t('voiceTitle')}"><button class="btn" data-a="vt-go" aria-label="${t('voiceTitle')}">${ic('send', 18)}</button></div>
  <div class="row wrap" style="gap:8px">${['voiceEx1', 'voiceEx2', 'voiceEx3', 'voiceEx4'].map((k) => `<button class="chip" data-a="vt-ex" data-v="${esc(t(k))}">${t(k)}</button>`).join('')}</div>
  <button class="btn line" data-a="vt-close">${t('close')}</button></div></div>`; }

function lastSeen(ts) { if (!ts) return t('never'); const d = Math.floor((Date.now() - new Date(ts).getTime()) / 864e5); return d <= 0 ? t('todayW') : d === 1 ? t('yesterday') : tf('daysAgo', { n: num(d) }); }

const THEMES = [['nature', 'linear-gradient(135deg,#7FA65A,#2F6B47 55%,#B8793A)'], ['rainbow', 'linear-gradient(135deg,#10B981,#8B5CF6,#EC4899,#3B82F6)'], ['fresh', 'linear-gradient(135deg,#22C55E,#047857)'], ['ocean', 'linear-gradient(135deg,#0EA5E9,#1E40AF)'],
  ['blossom', 'linear-gradient(135deg,#F472B6,#BE185D)'], ['lavender', 'linear-gradient(135deg,#A78BFA,#5B21B6)'], ['dark', 'linear-gradient(135deg,#1F2937,#0B1220)']];
function subHead(title, info) { return `<div class="row" style="gap:10px"><button class="icon" data-a="me-back" aria-label="${t('back')}" style="background:var(--card);color:var(--ink)">${ic('back', 20)}</button><h2 style="font-size:24px">${title}</h2>${info ? ib(info) : ''}</div>`; }
