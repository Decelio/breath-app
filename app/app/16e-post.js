// actions of 13c-post.js: order of photos and route, the question before leaving, drafts, saving an edited post
Object.assign(A, {
  'st-sel': (el) => { const box = el.parentElement; if (box.dataset.dragged) { delete box.dataset.dragged; return; } keepBody(); keepPe(); const i = +el.dataset.v; S.stSel = S.stSel === i ? null : i; render(true); },
  'st-mv': (el) => { const i = S.stSel, to = i + +el.dataset.v; S.stSel = to; stMove(el.dataset.w, i, to); },
  'lv-stay': () => { S.leave = null; render(true); },
  'lv-drop': () => { const P = S.posting; if (S.leave === 'edit') S.postEdit = S.pe = null; else { if (P && P.dk) draftDrop(P.dk); S.posting = null; } S.leave = null; render(true); },
  'lv-save': async () => { const P = S.posting; S.leave = null; if (!P) return; if (!await draftSave(P)) { toast(t('mediaErr')); render(true); return; } if (S.posting === P) S.posting = null; render(true); haptic('success'); toast(t('draftSaved')); },
  'lv-pe': () => { S.leave = null; if (S.pe) A['pe-save']({ dataset: { v: S.pe.id } }); },
  'dr-open': (el) => draftOpen(el.dataset.v), 'dr-x': (el) => { draftDrop(el.dataset.v); render(true); },
  'post-edit': (el) => { const p = findPost(el.dataset.v); if (!p) return; const ph = p.orig ? [] : Array.isArray(p.photos) && p.photos.length ? p.photos.slice() : p.photo ? [p.photo] : []; S.postMenu = null; S.stSel = null; S.postEdit = p.id; S.pe = { id: p.id, ph, ra: Math.min(ph.length, +(p.extra || {}).ra || 0), body: p.body || '' }; S.pe.was0 = peState(); render(true); const i = document.getElementById('peBody'); if (i && ph.length < 2) i.focus({ preventScroll: true }); },
  'pe-x': () => peLeave(),
  'pe-save': async (el) => { const id = el.dataset.v, p = findPost(id), E = S.pe; if (!p || !E || E.busy) return; keepPe(); E.busy = true; const v = E.body.trim(), [b0, ph0, ra0] = JSON.parse(E.was0);
    try { if (JSON.stringify(E.ph) !== JSON.stringify(ph0) || E.ra !== ra0) { await Cloud.postArrange(id, E.ph, E.ra); eachPost(id, (q) => { q.photos = E.ph.slice(); q.photo = E.ph[0]; q.extra = Object.assign({}, q.extra, { ra: E.ra }); q.edited_at = new Date().toISOString(); }); E.was0 = JSON.stringify([b0, E.ph, E.ra]); }
      if (v !== b0) { await Cloud.postEdit(id, v); eachPost(id, (q) => { q.body = v; q.edited_at = new Date().toISOString(); }); } if (S.pe === E) S.postEdit = S.pe = null; }
    catch (e) { E.busy = false; toast(t(e.network ? 'netErr' : e.status === 404 || /find the function/i.test(String(e.message)) ? 'serverOldHint' : 'cloudErr')); } render(true); },
});
