// Tiny Tree's AI answers (Breath 1.0.15). Called by the app with the person's own sign-in (keep "Verify JWT" ON).
// Secrets: ANTHROPIC_API_KEY (required), ASSISTANT_MODEL (optional, default claude-haiku-5-5).
// Each question first takes one from the person's daily allowance (assistant_take, 20 a day) using their own token.
// Only the question, the screen, the language and a few rounded totals are sent to the AI — no name, place or route.
const env = (k: string) => Deno.env.get(k) ?? '';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const LANG: Record<string, string> = { en: 'English', fa: 'Persian (Farsi)', it: 'Italian', de: 'German', nl: 'Dutch' };

const SYSTEM = `You are Tiny Tree, the small, warm mascot of Breath, a mobile app that helps people replace short trips with walking and cycling
(for example getting off the tram two stops early) to cut pollution, with personal rewards, friends, Guardians (trusted supporters who cheer you on
and see only what you allow), groups, chats, challenges (meet-ups and distance goals), rankings, CO2 saved and an Earth Score.
Answer in 1-4 short sentences, kindly and a little poetic, practical first. Answer only about Breath, walking, cycling, everyday active travel,
motivation and the environment. For medical questions give general safe advice and suggest a doctor. Never invent app features;
if unsure, say where in the app to look (Home, Insights, Together, Me/Settings). Use the person's numbers only if given.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return json({ message: 'POST only' }, 405);
  const key = env('ANTHROPIC_API_KEY');
  if (!key) return json({ message: 'not_set' }, 503);
  const auth = req.headers.get('authorization') || '';
  let p: { q?: string; ctx?: { screen?: string; lang?: string; stats?: Record<string, number> } };
  try { p = await req.json(); } catch { return json({ message: 'bad json' }, 400); }
  const q = String(p.q || '').slice(0, 300).trim();
  if (!q) return json({ message: 'empty' }, 400);

  // daily allowance, counted in the database with the person's own sign-in
  const take = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/assistant_take', { method: 'POST',
    headers: { apikey: env('SUPABASE_ANON_KEY') || req.headers.get('apikey') || '', Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!take.ok) { const t = await take.text(); return json({ message: t.includes('quota') ? 'quota' : 'not_signed_in' }, t.includes('quota') ? 429 : 401); }

  const c = p.ctx || {}, s = c.stats || {};
  const facts = `Screen: ${c.screen || 'home'}. Reply in ${LANG[c.lang || 'en'] || 'English'}. Person's numbers: steps today ≈${s.stepsToday ?? '?'} (goal ${s.goal ?? '?'}), `
    + `this week ${s.weekKm ?? '?'} km and ${s.weekCo2 ?? '?'} kg CO2 saved, ${s.totalCo2 ?? '?'} kg CO2 in total, streak ${s.streak ?? '?'} days, ${s.points ?? '?'} points, level ${s.level ?? '?'}.`;
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: env('ASSISTANT_MODEL') || 'claude-haiku-5-5', max_tokens: 350, system: SYSTEM + '\n' + facts, messages: [{ role: 'user', content: q }] }) });
  if (!r.ok) { console.error('ai', r.status, (await r.text()).slice(0, 300)); return json({ message: 'ai_error' }, 502); }
  const j = await r.json();
  const answer = (j.content || []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n').trim();
  return json({ answer });
});
