// @mentions (1.0.22): type @ in a comment, a post, a chat or a group and pick a person.
// The server ranks the list: friends, people of the same group, public pages, then anyone whose full ID was typed.
// It also decides who is told (mention_tell in schema.sql): only people who can open that place.
{
/* global Cloud */
const { S, D, t, esc, face, loadFaces, openPerson, toast, A, Chat } = Object.assign({ Chat: window.Chat }, window.BreathApp);
const FIELDS = { cvIn: 'chat', cmtIn: 'post', postBody: 'new', peBody: 'new' };
const TAG = /(^|[^\w.@/])@([a-z0-9._]{3,20})(?![\w.])/gi, TYPING = /(?:^|[^\w.@/])@([^\s@]{0,20})$/;
const cache = new Map();
let box = null, st = null, seq = 0, timer = null;

window.Mention = (() => {
  // already escaped text -> the same text with tappable names (links are left alone by the callers)
  const mark = (html) => html.replace(TAG, (m, pre, h) => { const id = h.replace(/\.+$/, ''), dots = h.slice(id.length); return id.length < 3 ? m : `${pre}<span class="at" role="link" tabindex="0" data-a="at-open" data-v="${id.toLowerCase()}" dir="ltr">@${id}</span>${dots}`; });
  const text = (raw) => String(raw || '').split(/(https?:\/\/[^\s]+)/).map((x, i) => i % 2 ? esc(x) : mark(esc(x))).join('');
  const where = (id) => { const k = FIELDS[id]; return k === 'chat' && S.cv ? (S.cv.k === 'g' ? { grp: S.cv.id } : { dm: S.cv.id }) : k === 'post' && S.post ? { post: S.post } : {}; };
  function token(el) { if (el.selectionStart == null || el.selectionStart !== el.selectionEnd) return null; const m = TYPING.exec(el.value.slice(0, el.selectionStart)); return m ? { q: m[1], from: el.selectionStart - m[1].length - 1, to: el.selectionStart } : null; }
  const hide = () => { st = null; seq++; clearTimeout(timer); if (box) box.hidden = true; };
  async function look(el) {
    const k = el && FIELDS[el.id] && Cloud.enabled && D.cloud.uid ? token(el) : null; if (!k) return hide();
    const w = where(el.id), key = JSON.stringify(w) + '|' + k.q.toLowerCase(), my = ++seq; clearTimeout(timer);
    const show = (L) => { if (my !== seq) return; if (!L.length) return hide(); st = { id: el.id, L, k, i: -1 }; paint(); loadFaces(L.map((x) => x.user_id)).then(() => { if (st) paint(); }); };
    const c = cache.get(key); if (c && Date.now() - c.at < 60e3) return show(c.L);
    timer = setTimeout(async () => { try { const L = await Cloud.mentions(k.q, w) || []; cache.set(key, { at: Date.now(), L }); if (cache.size > 80) cache.delete(cache.keys().next().value); show(L); } catch (e) { hide(); /* older server or no network: plain typing goes on */ } }, k.q ? 140 : 0);
  }
  function paint() {
    const el = st && document.getElementById(st.id); if (!el) return hide();
    if (!box) { box = document.createElement('div'); box.className = 'atbox'; box.setAttribute('role', 'listbox'); document.body.appendChild(box);
      box.addEventListener('pointerdown', (e) => e.preventDefault());       // the keyboard stays open
      box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); }); }
    const REL = { friend: 'atFriend', member: 'atMember', public: 'atPublic' };
    box.setAttribute('aria-label', t('atList')); box.dir = document.documentElement.dir;
    box.innerHTML = st.L.map((x, i) => `<button type="button" role="option" data-i="${i}" aria-selected="${i === st.i}">${face(x.user_id, x.name)}<span class="grow"><b dir="auto">${esc(x.name)}</b><small><bdi dir="ltr">@${esc(x.handle)}</bdi>${x.sees === false ? ' · ' + t('atCant') : REL[x.relation] ? ' · ' + t(REL[x.relation]) : ''}</small></span></button>`).join('');
    box.hidden = false; place(el);
  }
  function place(el) { const r = (el.closest('.tg-pill, .cbar') || el).getBoundingClientRect(), up = r.top - 8, down = innerHeight - r.bottom - 8, above = up >= Math.min(200, down) || up > down;
    Object.assign(box.style, { left: r.left + 'px', width: r.width + 'px', maxHeight: Math.max(110, Math.min(264, above ? up - 8 : down)) + 'px', top: above ? 'auto' : r.bottom + 6 + 'px', bottom: above ? innerHeight - r.top + 6 + 'px' : 'auto' }); }
  function pick(i) { const x = st && st.L[i], el = st && document.getElementById(st.id); if (!x || !el) return hide(); const { from, to } = st.k, add = '@' + x.handle + ' ';
    el.value = el.value.slice(0, from) + add + el.value.slice(to).replace(/^ /, ''); const c = from + add.length; el.focus(); el.setSelectionRange(c, c); hide(); el.dispatchEvent(new Event('input', { bubbles: true })); }
  // keys go to the list only after the person moved into it with the arrows; Enter alone still sends
  function key(e) { if (!st || !box || box.hidden || e.target.id !== st.id) return; const n = st.L.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { st.i = st.i < 0 ? (e.key === 'ArrowUp' ? n - 1 : 0) : (st.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; paint(); }
    else if ((e.key === 'Enter' && st.i >= 0) || e.key === 'Tab') pick(Math.max(0, st.i)); else if (e.key === 'Escape') hide(); else return;
    e.preventDefault(); e.stopImmediatePropagation(); }
  document.addEventListener('input', (e) => { if (e.target && FIELDS[e.target.id]) look(e.target); });
  document.addEventListener('keydown', key, true);
  document.addEventListener('click', (e) => { if (e.target && FIELDS[e.target.id]) look(e.target); else if (st && !(box && box.contains(e.target))) hide(); });
  window.addEventListener('resize', () => { if (st) paint(); });
  // after every redraw: keep the list on its field, or close it when the field is gone
  const after = () => { if (st) { if (document.getElementById(st.id)) paint(); else hide(); } };
  A['at-open'] = async (el) => { const h = el.dataset.v, go = (id, n) => { hide(); if (S.cv) Chat.close(); openPerson(id, n); };
    if (h === D.cloud.handle) return go(D.cloud.uid, D.profile.name);
    try { const L = await Cloud.mentions(h, S.cv && S.cv.k === 'g' ? { grp: S.cv.id } : S.post ? { post: S.post } : {}) || [], x = L.find((y) => y.handle === h); if (x) go(x.user_id, x.name); else toast(t('atNone')); }
    catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } };
  return { text, mark, after, hide, open: () => !!st };
})();
}
