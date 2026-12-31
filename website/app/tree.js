// Tiny Tree, Breath's assistant (1.0.15). A small animated tree on every main screen that reacts to where you are
// and to what you just did. Tap it to ask anything about Breath or your own numbers.
// Brain, in this order: (1) your own numbers, answered on the phone; (2) the app's built-in explanations (the (i) texts)
// in your language; (3) only then, if switched on, an AI answer through the Supabase "assistant" function (daily limit).
// Nothing personal is sent to the AI: only the question, the screen name, the language and a few rounded totals.
{
const { S, D, t, tf, esc, ic, num, render, haptic, A, stepsToday, streak, level, INFO_T, save } = window.BreathApp;

(function treeStyles() {
  const st = document.createElement('style');
  st.textContent = `
.tt-fab{position:absolute;inset-inline-end:10px;bottom:92px;z-index:15;width:62px;height:62px;border:0;background:none;padding:0;filter:drop-shadow(0 4px 8px rgba(0,0,0,.18));cursor:pointer}
#app:has(.tt-fab) .scr{padding-bottom:110px}
.tt-fab svg{animation:ttBob 3.2s ease-in-out infinite;transform-origin:50% 100%}
.tt-fab.react svg{animation:ttHop .7s ease-out 2}
@keyframes ttBob{0%,100%{transform:rotate(-3deg) translateY(0)}50%{transform:rotate(3deg) translateY(-3px)}}
@keyframes ttHop{0%{transform:translateY(0) scale(1)}40%{transform:translateY(-14px) scale(1.06)}100%{transform:translateY(0) scale(1)}}
.tt-say{position:absolute;inset-inline-end:76px;bottom:110px;z-index:15;max-width:220px;background:var(--card);color:var(--ink);border-radius:16px 16px 4px 16px;padding:9px 12px;font-size:14px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.16);animation:ttIn .3s ease-out}
[dir=rtl] .tt-say{border-radius:16px 16px 16px 4px}
@keyframes ttIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.tt-msg{max-width:88%;padding:9px 12px;border-radius:16px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;line-height:1.45}
.tt-msg.me{align-self:flex-end;background:#E1F8CF;color:#0F1A14;border-radius:16px 16px 4px 16px}
.tt-msg.tree{align-self:flex-start;background:var(--bg);color:var(--ink);border-radius:16px 16px 16px 4px}
[data-theme=dark] .tt-msg.me{background:#2B5278;color:#E8EEF7}
`;
  document.head.appendChild(st);
})();

window.Tree = (() => {
  const MAIN = ['home', 'insights', 'together', 'me'];
  // what the tree feels on each screen (Nafi moods: happy, cheer, wave, walk, wow, sleepy, calm)
  const MOOD = { home: 'happy', insights: 'wow', together: 'wave', me: 'calm', track: 'walk', summary: 'cheer', impact: 'cheer' };
  // questions it suggests on each screen (keys of texts in i18n*.js)
  const ASK = {
    home: ['tq_steps', 'tq_points', 'tq_tips', 'tq_earth'],
    insights: ['tq_week', 'tq_co2', 'tq_ranks', 'tq_streak'],
    together: ['tq_guardian', 'tq_invite', 'tq_groups', 'tq_safety'],
    me: ['tq_privacy', 'tq_notif', 'tq_data', 'tq_streak']
  };
  let sayTimer = null;
  const night = () => { const h = new Date().getHours(); return h >= 23 || h < 6; };
  const mood = () => S.ttMood || (night() ? 'sleepy' : MOOD[S.screen] || 'happy');

  // ---------- the button on every main screen ----------
  function fab() {
    // only on the main pages (not in settings lists or sheets, where it would cover buttons)
    if (!MAIN.includes(S.screen) || (S.screen === 'together' && ['guard', 'chats', 'ranks'].includes(S.togTab)) || S.meSub || S.cv || S.tt || S.group || S.person || S.post || S.posting || S.chNew || S.detail || S.remFor || D.settings.ttOff) return '';
    return `<button class="tt-fab ${S.ttReact ? 'react' : ''}" data-a="tt-open" aria-label="${t('ttAsk')}">${window.Nafi(mood(), 62, level())}</button>${S.ttSay && S.screen !== 'together' ? `<div class="tt-say" role="status" data-a="tt-open">${esc(S.ttSay)}</div>` : ''}`;
  }
  // Guardian and Together are full of buttons: there it stands at the end of the page (1.0.58)
  const row = () => D.settings.ttOff ? '' : `<button class="tt-row" data-a="tt-open">${window.Nafi(mood(), 56, level())}<span>${t('ttAsk')}</span></button>`;
  // a short line the first time you open each screen today, then it stays quiet
  function greet(screen) {
    if (!MAIN.includes(screen) || D.settings.ttOff) return;
    const key = new Date().toDateString() + screen; D.settings.ttSeen = D.settings.ttSeen || {};
    if (D.settings.ttSeen[screen] === key) return; D.settings.ttSeen[screen] = key; save();
    say(t('tt_hi_' + screen));
  }
  function say(text, m) { S.ttSay = text; if (m) S.ttMood = m; S.ttReact = true; render(true); clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { S.ttSay = ''; S.ttMood = null; S.ttReact = false; render(true); }, 5000); }
  // reactions from elsewhere in the app (goal reached, activity saved, message sent …)
  function react(kind) { const M = { goal: ['cheer', 'tt_r_goal'], saved: ['cheer', 'tt_r_saved'], friend: ['wave', 'tt_r_friend'], streak: ['wow', 'tt_r_streak'] }[kind]; if (M) say(t(M[1]), M[0]); }

  // ---------- the conversation sheet ----------
  function vSheet() {
    const T = S.tt, M = T.msgs, asks = ASK[T.screen] || ASK.home;
    return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="tt-close"><div class="card col c-green" data-a="noop" style="border-radius:28px 28px 0 0;padding:16px;gap:10px;max-height:88%;min-height:60%">
     <div class="row" style="gap:10px">${window.Nafi(T.busy ? 'wow' : 'happy', 56, level())}<div class="grow"><b style="font-size:18px">${t('ttName')}</b><div class="mut" style="font-size:13px">${t('ttSub')}</div></div><button class="icon" data-a="tt-close" aria-label="${t('close')}">${ic('x', 20)}</button></div>
     <div class="col" id="ttBox" style="gap:8px;overflow-y:auto;flex:1;min-height:120px">
      ${M.map((m) => `<div class="tt-msg ${m.me ? 'me' : 'tree'}" dir="auto">${esc(m.text)}${m.ai ? `<div class="mut" style="font-size:11px;margin-top:4px">${t('ttAiNote')}</div>` : ''}</div>`).join('')}
      ${T.busy ? `<div class="tt-msg tree">…</div>` : ''}</div>
     <div class="row" style="gap:6px;flex-wrap:wrap">${asks.map((k) => `<button class="chip" data-a="tt-q" data-v="${k}" style="min-height:38px;font-size:13.5px">${esc(t(k))}</button>`).join('')}</div>
     <div class="row" style="gap:6px"><input id="ttIn" class="txt grow" style="min-width:0;width:auto;flex:1" maxlength="300" placeholder="${t('ttPlaceholder')}" aria-label="${t('ttAsk')}"><button class="btn" data-a="tt-send" aria-label="${t('send')}" ${T.busy ? 'disabled' : ''}>${ic('send', 18)}</button></div>
     <button class="mut" data-a="tt-hide" style="background:none;border:0;font-size:12.5px;text-decoration:underline;min-height:44px">${t('ttHide')}</button></div></div>`;
  }
  function open() { S.tt = { screen: S.screen, msgs: [{ text: t('tt_open_' + (MAIN.includes(S.screen) ? S.screen : 'home')) }], busy: false }; S.ttSay = ''; render(true); }
  const AI = !!(window.BREATH_CONFIG || {}).assistant;   // the paid AI answers are off until the owner turns them on in config.js
  async function ask(q, key) {
    const T = S.tt; if (!T || !q.trim() || T.busy) return;
    if (!key && window.BreathApp.eggAsk(q)) return;
    T.msgs.push({ me: true, text: q.trim() }); T.busy = true; render(true); bottom();
    const local = (key && answerKey(key)) || answerLocal(q);
    if (local) { await new Promise((r) => setTimeout(r, 350)); T.msgs.push({ text: local }); }
    else if (!AI) { await new Promise((r) => setTimeout(r, 350)); T.msgs.push({ text: t('ttNoAnswer') }); }
    else {
      try { const a = await Cloud.askTree(q.trim(), { screen: T.screen, lang: D.lang, stats: stats() }); T.msgs.push({ text: a || t('ttNoAnswer'), ai: !!a }); }
      catch (e) { const m = String(e.message); T.msgs.push({ text: t(m.includes('quota') ? 'ttQuota' : e.status === 404 || m.includes('not_set') ? 'ttOffline' : e.network ? 'netErr' : 'ttNoAnswer') }); }
    }
    T.busy = false; haptic('light'); if (S.tt === T) { render(true); bottom(); }
  }
  const bottom = () => { const b = document.getElementById('ttBox'); if (b) b.scrollTop = b.scrollHeight; };

  // ---------- brain 1: my numbers ----------
  const dayMs = 864e5;
  function stats() {
    const week = (D.acts || []).filter((a) => a.ts > Date.now() - 7 * dayMs);
    return { stepsToday: Math.round(stepsToday() / 100) * 100, weekKm: +week.reduce((x, a) => x + (+a.km || 0), 0).toFixed(1),
      weekCo2: +week.reduce((x, a) => x + (+a.co2 || 0), 0).toFixed(2), totalCo2: +(D.acts || []).reduce((x, a) => x + (+a.co2 || 0), 0).toFixed(1),
      streak: streak(), points: D.points || 0, level: level(), goal: D.profile.goalSteps || 0 };
  }
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک').replace(/[^\p{L}\p{N}\s]/gu, ' ');
  const has = (q, key) => t(key).split('|').some((w) => w && q.includes(norm(w).trim()));
  // every suggested question, and many typed ones, have a sure answer on the phone (no internet needed)
  function answerKey(k) { const s = stats();
    if (k === 'steps') return tf('ta_steps', { n: num(stepsToday()), goal: num(s.goal), left: num(Math.max(0, s.goal - stepsToday())) });
    if (k === 'week') return tf('ta_week', { km: num(s.weekKm, 1), co2: num(s.weekCo2, 2) });
    if (k === 'streak') return tf('ta_streak', { n: num(s.streak) });
    if (k === 'points') return tf('ta_points', { n: num(s.points), lv: num(s.level) });
    if (k === 'health') return t('ta_health'); if (k === 'week') return t('ta_week');
    if (k === 'co2') return tf('ta_co2', { co2: num(s.totalCo2, 1) });
    if (k === 'who') return tf('ta_who', { l: t('lv' + s.level) });
    const I = { hide: 'hide', soil: 'soil', earth: 'earth', ranks: 'ranks', guardian: 'guardians', groups: 'groups', rewards: 'rewards', challenge: 'challenges', daily: 'daily', trips: 'trips', ten: 'ten' }[k];
    if (I) return t('info_' + I); if (k === 'forgot') return t('gAccP');
    return ['rest', 'tips', 'invite', 'safety', 'privacy', 'notif', 'data', 'share', 'page', 'hi', 'thanks', 'water', 'voice', 'auto', 'battery', 'mutual'].includes(k) ? t('ta_' + k) : ''; }
  // words that point to one answer, in all five languages (checked in this order)
  const KNOW = [
    ['week', ['last week', 'start of the week', 'motivat', 'اول هفته', 'شروع هفته', 'هفته پیش', 'هفتهٔ پیش', 'جمله انگیزشی', 'جملهٔ انگیزشی', 'settimana scorsa', 'letzte woche', 'vorige week']],
    ['health', ['calorie', 'kcal', 'health', 'healthy', 'weight', 'کالری', 'سلامت', 'سالم', 'وزنم', 'calori', 'salute', 'il mio peso', 'kalori', 'gesund', 'gewicht', 'gezond']],
    ['forgot', ['forgot', 'password', 'رمزم', 'رمز عبور', 'فراموش', 'dimenticat', 'vergessen', 'vergeten', 'passwort', 'wachtwoord']], ['daily', ['everyday way', 'commute', 'way to work', 'راه هر روز', 'محل کار', 'دانشگاه', 'ogni giorno', 'täglicher weg', 'täglichen weg', 'arbeitsweg', 'dagelijkse weg']], ['ten', ['one in ten', '10 percent', 'ten percent', 'یکی از ده', 'از هر ده', 'ده درصد', '۱۰ درصد', '10 درصد', 'una su dieci', 'eine von zehn', 'een op tien', 'één op tien']], ['trips', ['instead of the car', 'instead of a car', 'به جای ماشین', 'سفر بدون ماشین']],
    ['rest', ['ill', 'sick', 'travel', 'مریض', 'بیمار', 'سفر', 'حالم', 'malat', 'viaggio', 'krank', 'reise', 'ziek', 'op reis']], ['soil', ['missed', 'miss a day', 'streak lost', 'قطره', 'صفر شد', 'یک روز نر', 'یه روز نر', 'جا ماند', 'جا موند', 'persa', 'verpasst', 'gemist']],
    ['hide', ['hide', 'hidden day', 'پنهان', 'قایم', 'مخفی', 'nascond', 'verberg', 'verbirg']],
    ['notif', ['notif', 'اعلان', 'نوتیف', 'benachricht', 'melding']], ['privacy', ['who can see', 'privacy', 'private', 'حریم', 'چه کسی', 'کی میبین', 'کی می بین', 'chi vede', 'wer sieht', 'privat', 'wie ziet', 'zichtbaar']],
    ['data', ['delete', 'my data', 'حذف', 'پاک کن', 'داده', 'cancell', 'miei dati', 'lösch', 'daten', 'verwijder', 'gegevens']], ['safety', ['safe', 'kids', 'child', 'امن', 'کودک', 'بچه', 'sicur', 'bambin', 'sicher', 'kinder', 'veilig', 'kinderen']],
    ['guardian', ['guardian', 'نگاهبان', 'نگهبان', 'guardian', 'bewaker', 'begleiter']], ['invite', ['invite', 'contacts', 'مخاطب', 'دعوت', 'invit', 'einlad', 'uitnodig']], ['groups', ['group', 'گروه', 'grupp', 'groep']], ['challenge', ['challenge', 'چالش', 'sfid', 'herausforder', 'uitdaging']],
    ['page', ['my page', 'public page', 'change my name', 'edit my name', 'follow', 'اسمم', 'اسم خودم', 'صفحه', 'دنبال', 'pagina', 'seite', 'folg', 'volg']], ['share', ['share', 'video', 'film', 'ویدئو', 'ویدیو', 'فیلم', 'instagram', 'story', 'اشتراک', 'استوری', 'اینستا', 'condivid', 'storia', 'teilen', 'delen']],
    ['mutual', ['mutual', 'همیاری', 'mutualis', 'gegenseit', 'wederker']], ['rewards', ['reward', 'coffee', 'discount', 'پاداش', 'جایزه', 'قهوه', 'تخفیف', 'premi', 'scont', 'belohn', 'rabatt', 'beloning', 'korting']], ['ranks', ['rank', 'رتبه', 'classific', 'rangliste', 'ranglijst']],
    ['earth', ['earth score', 'امتیاز زمین', 'earth', 'punteggio terra', 'erd', 'aarde']], ['voice', ['voice', 'صوتی', 'صدا', 'vocal', 'sprach', 'spraak']], ['water', ['water', 'drink', 'آب', 'acqua', 'wasser', 'trink']], ['battery', ['battery', 'باتری', 'batteri', 'akku', 'batterij']],
    ['auto', ['automatic', 'by itself', 'خودکار', 'خودش', 'automatic', 'automatisch', 'da solo', 'vanzelf']], 
    ['plan', ['find a route', 'find the way', 'way to', 'tram', 'bus ', 'metro', 'مسیریاب', 'مسیر پیدا', 'تراموا', 'اتوبوس', 'مترو', 'راه تا', 'percorso', 'strada', 'weg nach', 'straßenbahn', 'route naar']], ['account', ['e-mail', 'email', 'password', 'log in', 'sign in', 'new phone', 'ایمیل', 'رمز', 'گوشی جدید', 'گوشی تازه', 'حساب', 'nuovo telefono', 'accedi', 'passwort', 'neues handy', 'anmeld', 'wachtwoord', 'nieuwe telefoon', 'inlog']], ['city', ['city', 'country', 'شهرها', 'کشور', 'رتبه شهر',  'città', 'paese', 'städte', 'länder', 'steden', 'landen']],
    ['who', ['who are you', 'your name', 'تو کی', 'کی هستی', 'اسمت', 'chi sei', 'wer bist', 'wie ben']], ['thanks', ['thank', 'ممنون', 'مرسی', 'تشکر', 'grazie', 'danke', 'dank', 'bedankt']], ['hi', ['hello', 'hi ', 'hey', 'سلام', 'درود', 'ciao', 'hallo', 'hoi']]
  ];
  function answerLocal(raw) {
    const q = ' ' + norm(raw) + ' ', s = stats();
    for (const [k, w] of KNOW) if (w.some((x) => q.includes(' ' + x) || (/[^\x00-\x7f]/.test(x) && q.includes(x)))) return answerKey(k);
    if (has(q, 'tk_tips')) return answerKey('tips'); if (has(q, 'tk_streak')) return answerKey('streak'); if (has(q, 'tk_co2')) return answerKey('co2'); if (has(q, 'tk_points')) return answerKey('points');
    if (has(q, 'tk_week')) return answerKey('week'); if (has(q, 'tk_steps')) return answerKey('steps');
    // ---------- brain 2: the app's own explanations, by word overlap with the question ----------
    // meaningful words only (short Latin words like "the", "who" match everything); a word in a title counts triple
    const words = [...new Set(q.split(/\s+/).filter((w) => w.length >= (/^[a-z0-9]+$/.test(w) ? 4 : 3)))];
    let best = null, score = 0, hits = 0, titleHit = false;
    for (const [k, title] of Object.entries(INFO_T)) {
      const tt = norm(t(title)), text = tt + ' ' + norm(t('info_' + k)); let sc = 0, n = 0, th = false;
      for (const w of words) if (text.includes(w)) { n++; if (tt.includes(w)) { sc += 3; th = true; } else sc += 1; }
      if (sc > score) { score = sc; best = k; hits = n; titleHit = th; }
    }
    return best && (titleHit || hits >= 2) && score >= 3 ? t(INFO_T[best]) + '\n' + t('info_' + best) : '';
  }

  Object.assign(A, {
    'tt-open': () => open(),
    'tt-close': () => { S.tt = null; render(true); },
    'tt-q': (el) => ask(t(el.dataset.v), el.dataset.v.slice(3)),
    'tt-send': () => { const i = document.getElementById('ttIn'); const v = i ? i.value : ''; if (i) i.value = ''; ask(v); },
    'tt-hide': () => { D.settings.ttOff = true; save(); S.tt = null; render(true); },
    'tt-show': () => { D.settings.ttOff = false; save(); render(true); }
  });
  document.addEventListener('keydown', (e) => { if (e.target && e.target.id === 'ttIn' && e.key === 'Enter') A['tt-send'](); });
  return { row, fab, vSheet, greet, react, say, answerLocal, stats };
})();
}
