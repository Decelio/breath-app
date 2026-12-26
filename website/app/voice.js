// Breath's voice brain (1.0.21): turns a spoken sentence into what the person wants. Works on the phone, in five languages, without internet.
// It looks for ideas (concepts) in the sentence instead of fixed commands, forgives small mistakes of the speech service,
// understands questions about any number and period, and remembers the last question ("and yesterday?").
{
const norm = (x) => String(x || '').toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[آأإ]/g, 'ا').replace(/ۀ|ة/g, 'ه').replace(/\u0640/g, '').replace(/[\u064b-\u065f\u0670]/g, '').replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/\u200c/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/(\d)[.,٬](\d{3})\b/g, '$1$2').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
// "=word" must match exactly, "word" matches as the beginning of a word, "two words" as a phrase
const C = {
  walk: 'walk|stroll|پیاده|قدم بزن|قدم زدن|راه رفتن|راه برم|راه بریم|cammin|passegg|=gehen|spazier|zu fuss|wandel|=lopen',
  run: '=run|running|jog|=دو|دویدن|بدو|دویدم|میدوم|=corsa|corr|=laufen|=lauf|jogg|=rennen|hardlo|=ren',
  hike: 'hik|trek|کوه|escursion|wander|bergwandel|bergtocht',
  bike: 'bike|bicycl|cycl|=ride|دوچرخه|رکاب|=bici|biciclet|pedal|fahrrad|=rad|radfahr|radtour|fiets',
  mtb: 'mountain bike|mountainbik|=mtb|دوچرخه کوه|mountainbike', wheel: 'wheelchair|ویلچر|sedia a rotelle|carrozzina|rollstuhl|rolstoel',
  start: 'start|begin|=go|lets go|let s go|شروع|بریم|برم|راه بنداز|راه بیفت|ثبت کن|ضبط کن|=record|می خواهم|میخوام|می خوام|inizi|avvia|=parti|andiamo|=vai|registra|start|beginn|=los|losgeh|aufzeich|aufnehm|beginn|=ga|gaan|opnem',
  finish: 'finish|=stop|=end|=done|end it|پایان|تمام|تموم|بس است|بسه|متوقف|=fine|termin|ferma|=basta|beend|stopp|=fertig|=ende|stop|klaar|beeindig',
  pause: 'pause|=wait|hold on|توقف|صبر کن|وایسا|مکث|=پاز|pausa|aspetta|pausier|=warte|pauze|wacht',
  resume: 'resume|continue|carry on|keep going|ادامه|دوباره شروع|riprend|continua|weiter|fortsetz|hervat|verder|doorgaan',
  cancel: '=cancel|never mind|nevermind|forget it|لغو|بیخیال|بی خیال|ولش کن|=نه|annulla|lascia perdere|=no|abbrech|vergiss|=nein|annuleer|laat maar|=nee',
  yes: '=yes|=yeah|=yep|=sure|=ok|=okay|send it|=بله|=اره|=باشه|بفرست|=حتما|=si|=certo|=ja|=klar|mach das|=jawohl|=prima|doe maar',
  q: 'how many|how much|how far|how long|=how|=what|whats|=when|did i|have i|=which|tell me|چقدر|چند|=چطور|چیه|چی|=کی|کجا|کدوم|کدام|=ایا|بگو|رفتم|زدم|دویدم|داشتم|=quant|quanti|quante|quanto|=come|=cosa|quale|quando|dimmi|ho fatto|wie viel|wieviel|wie weit|wie lange|=wie|=was|=wann|welch|habe ich|hab ich|sag mir|hoeveel|hoe ver|hoe lang|=hoe|=wat|welke|wanneer|heb ik|vertel',
  steps: 'step|قدم|passi|schritt|stappen', km: 'distance|kilomet|=km|how far|مسافت|کیلومتر|چقدر راه|distanza|chilomet|strecke|distanz|entfernung|afstand|kilometer|wie weit|hoe ver',
  dur: 'how long|=time|minutes|=hours|چه مدت|زمان|دقیقه|چند ساعت|quanto tempo|minuti|=ore|wie lange|=zeit|minuten|stunden|hoe lang|=tijd|=uur', pace: 'pace|speed|fast|سرعت|تند|velocit|ritmo|=passo|tempo|schnell|geschwind|snel',
  co2: 'co2|carbon|emission|کربن|دی اکسید|الودگی|co 2|سی او|anidride|carbonio|emission|kohlen|=kohlendioxid|uitstoot|koolstof',
  points: 'point|امتیاز سبز|=امتیاز|پوینت|punti|punkte|punten', score: 'earth score|earth|امتیاز زمین|زمین|punteggio|=terra|erdwert|erd score|=erde|aarde|aardscore',
  streak: 'streak|in a row|پیاپی|پشت سر هم|زنجیره|di fila|serie|am stuck|in folge|op rij|reeks', goal: 'goal|target|هدف|obiettivo|=ziel|schrittziel|=doel|stappendoel',
  water: 'water|drank|=drink|glass|=اب|اب خوردم|لیوان|نوشید|acqua|bevut|bicchier|wasser|getrunken|=glas|gedronken',
  add: '=add|=log|=had|drank|just|=another|خوردم|نوشیدم|اضافه|=ثبت|یک لیوان|aggiung|bevuto|=ho|hinzu|getrunken|=noch|toevoeg|gedronken|=nog', remind: 'remind|reminder|یاداور|یاد اوری|یادم|promemoria|ricorda|erinner|herinner', on: 'turn on|switch on|enable|=on|روشن|فعال|attiva|accend|einschalt|=an|aktivier|aanzet|=aan|inschakel', off: 'turn off|switch off|disable|=off|خاموش|غیر فعال|غیرفعال|disattiv|spegn|ausschalt|=aus|deaktivier|uitzet|=uit|uitschakel',
  breathe: 'breath|تنفس|نفس عمیق|نفس بکش|respir|=atme|atmen|atemub|=atem|=adem|ademen|ademoef', chat: 'chat|message|inbox|چت|پیام|گفتگو|گفت و گو|messagg|nachricht|bericht', group: 'group|گروه|grupp|groep', friend: 'friend|people|دوست|رفیق|=amici|=amico|=amica|freund|vriend',
  page: 'my page|my profile|profile|صفحه من|صفحه ام|پروفایل|mia pagina|profilo|meine seite|profil|mijn pagina|profiel', photo: 'photo|picture|عکس|=foto|=bild|fotos', map: '=map|=maps|نقشه|mappa|=karte|landkarte|=kaart',
  history: 'histor|activit|past walks|تاریخچه|سابقه|سوابق|فعالیت|cronologia|attivita|storico|verlauf|aktivitat|geschiedenis|activiteit', feed: '=feed|=posts|=post|فید|پست|=beitrage|=berichten', rank: 'rank|leaderboard|رتبه|رده|classific|rangliste|ranglijst',
  reward: 'reward|coffee|discount|جایزه|پاداش|جوایز|تخفیف|قهوه|premi|sconto|belohn|rabatt|beloning|korting', settings: 'setting|تنظیم|impostazion|einstellung|instelling', home: '=home|main page|خانه|صفحه اصلی|=casa|pagina iniziale|startseite|=thuis|beginscherm', guardian: 'guardian|نگاهبان|نگهبان|guardian|begleiter|=betreuer|bewaker', challenge: 'challenge|چالش|=sfid|=sfida|=sfide|herausforder|uitdaging',
  bell: 'notification|اعلان|زنگوله|notifich|benachricht|melding', share: 'share|instagram|story|استوری|اینستا|اشتراک|به اشتراک|condivid|teile|=teilen|=delen|=deel', open: '=open|=show|go to|take me|باز کن|نشان بده|نشون بده|برو به|برو تو|ببر|=apri|mostra|portami|offne|=zeig|zeige|geh zu|=open|=toon|laat zien|ga naar',
  help: '=help|what can|کمک|چیکار|چه کار|=aiuto|cosa sai|cosa puoi|=hilfe|was kannst|=hulp|wat kun', last: '=last|latest|اخرین|اخری|ultim|letzt|laatst', dark: 'dark mode|dark theme|تم تاریک|حالت شب|حالت تاریک|=تاریک|tema scuro|modalita scura|dunkel|donker', light: 'light mode|light theme|تم روشن|حالت روز|tema chiaro|=hell|helles|licht thema', report: 'report a problem|broken|گزارش مشکل|خراب|segnala|guasto|melde|kaputt|=kapot|melding maken',
  today: 'today|امروز|=oggi|=heute|vandaag', yesterday: 'yesterday|دیروز|=ieri|gestern|gisteren', dby: 'day before yesterday|پریروز|altro ieri|vorgestern|eergisteren', week: 'week|هفته|settiman|woche', month: 'month|=ماه|ماه گذشته|این ماه|=mese|monat|maand', all: 'total|altogether|all time|overall|ever|کلا|=کل|در مجموع|تا حالا|تا الان|از اول|in totale|totale|da sempre|insgesamt|gesamt|totaal|in totaal', prev: 'last week|last month|پیش|گذشته|قبل|scors|passat|letzte|letzten|vorig|afgelopen'
};
const LEX = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, v.split('|').map((w) => { const e = w[0] === '=', x = norm(e ? w.slice(1) : w); return { x, e, p: x.includes(' ') }; })]));
function lev(a, b, max) { if (Math.abs(a.length - b.length) > max) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
// every idea found in the sentence
function ideas(txt) { const s = ' ' + txt + ' ', T = txt.split(' '), o = {}, used = new Set();
  for (const [k, L] of Object.entries(LEX)) for (const { x, e, p } of L) { if (p) { if (s.includes(' ' + x)) { o[k] = 1; x.split(' ').forEach((w) => T.forEach((q) => q.startsWith(w) && used.add(q))); } } else { const w = T.find((q) => (e ? q === x : q.startsWith(x))); if (w) { o[k] = 1; used.add(w); } } }
  // words nobody knows: maybe the speech service misheard one letter
  for (const w of T) { if (used.has(w) || w.length < 5) continue; let hit = ''; for (const [k, L] of Object.entries(LEX)) { for (const { x, p } of L) if (!p && x.length >= 4 && w[0] === x[0] && (lev(w, x, 1) <= 1 || (w.length > x.length && lev(w.slice(0, x.length), x, 1) <= 1))) { hit = k; break; } if (hit) break; } if (hit && !o[hit]) o[hit] = 0.6; }
  return o; }
const NUMS = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, یک: 1, یه: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10, هزار: 1000, un: 1, uno: 1, due: 2, tre: 3, quattro: 4, ein: 1, eins: 1, zwei: 2, drei: 3, vier: 4, een: 1, twee: 2, drie: 3, thousand: 1000, mila: 1000, mille: 1000, tausend: 1000, duizend: 1000 };
function number(txt) { const T = txt.split(' '); let v = null; for (const w of T) { const m = /^\d+$/.test(w) ? +w : /^\d+(k)$/.test(w) ? parseInt(w, 10) * 1000 : NUMS[w]; if (m == null) { if (v != null) break; continue; } v = m === 1000 && v != null ? v * 1000 : v == null ? m : v < 10 ? m : v; } return v; }
const KINDS = ['wheel', 'mtb', 'hike', 'bike', 'run', 'walk'];
const period = (I) => I.dby ? 'dby' : I.yesterday ? 'yesterday' : I.week ? (I.prev ? 'lastweek' : 'week') : I.month ? (I.prev ? 'lastmonth' : 'month') : I.all ? 'all' : I.today ? 'today' : '';
// "tell Sara that I'm on my way": who (a known friend or group) and what
const SAY = [/^(?:به|برای)\s+(.+?)\s+(?:پیام بده|پیام بفرست|بگو|بنویس|خبر بده)\s*(?:که)?\s*(.*)$/, /^(?:پیام بده|پیام بفرست|بنویس)\s+(?:به|برای)\s+(.+)$/, /^(?:please )?(?:tell|message|text|write to|write|send (?:a )?message to)\s+(.+)$/, /^(?:di|dì|scrivi|manda un messaggio|invia un messaggio)\s+(?:a|ad)\s+(.+)$/, /^(?:sag|schreib|schreibe|schick(?:e)? eine nachricht an)\s+(.+)$/, /^(?:zeg tegen|stuur (?:een bericht )?(?:naar|aan)|schrijf (?:naar|aan))\s+(.+)$/];
function message(txt, people) { for (const r of SAY) { const m = txt.match(r); if (!m) continue; const rest = (m[1] + (m[2] ? ' \u0001 ' + m[2] : '')).trim(), W = rest.replace('\u0001', '').split(/\s+/); let best = null;
    for (const p of people || []) { const n = norm(p.name); if (!n) continue; const nw = n.split(' '); for (const len of [Math.min(3, nw.length), 1]) { const cand = W.slice(0, len).join(' '), target = nw.slice(0, len).join(' '); const d = lev(cand, target, 2), ok = cand === target ? 3 : target.length > 3 && d <= 1 ? 2 : target.length > 5 && d <= 2 ? 1 : 0; if (ok && (!best || ok * 10 + len > best.s)) best = { p, s: ok * 10 + len, len }; } }
    let body = m[2] != null && m[2] !== '' ? m[2] : best ? W.slice(best.len).join(' ') : W.slice(1).join(' ');
    body = body.replace(/^(?:که|that|saying|che|dass|das|dat)\s+/, '').trim();
    return { who: best ? best.p : null, name: best ? best.p.name : W[0], body }; } return null; }
let last = null;
/** ctx: { rec: 'run' | 'pause' | '' (is something being recorded), people: [{ id, name, k }], ask: a question that waits for yes / no } */
function parse(raw, ctx) {
  ctx = ctx || {}; const txt = norm(raw), I = ideas(txt), T = txt.split(' '), kind = KINDS.find((k) => I[k]) || '', per = period(I), n = number(txt); if (!txt) return { do: '' };
  if (ctx.ask) { if (I.yes && !I.cancel) return { do: 'yes' }; if (I.cancel || I.finish) return { do: 'no' }; }
  if (I.cancel && T.length < 4) return { do: 'close' };
  const m = message(txt, ctx.people); if (m && (m.who || m.body)) return { do: 'message', ...m };
  if (ctx.rec) { if (I.finish) return { do: 'finish' }; if (I.resume || (ctx.rec !== 'run' && I.start && !I.q)) return { do: 'resume' }; if (I.pause) return { do: 'pause' }; if ((I.q || T.length < 4) && (I.km || I.dur || I.pace) && !per) return { do: 'live' }; }
  if (I.dark || I.light) return { do: 'theme', to: I.dark ? 'dark' : 'nature' };
  if (I.goal && n >= 500) return { do: 'goal', n };
  if ((I.water || (I.remind && I.start)) && (I.remind || I.on || I.off)) return { do: 'remind', to: !I.off };
  if (I.water && !(I.q && !I.add)) return { do: 'water', n: Math.min(8, n || 1) };
  if (I.water) return stat('water', kind, per || 'today');
  if (I.breathe && !I.q) return { do: 'breathe' };
  if (I.share && !I.q) return { do: 'share', per: per || (I.last || kind ? 'last' : 'last') };
  const metric = I.steps ? 'steps' : I.score ? 'score' : I.streak ? 'streak' : I.points ? 'points' : I.co2 ? 'co2' : I.pace ? 'pace' : I.dur && I.q ? 'dur' : I.km ? 'km' : I.goal ? 'goal' : '';
  if (metric && !(I.start && kind && !I.q)) return stat(metric, kind, per);
  const past = /(رفتم|زدم|دویدم|کردم|داشتم)( |$)|did i|have i|ho fatto|ho camminato|habe ich|hab ich|heb ik|i walk|i ran|i rode/.test(txt);
  if (kind && (I.q || past) && !(I.start && !past)) return stat('km', kind, per);
  if (I.open || !kind) { const go = I.settings ? 'settings' : I.bell ? 'bell' : I.guardian ? 'guardian' : I.challenge ? 'challenge' : I.group ? 'group' : I.chat ? 'chat' : I.page ? 'page' : I.rank ? 'rank' : I.reward ? 'reward' : I.map ? 'map' : I.friend ? 'friend' : I.history ? 'history' : I.feed ? 'feed' : I.photo ? 'photo' : I.home ? 'home' : ''; if (go && !(I.q && T.length > 5)) return { do: 'open', to: go }; }
  if (kind) return { do: 'start', kind };
  if (per && (last || I.q)) return stat(last ? last.m : 'km', last ? last.kind : '', per);
  if (I.start && !I.q && T.length < 5) return { do: 'start', kind: 'walk' };
  if (I.help) return { do: 'help' };
  return { do: '', weak: Object.keys(I) };
}
function stat(m, kind, per) { last = { m, kind }; return { do: 'stat', m, kind, per: per || (['score', 'streak', 'points', 'goal'].includes(m) ? '' : kind || m === 'co2' || m === 'km' || m === 'pace' || m === 'dur' ? (last.per0 || 'today') : 'today') }; }
/** the best reading among all the sentences the speech service offers */
function best(list, ctx) { const keep = last; let b = null, f = null; for (const x of list) { if (!x) continue; last = keep; const r = parse(x, ctx); if (!f) f = { r, x }; if (r.do && !(r.do === 'message' && !r.who)) { b = { r, x, l: last }; break; } } if (b) { last = b.l; return b; } last = keep; return f; }
window.VoiceBrain = { parse, best, norm, forget: () => { last = null; } };
}
