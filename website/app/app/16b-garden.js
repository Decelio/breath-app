// A Guardian sees how somebody's garden goes (week and month against the ones before) and sends a word that fits (1.0.33). S.gg = { id, j, span, text, i, sent, busy }
const GG_IC = { active: 'leaf', quiet: 'cal', run: 'chart', km: 'route', goal: 'target' };
async function loadGarden(id) { if (S.gg && S.gg.id === id && S.gg.j) { S.gg.fresh = 0; } else S.gg = { id, j: null, span: 'week', text: null, i: 0 }; const G = S.gg; let j;
  try { j = await Cloud.guardGarden(id); } catch (e) { j = { ok: false, old: e.status === 404, err: e.status !== 404 }; } if (S.gg !== G) return; G.j = j; if (S.person === id) render(true); }
const ggWord = (G, name) => tf('gm_' + Garden.mood(G.j) + (G.i % 2 ? 2 : 1), { name });
function vGuardGarden(p) { const G = S.gg, j = G && G.id === p.id && G.j; if (!j) return S.gg && S.gg.id === p.id ? '<div class="skel"></div>' : ''; if (j.old) return ''; if (j.err) return `<div class="mut">${t('cloudErr')}</div>`;
  if (!j.ok) return `<div class="mut">${tf('statsHidden', { name: `<bdi>${esc(p.name)}</bdi>` })}</div>`;
  const s = j[G.span] || {}, was = s.before && s.before.full, R = Garden.rows(j, G.span), val = (k, v) => v == null ? '–' : k === 'km' ? num(v, 1) : k === 'goal' ? num(v) + (D.lang === 'fa' ? '٪' : '%') : num(v);
  const diff = (r) => r.d == null ? '' : r.d === 0 ? `<span class="mut">${t('ggSame')}</span>` : `<b dir="ltr" class="${(r.k === 'quiet' ? r.d < 0 : r.d > 0) ? 'gup' : ''}">${r.d > 0 ? '+' : '−'}${val(r.k, Math.abs(r.d))}</b>`;
  const word = G.text != null ? G.text : ggWord(G, p.name);
  return `<div class="row between"><h3>${t('ggT')}</h3>${ib('garden')}</div>
   <div class="seg" role="tablist">${['week', 'month'].map((k) => `<button role="tab" aria-selected="${G.span === k}" class="${G.span === k ? 'on' : ''}" data-a="gg-span" data-v="${k}">${t('gg_' + k)}</button>`).join('')}</div>
   ${(s.now || {}).days ? `<table class="ggt"><thead><tr><th></th><th>${t('ggNow_' + G.span)}</th><th>${t('ggWas_' + G.span)}</th><th>${t('ggDiff')}</th></tr></thead><tbody>${R.map((r) => `<tr><th scope="row">${ic(GG_IC[r.k], 16)}<span>${t('ggr_' + r.k)}</span></th><td><b>${val(r.k, r.now)}</b></td><td>${val(r.k, r.was)}</td><td>${diff(r)}</td></tr>`).join('')}</tbody></table>${was ? '' : `<div class="mut">${t('ggNoWas')}</div>`}` : `<div class="mut">${t('ggNone')}</div>`}
   ${j.full ? '' : `<div class="tint row" style="gap:10px"><div class="grow mut" style="color:var(--ink)">${tf('ggPart', { name: `<bdi>${esc(p.name)}</bdi>` })}</div>${G.asked ? `<span class="pill c-green">${ic('check', 14)}${t('ggAsked')}</span>` : `<button class="btn sm soft" data-a="gg-ask">${t('ggAsk')}</button>`}</div>`}
   <div class="mut">${t('ggCare')}</div>
   <b>${t('ggWordT')}</b><textarea id="ggWord" class="txt" rows="4" maxlength="500" dir="auto" aria-label="${t('ggWordT')}">${esc(word)}</textarea>
   <div class="row" style="gap:8px"><button class="btn grow" data-a="gg-send" ${G.busy ? 'disabled' : ''}>${ic('send', 18)}${t('ggSend')}</button><button class="btn soft" data-a="gg-other">${t('ggOther')}</button></div>${G.sent ? `<span class="pill c-green">${ic('check', 14)}${t('ggSent')}</span>` : ''}`; }
Object.assign(A, {
  'gg-span': (el) => { S.gg.span = el.dataset.v; render(true); },
  'gg-other': () => { S.gg.i++; S.gg.text = null; S.gg.sent = false; render(true); },
  'gg-send': async () => { const G = S.gg, el = document.getElementById('ggWord'), x = ((el || {}).value || '').trim(); if (!x || G.busy) return; G.busy = true; G.text = x; render(true);
    try { await Cloud.dmPost(G.id, x); G.sent = true; G.text = null; G.i++; haptic('success'); toast(t('ggSent')); } catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } G.busy = false; render(true); },
  'gg-ask': async () => { const G = S.gg; if (G.asked) return; G.asked = true; render(true); try { await Cloud.dmPost(G.id, t('ggAskMsg')); toast(t('ggAsked')); } catch (e) { G.asked = false; toast(t(e.network ? 'netErr' : 'cloudErr')); render(true); } }
});
document.addEventListener('input', (e) => { if (e.target && e.target.id === 'ggWord' && S.gg) { S.gg.text = e.target.value; S.gg.sent = false; } });
// what I let my Guardians see beyond recorded activities: the phone decides, the server follows (after a new installation it is off again)
async function syncGuardFull() { const on = !!D.settings.sees.garden; if (!Cloud.enabled || !D.cloud.uid || D.cloud.guardFull === on) return; try { await Cloud.setGuardFull(on); D.cloud.guardFull = on; save(); } catch (e) {} }
