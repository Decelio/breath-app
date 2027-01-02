// Breath cloud sync (Supabase, free plan). Everything works offline when no server is set.
window.Cloud = (() => {
  const cfg = window.BREATH_CONFIG || {};
  const base = (cfg.supabaseUrl || '').replace(/\/$/, '');
  const key = cfg.supabaseAnonKey || '';
  const enabled = !!(base && key);
  let D = null, save = () => {}, serverOld = false;

  function init(data, saver) { D = data; save = saver; }

  async function call(path, { method = 'GET', body, auth = true, bearer, prefer, ms } = {}) {
    const h = { apikey: key, 'Content-Type': 'application/json' };
    if (auth) h.Authorization = 'Bearer ' + D.cloud.token; else if (bearer) h.Authorization = 'Bearer ' + bearer;
    if (prefer) h.Prefer = prefer;
    // Never wait forever: a stalled connection used to leave buttons and search "stuck".
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer = ctl && setTimeout(() => ctl.abort(), ms || 15000);
    let r, txt;
    try { r = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl ? ctl.signal : undefined }); txt = await r.text(); }
    catch (e) { const err = new Error('network'); err.network = true; throw err; }
    finally { if (timer) clearTimeout(timer); }
    let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!r.ok) { const m = (data && (data.message || data.msg || data.error_description)) || ('HTTP ' + r.status); const err = new Error(m); err.status = r.status; err.code = (data && (data.error_code || data.code)) || ''; throw err; }
    return data;
  }

  function keep(s) {
    D.cloud.token = s.access_token; D.cloud.refresh = s.refresh_token;
    D.cloud.exp = Date.now() + (s.expires_in || 3600) * 1000;
    if (s.user && s.user.id) D.cloud.uid = s.user.id;
    save();
  }

  // One renewal at a time: several screens asking together used to renew in parallel with the same token.
  let renewing = null;
  const kid = () => !!(D && D.profile && D.profile.age === 'u13' && !D.cloud.purge);   // purge = the older account is being deleted right now
  async function session() {
    if (!enabled || kid()) throw new Error('offline');
    if (D.cloud.token && Date.now() < D.cloud.exp - 60000) return;
    if (!renewing) renewing = renew().finally(() => { renewing = null; });
    return renewing;
  }
  async function renew() {
    if (D.cloud.refresh) {
      try { keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: D.cloud.refresh } })); return; }
      catch (e) {
        // A network problem must never cost the account: try again later. Only a refused token (4xx) means it is gone.
        if (e.network || !e.status || e.status >= 500 || e.status === 429) throw e;
        D.cloud.lost = (D.cloud.lost || 0) + 1; D.cloud.refresh = ''; D.cloud.token = ''; D.cloud.exp = 0; save();
      }
    }
    if (D.cloud.uid && !D.cloud.allowNew) { const err = new Error('signed_out'); err.signedOut = true; throw err; }
    // Anonymous account: no email or password needed. Enable "Anonymous sign-ins" in Supabase Auth settings.
    keep(await call('/auth/v1/signup', { method: 'POST', auth: false, body: { data: {} } }));
    D.cloud.allowNew = false; save();
  }

  // ---------- sign in with e-mail and password (1.0.31): the same account on a new phone ----------
  // The account stays the one it was; e-mail and password are added to it. In Supabase, Authentication > Email, "Confirm email" must be off until own mail (SMTP) is set up.
  async function setLogin(email, password) { await session();
    const u = await call('/auth/v1/user', { method: 'PUT', body: email ? { email, password } : { password } });
    if (email && String(u.email || '').toLowerCase() !== email.toLowerCase()) { D.cloud.mailWait = email; save(); const e = new Error('confirm'); e.code = 'confirm'; throw e; }   // the server first wants a click in a mail
    if (u.email) { D.cloud.email = u.email; delete D.cloud.mailWait; save(); } return u.email; }
  async function signIn(email, password) {
    const s = await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email, password } });
    Object.assign(D.cloud, { code: '', handle: '', photoSent: '', allowNew: false, email: (s.user && s.user.email) || email, mailOk: (s.user && s.user.user_metadata && s.user.user_metadata.mail_ok) || '' }); keep(s); return D.cloud.uid; }
  // forgot the password: a code by e-mail, then a new password. The session of the code is used only for that; this phone changes its account when the new password is saved.
  let rec = null;
  const resetMail = (email) => { rec = null; return call('/auth/v1/recover', { method: 'POST', auth: false, body: { email } }); };
  async function resetCode(email, token) { rec = await call('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'recovery', email, token } }); if (!rec || !rec.access_token) { rec = null; const e = new Error('code'); e.code = 'otp_expired'; throw e; } }
  async function resetPass(email, password) { if (!rec) { const e = new Error('code'); e.code = 'otp_expired'; throw e; }
    await call('/auth/v1/user', { method: 'PUT', auth: false, bearer: rec.access_token, body: { password } }).catch((e) => { if (e.code !== 'same_password') throw e; });
    Object.assign(D.cloud, { code: '', handle: '', photoSent: '', allowNew: false, email: (rec.user && rec.user.email) || email }); D.cloud.mailOk = D.cloud.email; keep(rec); rec = null; call('/auth/v1/user', { method: 'PUT', body: { data: { mail_ok: D.cloud.email } } }).catch(() => {}); return D.cloud.uid; }
  // 1.0.59: is the address mine? The same mail with a code as for a forgotten password; the session it gives is not used, only the proof is kept with the account.
  const mailCode = (email) => call('/auth/v1/recover', { method: 'POST', auth: false, body: { email } });
  async function mailProve(email, token) { const r = await call('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'recovery', email, token } }); if (!r || !r.access_token || (r.user && r.user.id && r.user.id !== D.cloud.uid)) { const e = new Error('code'); e.code = 'otp_expired'; throw e; }
    await session(); await call('/auth/v1/user', { method: 'PUT', body: { data: { mail_ok: email } } }).catch(() => {}); }
  async function setMail(email) { await session(); const u = await call('/auth/v1/user', { method: 'PUT', body: { email } }); if (String(u.email || '').toLowerCase() !== email.toLowerCase()) { const e = new Error('confirm'); e.code = 'confirm'; throw e; } D.cloud.email = u.email; D.cloud.mailOk = ''; save(); }
  // what the server knows about me: profile, activities (numbers, no routes) and steps
  async function mine() { await session(); const me = 'eq.' + D.cloud.uid, acts = []; let car = ',car';
    const p = await call('/rest/v1/profiles?select=display_name,age_band,goal_steps,avatar,invite_code,handle,lang,phone,avatar_vis,stats_vis,phone_vis,share_km,share_last,searchable,show_on_board,shares_circle,offers_support,wants_support,city,country,terms_v&id=' + me);
    for (let i = 0; i < 6; i++) { const x = await call(`/rest/v1/activities?select=client_id,kind,km,seconds,co2_kg,elevation_gain_m,started_at,estimated${car}&user_id=${me}&order=started_at.desc&limit=500&offset=${i * 500}`).catch((e) => { if (e.status === 400 && car) { car = ''; i--; return null; } throw e; }); if (!x && !car && i < 0) continue; acts.push(...(x || [])); if (!x || x.length < 500) break; }
    const steps = await call('/rest/v1/daily_steps?select=day,steps&user_id=' + me + '&order=day.desc&limit=400'); return { profile: (p && p[0]) || null, acts, steps: steps || [] }; }
  // the last days as the server has them: what a Guardian is shown comes from here, so this is also how I see it myself (1.0.58)
  async function mineDays(n) { await session(); const me = 'eq.' + D.cloud.uid, from = new Date(Date.now() - n * 864e5);
    const [acts, steps, prof] = await Promise.all([call(`/rest/v1/activities?select=client_id,kind,km,seconds,started_at,estimated&user_id=${me}&started_at=gt.${from.toISOString()}&order=started_at.desc&limit=500`), call(`/rest/v1/daily_steps?select=day,steps&user_id=${me}&day=gte.${from.toISOString().slice(0, 10)}`), call('/rest/v1/profiles?select=guard_full&id=' + me).catch(() => null)]);
    return { acts: acts || [], steps: steps || [], full: prof && prof[0] ? !!prof[0].guard_full : null }; }
  // this phone, for "recording on two phones": a random name that says nothing about the person
  const device = () => { if (!D.cloud.dev) { D.cloud.dev = 'd-' + uuid().slice(0, 18); save(); } return D.cloud.dev; };
  const deviceName = () => { const m = /Android [\d.]+; ([^;)]+?)(?: Build|\)|;)/.exec(navigator.userAgent); return (m && m[1].length > 1 ? m[1] : /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Phone').slice(0, 40); };

  async function syncProfile(p) {
    await session();
    const basic = { id: D.cloud.uid, display_name: p.display_name, age_band: p.age_band || null, goal_steps: p.goal_steps,
      show_on_board: p.show_on_board, offers_support: p.offers_support, wants_support: p.wants_support,
      shares_circle: !!p.shares_circle, share_km: p.share_km !== false, share_last: p.share_last !== false, searchable: p.searchable !== false };
    const full = Object.assign({}, basic, p.lang ? { lang: p.lang } : {}, p.vis ? { avatar_vis: p.vis.photo, phone_vis: p.vis.phone, stats_vis: p.vis.stats, phone: p.phone || null } : {},
      p.avatar !== undefined ? { avatar: p.avatar || null } : {});
    const up = (row) => call('/rest/v1/profiles?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=representation', body: [row] });
    let rows;
    try { rows = await up(full); serverOld = false; }
    catch (e) {
      // "Could not find the 'lang' column": the server still runs an older schema.sql. Save the basics so friends still work.
      if (e.status !== 400 || !/column/i.test(String(e.message))) throw e;
      serverOld = true; rows = await up(basic);
    }
    if (rows && rows[0] && rows[0].invite_code) { D.cloud.code = rows[0].invite_code; D.cloud.handle = rows[0].handle || ''; save(); }
    // Everyone gets a Breath ID on first sync: from the name when it is Latin letters, otherwise "breath" + digits.
    if (!D.cloud.handle) {
      let base = (p.display_name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 14);
      for (let i = 0; i < 4 && !D.cloud.handle; i++) {
        const h = (base.length >= 3 ? base : 'breath') + '.' + Math.floor(100 + Math.random() * 9900);
        try { D.cloud.handle = await rpc('set_handle', { h }); save(); } catch (e) { if (String(e.message).includes('name_reserved') && base) { base = ''; continue; } if (!String(e.message).includes('taken')) break; }
      }
    }
    return D.cloud.code;
  }

  // One at a time: two at once sent the same batch and then both cut the queue, so whatever was saved in between never reached the server (1.0.58).
  let flushing = null;
  function flush() { return flushing || (flushing = flushAll().finally(() => { flushing = null; })); }
  async function flushAll() { for (let i = 0; i < 20 && enabled && D.cloud.queue.length; i++) await flushOnce(); }
  async function flushOnce() {
    await session();
    const batch = D.cloud.queue.slice(0, 50); if (!serverOld && !D.cloud.noDev) batch.forEach((a) => { if (!a.device) a.device = device(); });
    try {
      await call('/rest/v1/activities?on_conflict=user_id,client_id', { method: 'POST', prefer: 'return=minimal,resolution=ignore-duplicates', body: batch });
    } catch (e) {
      if (e.status === 400 && /device/.test(String(e.message))) { D.cloud.noDev = true; batch.forEach((a) => { delete a.device; }); save(); return; }   // a server before 1.0.31
      if (!String(e.message).includes('speed_not_plausible')) throw e;
      // One implausible activity must not block the rest: send one by one, drop the rejected ones.
      for (const a of batch) {
        try { await call('/rest/v1/activities?on_conflict=user_id,client_id', { method: 'POST', prefer: 'return=minimal,resolution=ignore-duplicates', body: [a] }); }
        catch (e2) { if (!String(e2.message).includes('speed_not_plausible')) throw e2; }
      }
    }
    const sent = new Set(batch); D.cloud.queue = D.cloud.queue.filter((q) => !sent.has(q)); save();
  }

  // an activity deleted here is deleted there too (otherwise it would come back on the next phone)
  function dropAct(id) { D.cloud.queue = D.cloud.queue.filter((q) => q.client_id !== String(id)); if (D.cloud.uid) D.cloud.dels = (D.cloud.dels || []).concat(String(id)).slice(-200); save(); flushDels().catch(() => {}); }
  async function flushDels() { if (!enabled || !(D.cloud.dels || []).length) return; await session(); for (const id of D.cloud.dels.slice()) { await call(`/rest/v1/activities?user_id=eq.${D.cloud.uid}&client_id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', prefer: 'return=minimal' }); D.cloud.dels = D.cloud.dels.filter((x) => x !== id); save(); } }

  // "would you have driven?": one yes or no beside the activity. Sent on its own, so an older server does not hold back the activity itself.
  function carAct(a) { (D.cloud.cars = D.cloud.cars || {})[a.id] = a.car === 'car'; save(); flushCars().catch(() => {}); }
  let carBusy = false;
  async function flushCars() { const C = D.cloud.cars || {}; if (!enabled || carBusy || !D.cloud.uid || !Object.keys(C).length) return; carBusy = true;
    try { await session(); for (const id of Object.keys(C)) { if (D.cloud.queue.some((q) => q.client_id === id)) continue; const v = C[id];
      try { await call(`/rest/v1/activities?user_id=eq.${D.cloud.uid}&client_id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { car: v } }); } catch (e) { if (!String(e.message).includes('speed_not_plausible')) throw e; }
      if (C[id] === v) delete C[id]; save(); } } finally { carBusy = false; } }

  function queue(a) {
    D.cloud.queue.push({ client_id: String(a.id), estimated: !!a.est, kind: a.kind, km: +a.km.toFixed(3), seconds: Math.round(a.secs), co2_kg: +(a.co2 || 0).toFixed(3), elevation_gain_m: a.gain || 0, started_at: new Date(a.ts).toISOString() }); if (a.car) carAct(a);
    save();
  }

  // Chat photos and voice notes: private bucket, my own folder; read back with my sign-in (only people of the conversation may).
  const uuid = () => (crypto.randomUUID && crypto.randomUUID()) || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  async function uploadMedia(blob, ext, mime, bucket) {
    await session();
    const path = D.cloud.uid + '/' + uuid() + '.' + ext;
    const r = await fetch(base + '/storage/v1/object/' + (bucket || 'chat-media') + '/' + path, { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + D.cloud.token, 'Content-Type': mime }, body: blob });
    if (!r.ok) { const e = new Error('upload_failed ' + r.status); e.status = r.status; throw e; }
    return path;
  }
  const media = new Map();
  async function mediaUrl(path, bucket) {
    if (media.has(path)) return media.get(path);
    const job = (async () => { await session();
      const r = await fetch(base + '/storage/v1/object/authenticated/' + (bucket || 'chat-media') + '/' + path, { headers: { apikey: key, Authorization: 'Bearer ' + D.cloud.token } });
      if (!r.ok) throw new Error('media ' + r.status); return URL.createObjectURL(await r.blob()); })();
    media.set(path, job); job.catch(() => media.delete(path)); return job;
  }

  // The first question after the phone has slept or changed its network can go into a dead connection and wait there (1.0.47: "Loading" stayed until one left the page and came back,
  // because that asked again). Questions that only read are asked once more after 3 seconds; the first answer counts. An answer that says no is an answer, only silence is asked again.
  const ask = (fn) => new Promise((ok, no) => { let open = 0, tries = 0, over = false, tm = 0; const end = (f, v) => { if (!over) { over = true; clearTimeout(tm); f(v); } };
    const go = () => { if (over || tries > 1) return; tries++; open++; fn().then((v) => end(ok, v), (e) => { open--; if (!e.network) end(no, e); else if (tries < 2) { clearTimeout(tm); go(); } else if (!open) end(no, e); }); };
    tm = setTimeout(go, 3000); go(); });
  const rpc = async (name, args = {}) => { await session(); return call('/rest/v1/rpc/' + name, { method: 'POST', body: args }); };

  // Problem reports: photo goes to the private "report-photos" bucket, the report row to "reports".
  async function report(r) {
    await session();
    const id = (crypto.randomUUID && crypto.randomUUID()) || ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ Math.random() * 16 >> c / 4).toString(16));
    let photo_path = null;
    if (r.photo) {
      const blob = await (await fetch(r.photo)).blob();
      photo_path = D.cloud.uid + '/' + id + '.jpg';
      const up = await fetch(base + '/storage/v1/object/report-photos/' + photo_path, {
        method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + D.cloud.token, 'Content-Type': 'image/jpeg' }, body: blob });
      if (!up.ok) photo_path = null;
    }
    await call('/rest/v1/reports', { method: 'POST', prefer: 'return=minimal', body: [{ id, category: r.cat, note: r.note || null,
      lat: r.loc ? r.loc.la : null, lon: r.loc ? r.loc.lo : null, photo_path, created_at: new Date(r.ts).toISOString() }] });
    return id;
  }
  async function reportStatus() { await session(); return call('/rest/v1/reports?select=id,status&order=created_at.desc&limit=50'); }

  return {
    get enabled() { return enabled && !kid(); }, server: enabled, init, dropAct, flushDels, carAct, flushCars, setLogin, signIn, resetMail, resetCode, resetPass, mailCode, mailProve, setMail, mine, counts: () => rpc('my_counts'), postsRemoved: () => rpc('posts_removed'), postRestore: (id) => rpc('post_restore', { id }), postErase: (id) => rpc('post_erase', { id }), explore: (before) => ask(() => rpc('explore', { before: before || null })), postBell: (uid, on_) => rpc('post_bell', { uid, on_: on_ == null ? null : !!on_ }), device, uuid,
    statPing: (r) => rpc('stat_ping', r), statStop: (sid) => rpc('stat_stop', { sid }), statReport: () => rpc('stat_report'),
    ping: (kind, live) => rpc('rec_ping', { dev: device(), nm: deviceName(), k: kind, live }),
    trackPut: (id, st, en, d) => rpc('track_put', { cid: String(id), dev: device(), st: new Date(st).toISOString(), en: new Date(en).toISOString(), d }),
    trackTwin: async (st, en) => ((await rpc('track_twin', { dev: device(), st: new Date(st).toISOString(), en: new Date(en).toISOString() })) || [])[0] || null,
    patchAct: async (id, row) => { await session(); return call(`/rest/v1/activities?user_id=eq.${D.cloud.uid}&client_id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', prefer: 'return=minimal', body: row }); },
    setNotify: (j) => rpc('set_notify', { j }),
    syncProfile, flush, queue, report, reportStatus,
    // Which schema.sql the server runs ('' = older than 1.0.11, null = could not ask). Compared with the app version.
    serverVersion: async () => { try { return await call('/rest/v1/rpc/breath_schema', { method: 'POST', body: {}, auth: false }); } catch (e) { return e.status === 404 ? '' : null; } },
    serverOld: () => serverOld,
    needsNew: () => !!(enabled && D.cloud.uid && !D.cloud.refresh && !D.cloud.token),
    startOver: () => { Object.assign(D.cloud, { uid: '', token: '', refresh: '', exp: 0, code: '', handle: '', allowNew: true }); save(); },
    board: (days, kind) => rpc('board', { days, kind: kind || null }),
    removeAct: async (id) => { D.cloud.queue = D.cloud.queue.filter((q) => q.client_id !== String(id)); save(); await session(); return call('/rest/v1/activities?client_id=eq.' + encodeURIComponent(String(id)), { method: 'DELETE', prefer: 'return=minimal' }); },
    circle: () => rpc('my_circle'),
    setHandle: async (h) => { const v = await rpc('set_handle', { h: digits(h) }); D.cloud.handle = v; save(); return v; },
    search: (text) => bothWays(text, (q) => rpc('search_people', { q })), contactsFind: (hashes) => rpc('contacts_find', { hashes }), setPhoneFind: (number) => rpc('set_phone_find', { number }), phoneFindOn: () => rpc('phone_find_on', {}),
    request: (to, kind) => rpc('send_request', { to_user: to, kind }),
    answer: (id, accept) => rpc('answer_request', { id, accept }),
    cancelReq: (id) => rpc('cancel_request', { id }),
    requests: () => rpc('my_requests'),
    friends: () => rpc('my_friends'),
    unfriend: (other) => rpc('unfriend', { other }),
    profile: async (uid) => (await rpc('profile_view', { uid }))[0] || null,
    friendActs: async (uid, days) => (await rpc('friend_activities', { uid, days: days || 60 })) || [],
    // 1.0.19 pages; a server that has not run the newest schema.sql yet still answers with the older functions
    postsOf: (uid, before) => rpc('page_posts', { uid, before: before || null }).catch((e) => { if (e.status === 404) return rpc('posts_of', { uid, before: before || null }); throw e; }),
    page: (uid) => rpc('page_view', { uid }),
    pageSave: (pub, bio) => rpc('page_save', { pub: !!pub, bio: bio || '' }),
    // one button (1.0.33); an older server still has two things behind it: following a public page and friend requests
    personFollow: async (uid, on_) => { try { return await rpc('person_follow', { uid, on_ }); } catch (e) { if (e.status !== 404) throw e; }
      if (!on_) { await rpc('follow_set', { uid, on_: false }).catch(() => {}); await rpc('unfriend', { other: uid }); return 'none'; }
      try { await rpc('follow_set', { uid, on_: true }); return 'follow'; } catch (e) { if (!/not_public|adults_only/.test(String(e.message))) throw e; } const r = await rpc('send_request', { to_user: uid, kind: 'friend' }); return r === 'sent' ? 'sent' : 'friend'; },
    followList: (which) => rpc('my_follow_list', { which }),
    followerRemove: (uid) => rpc('follower_remove', { uid }),
    postGet: (id) => rpc('post_get', { id }),
    postVisibility: (id, v) => rpc('post_visibility', { id, v }),
    myMedia: () => rpc('my_media'),
    modQueue: () => rpc('mod_queue'), admOverview: () => rpc('admin_overview'), admPeople: (q) => rpc('admin_people', { q: q || '' }), admSuspend: (uid, days, reason) => rpc('admin_suspend', { uid, days, reason: reason || null }), admHealth: () => rpc('admin_health'),
    newsSend: (fa, en) => rpc('news_send', { fa: fa || null, en: en || null }), newsDrop: (nid) => rpc('news_drop', { nid }), newsNow: () => rpc('news_now'),
    modDecide: (target, target_id, action, reason) => rpc('mod_decide', { target, target_id, action, reason: reason || null }),
    modNotice: (id) => rpc('mod_notice', { id }),
    uploadPost: (blob) => uploadMedia(blob, 'jpg', 'image/jpeg', 'post-media'),
    postMedia: (path) => mediaUrl(path, 'post-media'),
    postMediaDelete: async (path) => { await session(); await fetch(base + '/storage/v1/object/post-media/' + path, { method: 'DELETE', headers: { apikey: key, Authorization: 'Bearer ' + D.cloud.token } }); },
    notifs: () => rpc('my_notifications'),
    notifsRead: () => rpc('notifications_read'),
    nudge: (who) => rpc('nudge', { who }), guardDays: (uid) => rpc('guard_days', { uid }), mineDays, bgKey: () => rpc('bg_key', { dev: device() }), where: () => ({ url: base, anon: key }), guardGarden: (uid) => rpc('guard_garden', { uid }), setGuardFull: (on_) => rpc('set_guard_full', { on_ }),
    ourWeek: () => rpc('our_week', { zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }), promiseHelp: (pid, how) => rpc('promise_help', { pid, how }), guardBack: (on_) => rpc('set_guard_back', { on_ }),
    promises: () => rpc('my_promises'), promiseGive: (guardian, kind, target) => rpc('promise_give', { guardian, kind, target }), promiseDrop: (pid) => rpc('promise_drop', { pid }), promiseHeard: (pid) => rpc('promise_heard', { pid }), promiseAsk: (who) => rpc('promise_ask', { who }),
    dmSend: (who, body) => rpc('dm_send', { who, body }),
    dmThread: (who, after) => rpc('dm_thread', { who, after: after || null }),
    dmList: () => rpc('dm_list'),
    pushRegister: (tok) => rpc('push_register', { tok }),
    pushStatus: () => rpc('push_status'),
    chatMute: (chat, hours) => rpc('chat_mute', { chat, hours }),
    myMutes: () => rpc('my_mutes'),
    msgInfo: (chat, msg) => rpc('msg_info', { chat, msg }),
    setReceipts: (on_) => rpc('set_read_receipts', { on_ }),
    setMentionAll: (on_) => rpc('set_mention_all', { on_ }),
    mentions: (q, w) => rpc('mention_suggest', Object.assign({ q }, w || {})),
    react: (chat, msg, emoji) => rpc('msg_react', { chat, msg, emoji }),
    reactionsOf: (chat, ids) => rpc('msg_reactions_of', { chat, ids }),
    dmPin: (other, msg) => rpc('dm_pin', { other, msg }), dmPinned: async (other) => ((await rpc('dm_pinned', { other })) || [])[0] || null,
    groupPin: (gid, msg) => rpc('group_pin', { gid, msg }),
    groupPinned: async (gid) => ((await rpc('group_pinned', { gid })) || [])[0] || null,
    // Tiny Tree's AI answers: the "assistant" Edge Function (signed-in users, daily limit kept on the server)
    askTree: async (q, ctx) => { await session(); const r = await call('/functions/v1/assistant', { method: 'POST', body: { q, ctx } }); return r && r.answer; },
    pushTest: () => rpc('push_test'),
    // messenger-style chat (1.0.13): replies, photos, voice notes
    dmPost: (who, body, reply_to, kind, media, secs) => rpc('dm_post', { who, body: body || '', reply_to: reply_to || null, kind: kind || 'text', media: media || null, secs: secs == null ? null : Math.round(secs) }),
    dmThread2: (who, after) => rpc('dm_thread2', { who, after: after || null }),
    dmDelete: (id) => rpc('dm_delete', { id }),
    dmEdit: (id, body) => rpc('dm_edit', { id, body }),
    groupEdit: (id, body) => rpc('group_edit', { id, body }),
    acceptInviter: async (code) => { const n = await rpc('accept_inviter', { code }); if (!n) throw new Error('not_found'); return n; },
    dmChats: () => ask(() => rpc('dm_chats')),
    groupPost: (id, body, reply_to, kind, media, secs) => rpc('group_post', { id, body: body || '', reply_to: reply_to || null, kind: kind || 'text', media: media || null, secs: secs == null ? null : Math.round(secs) }),
    groupChat2: (gid, after) => rpc('group_chat2', { gid, after: after || null }),
    groupLink: (gid) => rpc('group_link', { gid }),
    groupRead: (gid) => rpc('group_read', { gid }),
    groupChats: () => ask(() => rpc('group_chats')),
    groupLinkNew: (gid) => rpc('group_link_new', { gid }),
    groupByCode: async (code) => (await rpc('group_by_code', { code }))[0] || null,
    groupJoinCode: (code) => rpc('group_join_code', { code }),
    uploadMedia, mediaUrl,
    pushUnregister: (tok) => rpc('push_unregister', { tok }),
    block: (other) => rpc('block_user', { other }),
    unblock: (other) => rpc('unblock_user', { other }),
    // feed and groups
    feed: (grp, before) => ask(() => rpc('feed2', { grp: grp || null, before: before || null })).catch((e) => { if (e.status === 404) return rpc('feed', { grp: grp || null, before: before || null }); throw e; }),
    post: (o) => rpc('post_new', { p: o }),
    postDelete: (id) => rpc('post_delete', { id }),
    cheerPost: (id) => rpc('post_cheer', { id }),
    comments: (post) => rpc('post_comments2', { post }).catch((e) => { if (e.status === 404) return rpc('post_comments', { post }); throw e; }),
    comment: (post, body, parent) => rpc('comment_new', { post, body, parent: parent || null }).catch((e) => { if (e.status === 404) return rpc('comment_add', { post, body }); throw e; }),
    commentLike: (id) => rpc('comment_like', { id }),
    postLikers: (id) => rpc('post_likers', { id }),
    postEdit: (id, body) => rpc('post_edit', { id, body }), postArrange: (id, paths, ra) => rpc('post_arrange', { id, paths, ra }),
    faces: (ids) => rpc('faces', { ids }),
    pagePhotos: (paths) => rpc('page_photos_set', { paths }),
    pollVote: (msg, opt) => rpc('poll_vote', { msg, opt }),
    pollsOf: (ids) => rpc('polls_of', { ids }),
    nudgeCare: (who, what) => rpc('nudge_care', { who, what }),
    setInsights: (on_) => rpc('set_insights', { on_ }),
    commentDelete: (id) => rpc('comment_delete', { id }),
    reportContent: (target, target_id, reason) => rpc('report_content', { target, target_id, reason: reason || null }),
    groupPage: (gid) => rpc('group_page', { gid }), groupPagePosts: (gid) => rpc('group_page_posts', { gid }), groupPageSave: (o) => rpc('group_page_save', o), groupFollow: (gid, on) => rpc('group_follow', { gid, on_: on }), groupFind: (text) => bothWays(text, (q) => rpc('group_find', { q })), pagesFind: (text) => bothWays(text || '', (q) => rpc('pages_find', { q })),
    groupBoard: (days, ctry, cty, by_total) => rpc('group_board', { days, ctry: ctry || null, cty: cty || null, by_total: !!by_total }), placeBoard: (scope, days, ctry) => rpc('place_board', { scope, days, ctry: ctry || null }), setPlace: (city, country) => rpc('set_place', { city: city || null, country: country || null }), groupRank: (gid) => rpc('group_rank', { gid, days: 7 }),
    duels: (gid) => rpc('duels', { gid: gid || null }), duelNew: (o) => rpc('duel_new', o), duelAnswer: (id, yes) => rpc('duel_answer', { id, yes }), duelCancel: (id) => rpc('duel_cancel', { id }),
    groupCreate: (name, about, visibility) => rpc('group_create', { name, about: about || null, visibility }),
    myGroups: () => rpc('my_groups'),
    groupSearch: (text) => bothWays(text, (q) => rpc('group_search', { q })),
    groupJoin: (id) => rpc('group_join', { id }),
    groupInvite: (group_id, user_id) => rpc('group_invite', { group_id, user_id }),
    groupInvites: () => rpc('my_group_invites'),
    groupAnswer: (id, accept) => rpc('group_answer', { id, accept }),
    groupMembers: (gid) => rpc('group_members_list', { gid }),
    groupLeave: (id) => rpc('group_leave', { id }),
    groupRemove: (id, user_id) => rpc('group_remove', { id, user_id }),
    groupSetAdmin: (id, user_id, admin) => rpc('group_set_admin', { id, user_id, admin }),
    chat: (gid, after) => rpc('group_chat', { gid, after: after || null }),
    send: (id, body) => rpc('group_send', { id, body }),
    messageDelete: (id) => rpc('message_delete', { id }),
    // challenges
    challengeCreate: (o) => rpc('challenge_create', { type: o.type, title: o.title, kind: o.kind || null, goal_km: o.goal_km || null, meet_at: o.meet_at || null, meet_place: o.meet_place || null,
      ends_at: o.ends_at || null, group_id: o.group_id || null, invitees: o.invitees && o.invitees.length ? o.invitees : null }),
    myChallenges: () => rpc('my_challenges'),
    challengeBoard: (id) => rpc('challenge_board', { id }),
    challengeAnswer: (id, accept) => rpc('challenge_answer', { id, accept }),
    challengeInvite: (id, who) => rpc('challenge_invite', { id, who }),
    challengeDelete: (id) => rpc('challenge_delete', { id }),
    join: async (code) => { const n = await rpc('join_circle', { code }); if (!n) throw new Error('code_not_found'); return n; },
    leave: (other) => rpc('leave_circle', { other }),
    hiddenDays: () => rpc('my_hidden_days', {}), hideDays: (days, who, tz) => rpc('hide_days', { days, who, tz }),
    termsAccept: (v) => rpc('terms_accept', { v }),
    guardEnd: (other, side) => rpc('guard_end', { other, side }),
    nameFree: (n, place) => rpc('name_free', { n, place }),
    accept: async (code) => { const n = await rpc('accept_support', { code }); if (!n) throw new Error('code_not_found'); return n; },
    newCode: async () => { const c = await rpc('rotate_invite_code'); if (c) { D.cloud.code = c; save(); } return c; },
    cheers: () => rpc('my_cheers'),
    deleteMe: () => rpc('delete_my_data'),
    // Last 7 days of steps, so the weekly friend challenge uses the same numbers as the phone.
    pushSteps: async (days) => { await session(); try { return await rpc('steps_put', { dev: device(), days }); } catch (e) { if (e.status !== 404) throw e; } const rows = Object.entries(days).map(([day, steps]) => ({ day, steps: Math.max(0, Math.min(100000, Math.round(steps))) }));
      if (rows.length) await call('/rest/v1/daily_steps?on_conflict=user_id,day', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: rows }); },
    week: () => rpc('circle_week'),
    offers: async () => { await session(); return call('/rest/v1/offers?select=id,partner,title,details,lang,city,min_km_30d,url,ends_at&order=min_km_30d.asc&limit=30'); },
    coffee: () => rpc('coffee_mine'), coffeeCode: () => rpc('coffee_code'),
    redeem: (offer) => rpc('redeem_offer', { offer }),
    cheer: async (to, kind) => { await session(); return call('/rest/v1/cheers', { method: 'POST', prefer: 'return=minimal', body: [{ to_user: to, kind }] }); }
  };
})();
