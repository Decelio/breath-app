// One in ten (1.0.43, his idea of 2026-12-27): of ten times by car, one on foot or by bike. Little by little: when one is a habit, two.
// D.ten = { w: times by car in a week, k: how many of ten, ts }; only on this phone. Counted: trips of the last 28 days with the answer "by car" (12c-trips). S.ten = { ed: the question is open, n }.
const TEN = { days: 28, max: 60 };
const tenGoal = () => Math.max(1, Math.round(D.ten.w * 4 * D.ten.k / 10));
const tenActs = () => { const f = dayStart(TEN.days - 1); return D.acts.filter((a) => a.car === 'car' && a.ts >= f); };
const tenBar = () => { if (!D.ten) return ''; const g = tenGoal(), n = Math.min(g, tenActs().length); return `<div class="prb" role="img" aria-label="${num(n)}/${num(g)}"><i style="width:${n / g * 100}%"></i></div>`; };
// ten small pictures: k of them go on foot
const tenRow = (k) => `<div class="tenr" aria-hidden="true">${[...Array(10)].map((_, i) => `<i class="${i < k ? 'on' : ''}">${ic(i < k ? (i % 2 ? 'bike' : 'walk') : 'car', 22)}</i>`).join('')}</div>`;
const tenRing = (n, g) => { const r = 52, c = 2 * Math.PI * r, f = Math.min(1, n / g); return `<div class="tenc"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--line)" stroke-width="12"/>${f > 0 ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--green)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/>` : ''}</svg><div role="status"><b>${num(n)}</b><span>${tf('tenOf', { n: num(g) })}</span></div></div>`; };
const tenEntry = () => `<button class="saopt" data-a="ten"><span>${ic('walk', 22)}</span><div class="grow"><b>${t('tenT')}</b><div class="mut">${D.ten ? tf('tenShort', { a: num(tenActs().length), b: num(tenGoal()) }) : t('tenSub')}</div></div>${ic('chev', 18)}</button>`;
function vTen() { const X = S.ten, head = `<div class="row between"><h3>${t('tenT')}</h3>${ib('ten')}</div>`;
  if (!D.ten || X.ed) return sheet('ten-x', `${head}${tenRow(1)}<p style="margin:0;line-height:1.8">${t('tenP')}</p><b>${t('tenQ')}</b>
   <div class="row prn"><button class="icon" data-a="ten-n" data-v="-1" aria-label="${t('prLess')}">−</button><b aria-live="polite">${num(X.n)}</b><button class="icon" data-a="ten-n" data-v="1" aria-label="${t('prMore')}">+</button></div>
   <div class="mut" style="line-height:1.6">${t('tenQh')}</div><div class="tint c-green" role="status" style="line-height:1.7">${tf('tenGoal', { n: num(Math.max(1, Math.round(X.n * 4 * (D.ten ? D.ten.k : 1) / 10))) })}</div><button class="btn" data-a="ten-go">${t(D.ten ? 'save' : 'tenGo')}</button>`);
  const L = tenActs(), n = L.length, g = tenGoal(), km = sum(L, (a) => +a.km || 0), co = sum(L, (a) => a.co2 || 0), k = D.ten.k;
  return sheet('ten-x', `${head}${tenRow(k)}${tenRing(n, g)}<p style="margin:0;line-height:1.8;text-align:center">${n >= g ? tf('tenDone', { k: num(k) }) : tf('tenLeft', { n: num(g - n) })}</p>
   ${n ? `<div class="mut" style="text-align:center;line-height:1.7">${tf('tenSum', { km: num(km, 1), g: co2Txt(co) })}</div>` : ''}${co2Open()}
   ${n >= g && k < 5 ? `<button class="btn" data-a="ten-up">${tf('tenUp', { k: num(k + 1) })}</button>` : `<button class="btn" data-a="ten-plan">${ic('route', 18)}${t('tenPlan')}</button>`}
   <div class="row" style="gap:10px"><button class="btn sm soft grow" data-a="ten-ed">${t('tenEd')}</button><button class="btn sm line grow" data-a="ten-off">${t('tenOff')}</button></div>`); }
Object.assign(A, {
  ten: () => { S.why = null; S.ten = { ed: !D.ten, n: D.ten ? D.ten.w : 7 }; render(true); }, 'ten-x': () => { S.ten = null; render(true); },
  'ten-n': (el) => { S.ten.n = Math.max(1, Math.min(TEN.max, S.ten.n + +el.dataset.v)); haptic('light'); render(true); },
  'ten-go': () => { D.ten = { w: S.ten.n, k: D.ten ? D.ten.k : 1, ts: Date.now() }; S.ten.ed = false; save(); haptic('success'); render(true); },
  'ten-up': () => { D.ten.k = Math.min(5, D.ten.k + 1); save(); haptic('success'); render(true); }, 'ten-ed': () => { S.ten = { ed: true, n: D.ten.w }; render(true); },
  'ten-off': () => { D.ten = null; S.ten = null; save(); render(true); }, 'ten-plan': () => { S.ten = null; planOpen('walk'); },
});
