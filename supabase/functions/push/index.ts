// Breath "push" Edge Function: sends one phone notification through Firebase Cloud Messaging (HTTP v1).
// Called only by the database (pg_net, see push_send in schema.sql) with the shared secret header.
// Secrets (Supabase -> Edge Functions -> Secrets): FIREBASE_SERVICE_ACCOUNT (the whole service-account JSON), PUSH_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
// Deploy with "Verify JWT" OFF (the database calls it with the secret header, not a user token).
// Texts below are generated from the app's n_* strings (www/i18n*.js); tests/static.test.js keeps them in sync.

const TEXTS: Record<string, Record<string, string>> = {
 "en": {
  "friend_post": "{name} posted something new",
  "promise": "{name} made you a promise for this week",
  "promise_ok": "{name} heard your promise",
  "promise_ask": "{name} asks: what do you promise this week?",
  "promise_end": "The week of {name}’s promise is over. See how it went.",
  "promise_mine": "The week of your promise to {name} is over. See how it went.",
  "coffee": "{name} got moving: 3 coffees for you ☕",
  "mention": "{name} mentioned you. See where.",
  "mention_g": "{name} mentioned you in a group",
  "friend": "{name} wants to be your friend",
  "guard_you": "{name} offers to be your Guardian",
  "guard_me": "{name} asks you to be their Guardian",
  "accepted": "{name} accepted your request",
  "comment": "{name} commented on your post",
  "post_cheer": "{name} cheered your post",
  "cheer": "{name} sent you a cheer 💚",
  "nudge": "{name} nudges you: time for a little walk? 🌿",
  "dm": "{name} sent you a message",
  "challenge": "{name} invited you to a challenge",
  "group": "{name} invited you to a group",
  "test": "{name}, Breath notifications work 🌿",
  "group_msg": "{name} wrote in a group",
  "follow": "{name} added you as a friend",
  "reshare": "{name} reshared your post",
  "mod_removed": "Something you shared was removed. Tap to see why.",
  "mod_done": "We looked at your report. Thank you.",
  "nudge_water": "{name} reminds you: a glass of water? 💧",
  "nudge_sit": "{name} says: stand up and stretch for a minute 🌿",
  "comment_reply": "{name} replied to your comment"
 },
 "fa": {
  "friend_post": "{name} پست تازه گذاشت",
  "promise": "{name} برای این هفته بهت قولی داد",
  "promise_ok": "{name} قولت رو شنید",
  "promise_ask": "{name} می‌پرسه: این هفته چه قولی می‌دی؟",
  "promise_end": "هفتهٔ قول {name} تمام شد. ببین چطور گذشت.",
  "promise_mine": "هفتهٔ قولت به {name} تمام شد. ببین چطور گذشت.",
  "coffee": "{name} راه افتاد و ۳ قهوه بهت رسید ☕",
  "mention": "{name} منشنت کرد. ببین چی نوشته",
  "mention_g": "{name} توی یه گروه تو رو منشن کرد",
  "friend": "{name} می‌خواد دوستت باشه",
  "guard_you": "{name} می‌خواد نگاهبانت باشه",
  "guard_me": "{name} ازت می‌خواد نگاهبانش باشی",
  "accepted": "{name} درخواستت رو قبول کرد",
  "comment": "{name} زیر پستت نظر داد",
  "post_cheer": "{name} پستت رو پسندید",
  "cheer": "{name} تشویقت کرد 💚",
  "nudge": "{name} می‌گه: کمی راه بریم؟ 🌿",
  "dm": "{name} پیام داد",
  "challenge": "{name} به یه چالش دعوتت کرد",
  "group": "{name} به یه گروه دعوتت کرد",
  "test": "{name}، اعلان‌های نفس کار می‌کنن 🌿",
  "group_msg": "{name} توی گروه نوشت",
  "follow": "{name} تو رو به دوستاش اضافه کرد",
  "reshare": "{name} پستت رو بازنشر کرد",
  "mod_removed": "چیزی که منتشر کرده بودی حذف شد. دلیلش رو ببین.",
  "mod_done": "گزارشت رو بررسی کردیم. ممنون.",
  "nudge_water": "{name} می‌گه: یه لیوان آب بخور 💧",
  "nudge_sit": "{name} می‌گه: بلند شو و کمی کش‌وقوس برو 🌿",
  "comment_reply": "{name} به نظرت پاسخ داد"
 },
 "it": {
  "friend_post": "{name} ha pubblicato qualcosa",
  "promise": "{name} ti ha fatto una promessa per questa settimana",
  "promise_ok": "{name} ha sentito la tua promessa",
  "promise_ask": "{name} chiede: cosa prometti questa settimana?",
  "promise_end": "La settimana della promessa di {name} è finita. Guarda com’è andata.",
  "promise_mine": "La settimana della tua promessa a {name} è finita. Guarda com’è andata.",
  "coffee": "{name} si è messo in cammino: 3 caffè per te ☕",
  "mention": "{name} ti ha menzionato. Guarda dove.",
  "mention_g": "{name} ti ha menzionato in un gruppo",
  "friend": "{name} vuole essere tuo amico",
  "guard_you": "{name} si offre come tuo Guardiano",
  "guard_me": "{name} ti chiede di essere il suo Guardiano",
  "accepted": "{name} ha accettato la tua richiesta",
  "comment": "{name} ha commentato il tuo post",
  "post_cheer": "{name} ha applaudito il tuo post",
  "cheer": "{name} ti ha mandato un incoraggiamento 💚",
  "nudge": "{name} ti ricorda: che ne dici di una piccola camminata? 🌿",
  "dm": "{name} ti ha scritto",
  "challenge": "{name} ti ha invitato a una sfida",
  "group": "{name} ti ha invitato in un gruppo",
  "test": "{name}, le notifiche di Breath funzionano 🌿",
  "group_msg": "{name} ha scritto in un gruppo",
  "follow": "{name} ti ha aggiunto agli amici",
  "reshare": "{name} ha ricondiviso il tuo post",
  "mod_removed": "Un tuo contenuto è stato rimosso. Tocca per sapere perché.",
  "mod_done": "Abbiamo esaminato la tua segnalazione. Grazie.",
  "nudge_water": "{name} ti ricorda: un bicchiere d’acqua? 💧",
  "nudge_sit": "{name} dice: alzati e sgranchisciti un minuto 🌿",
  "comment_reply": "{name} ha risposto al tuo commento"
 },
 "de": {
  "friend_post": "{name} hat etwas geteilt",
  "promise": "{name} hat dir etwas für diese Woche versprochen",
  "promise_ok": "{name} hat dein Versprechen gehört",
  "promise_ask": "{name} fragt: Was versprichst du diese Woche?",
  "promise_end": "Die Woche des Versprechens von {name} ist vorbei. Sieh, wie es lief.",
  "promise_mine": "Die Woche deines Versprechens an {name} ist vorbei. Sieh, wie es lief.",
  "coffee": "{name} ist losgegangen: 3 Kaffees für dich ☕",
  "mention": "{name} hat dich erwähnt. Sieh nach, wo.",
  "mention_g": "{name} hat dich in einer Gruppe erwähnt",
  "friend": "{name} möchte dein Freund sein",
  "guard_you": "{name} bietet an, dein Guardian zu sein",
  "guard_me": "{name} bittet dich, Guardian zu sein",
  "accepted": "{name} hat deine Anfrage angenommen",
  "comment": "{name} hat deinen Beitrag kommentiert",
  "post_cheer": "{name} hat deinen Beitrag angefeuert",
  "cheer": "{name} hat dich angefeuert 💚",
  "nudge": "{name} erinnert dich: Zeit für einen kleinen Spaziergang? 🌿",
  "dm": "{name} hat dir geschrieben",
  "challenge": "{name} hat dich zu einer Challenge eingeladen",
  "group": "{name} hat dich in eine Gruppe eingeladen",
  "test": "{name}, Breath-Benachrichtigungen funktionieren 🌿",
  "group_msg": "{name} hat in einer Gruppe geschrieben",
  "follow": "{name} hat dich als Freund hinzugefügt",
  "reshare": "{name} hat deinen Beitrag weitergeteilt",
  "mod_removed": "Etwas von dir wurde entfernt. Tippe, um den Grund zu sehen.",
  "mod_done": "Wir haben deine Meldung geprüft. Danke.",
  "nudge_water": "{name} erinnert dich: ein Glas Wasser? 💧",
  "nudge_sit": "{name} sagt: Steh auf und streck dich kurz 🌿",
  "comment_reply": "{name} hat auf deinen Kommentar geantwortet"
 },
 "nl": {
  "friend_post": "{name} plaatste iets nieuws",
  "promise": "{name} heeft je iets beloofd voor deze week",
  "promise_ok": "{name} heeft je belofte gehoord",
  "promise_ask": "{name} vraagt: wat beloof je deze week?",
  "promise_end": "De week van de belofte van {name} is voorbij. Kijk hoe het ging.",
  "promise_mine": "De week van je belofte aan {name} is voorbij. Kijk hoe het ging.",
  "coffee": "{name} is gaan bewegen: 3 koffie voor jou ☕",
  "mention": "{name} noemde je. Kijk waar.",
  "mention_g": "{name} noemde je in een groep",
  "friend": "{name} wil je vriend zijn",
  "guard_you": "{name} biedt aan je Guardian te zijn",
  "guard_me": "{name} vraagt jou Guardian te zijn",
  "accepted": "{name} heeft je verzoek geaccepteerd",
  "comment": "{name} reageerde op je bericht",
  "post_cheer": "{name} moedigde je bericht aan",
  "cheer": "{name} stuurde je een aanmoediging 💚",
  "nudge": "{name} herinnert je eraan: tijd voor een korte wandeling? 🌿",
  "dm": "{name} stuurde je een bericht",
  "challenge": "{name} nodigde je uit voor een uitdaging",
  "group": "{name} nodigde je uit voor een groep",
  "test": "{name}, Breath-meldingen werken 🌿",
  "group_msg": "{name} schreef in een groep",
  "follow": "{name} heeft je als vriend toegevoegd",
  "reshare": "{name} deelde je bericht opnieuw",
  "mod_removed": "Iets van je is verwijderd. Tik om te zien waarom.",
  "mod_done": "We hebben je melding bekeken. Bedankt.",
  "nudge_water": "{name} herinnert je eraan: een glas water? 💧",
  "nudge_sit": "{name} zegt: sta even op en rek je uit 🌿",
  "comment_reply": "{name} reageerde op je opmerking"
 }
};

const env = (k: string) => Deno.env.get(k) ?? '';
let cached: { token: string; exp: number } | null = null;

function b64url(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// A short-lived Google access token from the service account (signed JWT, RS256).
async function accessToken(sa: { client_email: string; private_key: string; token_uri?: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp > now + 60) return cached.token;
  const aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud, iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claims)));
  const r = await fetch(aud, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claims + '.' + b64url(sig) }) });
  const j = await r.json();
  if (!r.ok) throw new Error('google token: ' + JSON.stringify(j));
  cached = { token: j.access_token, exp: now + (j.expires_in || 3600) };
  return cached.token;
}

const db = (path: string, init: RequestInit = {}) => {
  // older projects get SUPABASE_SERVICE_ROLE_KEY, newer ones may get SUPABASE_SECRET_KEYS ({"default": "sb_secret_..."})
  let key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); key = k.default || Object.values(k)[0] || ''; } catch { key = ''; } }
  return fetch(env('SUPABASE_URL') + '/rest/v1/' + path, { ...init, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) } });
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('POST only', { status: 405 });
  const secret = env('PUSH_SECRET');
  if (!secret || req.headers.get('x-push-secret') !== secret) return new Response('forbidden', { status: 403 });
  let p: { user_id: string; type: string; ref?: string | null; actor_id?: string | null; actor?: string | null; preview?: string | null; title?: string | null; lang?: string | null };
  try { p = await req.json(); } catch { return new Response('bad json', { status: 400 }); }
  if (!p.user_id || !p.type) return new Response('missing fields', { status: 400 });

  const sa = JSON.parse(env('FIREBASE_SERVICE_ACCOUNT') || '{}');
  if (!sa.client_email || !sa.private_key || !sa.project_id) return new Response('FIREBASE_SERVICE_ACCOUNT secret is missing or not the whole JSON', { status: 500 });

  const tr = await db('push_tokens?select=token&user_id=eq.' + encodeURIComponent(p.user_id));
  if (!tr.ok) return new Response('cannot read push_tokens (' + tr.status + '): ' + (await tr.text()).slice(0, 200) + ' — run the newest schema.sql', { status: 500 });
  const tokens: { token: string }[] = await tr.json();
  if (!tokens.length) return Response.json({ sent: 0, note: 'no phone registered for this person' });

  const T = TEXTS[p.lang || 'en'] || TEXTS.en, name = (p.actor || '').slice(0, 40) || 'Breath';
  // a message shows the sender as title and the text, like a chat app; everything else shows Breath + the bell sentence
  // group messages: group name as title and "Sender: text" as body (like Telegram)
  const title = p.type === 'dm' ? name : p.type === 'group_msg' ? (p.title || 'Breath') : 'Breath';
  const body = (p.type === 'dm' || p.type === 'group_msg') && p.preview ? p.preview : (T[p.type] || T.dm || '').replace('{name}', name);
  const data: Record<string, string> = { type: p.type, ref: p.ref || '', actor_id: p.actor_id || '', actor: p.actor || '' };
  // every notification stays (no shared tag); Android bundles several from Breath together by itself

  let at = '';
  try { at = await accessToken(sa); } catch (e) { return new Response('Google sign-in failed (check FIREBASE_SERVICE_ACCOUNT): ' + String(e).slice(0, 300), { status: 500 }); }
  let sent = 0, lastError = '';
  for (const { token } of tokens) {
    // chat messages go as data only: the app (BreathMessagingService) builds one Telegram-style notification per chat
    // with the last lines and a count; everything else is a normal notification
    const chat = p.type === 'dm' ? 'dm:' + (p.actor_id || '') : p.type === 'group_msg' ? 'g:' + (p.ref || '') : '';
    const message = chat
      ? { token, data: { ...data, chat, title, sender: name, text: p.type === 'group_msg' ? (p.preview || '').replace(/^[^:]*:\s*/, '') : (p.preview || body) }, android: { priority: 'HIGH' } }
      : { token, notification: { title, body }, data, android: { priority: 'HIGH', notification: { channel_id: 'social', sound: 'default' } } };
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
    if (r.ok) { sent++; continue; }
    const e = await r.text();
    // the app was uninstalled or the token changed: forget it
    if (r.status === 404 || e.includes('UNREGISTERED') || (r.status === 400 && e.includes('registration token'))) {
      await db('push_tokens?token=eq.' + encodeURIComponent(token), { method: 'DELETE' });
    } else { lastError = r.status + ' ' + e.slice(0, 300); console.error('fcm', lastError); }
  }
  return Response.json({ sent, of: tokens.length, ...(lastError ? { error: lastError } : {}) });
});
